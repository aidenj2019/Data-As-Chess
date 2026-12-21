import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { textToBits } from './bits';
import { decodePgn } from './decode';
import { encodeBits, encodeText } from './encode';
import { CodecError } from './errors';
import { buildMapping } from './position';

/** One legal move for Black (Kh7); White's Rg1 and Kf6 cover everything else. */
const FORCED_FEN = '7k/8/5K2/8/8/8/8/6R1 b - - 0 1';
/** Black to move, no legal moves and not in check: stalemate. */
const STALEMATE_FEN = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1';

describe('opening position (real chess.js move generation)', () => {
  it('20 legal moves give 16 choices and 4 bits', () => {
    const mapping = buildMapping(new Chess());
    expect(mapping.legalCount).toBe(20);
    expect(mapping.k).toBe(4);
    expect(mapping.M).toBe(16);
    expect(mapping.moves.filter((m) => m.code !== null)).toHaveLength(16);
    expect(mapping.moves.find((m) => m.san === 'e4')?.code).toBe('0100');
  });

  it('after 1. e4 Black also has 20 moves and Nh6 is 0001', () => {
    const chess = new Chess();
    chess.move('e4');
    const mapping = buildMapping(chess);
    expect(mapping.legalCount).toBe(20);
    expect(mapping.moves.find((m) => m.san === 'Nh6')?.code).toBe('0001');
  });
});

describe('the letter A', () => {
  it('is 01000001: 0100 selects e4 and 0001 selects Nh6', () => {
    expect(textToBits('A')).toBe('01000001');
    const r = encodeText('A');
    expect(r.games).toHaveLength(1);
    expect(r.games[0].sans).toEqual(['e4', 'Nh6']);
    expect(r.steps.map((s) => [s.san, s.bits, s.mapping.legalCount, s.k])).toEqual([
      ['e4', '0100', 20, 4],
      ['Nh6', '0001', 20, 4],
    ]);
    expect(r.pgn).toContain('1. e4 Nh6 *');
  });

  it('decoding "1. e4 Nh6" returns A', () => {
    const d = decodePgn('1. e4 Nh6');
    expect(d.error).toBeNull();
    expect(d.text).toBe('A');
    expect(d.bits).toBe('01000001');
  });

  it('also decodes it with headers and a result token', () => {
    expect(decodePgn(encodeText('A').pgn).text).toBe('A');
  });
});

describe('round trips', () => {
  const cases: [string, string][] = [
    ['hello world!', 'hello world!'],
    ['emoji', 'Chess ♞ + 😀 = 你好 🎉 é ñ'],
    ['new lines and tabs', 'line 1\nline 2\r\n\ttabbed'],
    ['empty string', ''],
    ['NUL bytes', '\u0000\u0000\u0001'],
    ['leading BOM', '\uFEFFbom'],
    ['a longer paragraph', 'The quick brown fox jumps over the lazy dog. '.repeat(20)],
  ];
  for (const [name, text] of cases) {
    it(name, () => {
      const enc = encodeText(text);
      const dec = decodePgn(enc.pgn);
      expect(dec.error).toBeNull();
      expect(dec.text).toBe(text);
    });
  }

  it('a multi-game message round-trips, with the games kept in order', () => {
    // Deterministic search for a message long enough to finish a game with bits
    // still left (checkmate, stalemate, insufficient material, repetition or the
    // fifty-move rule). Candidates: all-zero bytes, then seeded printable ASCII.
    const candidate = (seed: number): string => {
      if (seed === 0) return '\u0000'.repeat(1500);
      let s = seed;
      let text = '';
      for (let i = 0; i < 1500; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        text += String.fromCharCode(32 + ((s >>> 16) % 95));
      }
      return text;
    };
    let found: { text: string; enc: ReturnType<typeof encodeText> } | undefined;
    for (let seed = 0; seed <= 25 && !found; seed++) {
      const text = candidate(seed);
      const enc = encodeText(text);
      if (enc.games.length > 1) found = { text, enc };
    }
    expect(found, 'no candidate produced more than one game').toBeDefined();

    const { text, enc } = found!;
    expect(enc.games.slice(0, -1).every((g) => g.result !== '*')).toBe(true);
    const dec = decodePgn(enc.pgn);
    expect(dec.error).toBeNull();
    expect(dec.text).toBe(text);
    expect(dec.games).toHaveLength(enc.games.length);
    expect(dec.games.map((g) => g.sans)).toEqual(enc.games.map((g) => g.sans));
  }, 120_000);
});

describe('forced moves', () => {
  it('a forced move consumes zero bits', () => {
    expect(buildMapping(new Chess(FORCED_FEN)).legalCount).toBe(1);
    const r = encodeBits('01000001', { startFen: FORCED_FEN });
    const first = r.steps[0];
    expect(first.san).toBe('Kh7');
    expect(first.forced).toBe(true);
    expect(first.k).toBe(0);
    expect(first.bits).toBe('');
    expect([first.bitStart, first.bitEnd]).toEqual([0, 0]);
    // The next ply reads its bits from the very beginning of the message.
    expect(r.steps[1].bitStart).toBe(0);
    expect(r.steps[1].bitEnd).toBe(r.steps[1].k);
  });

  it('decoding a game with a forced move contributes no bits for it', () => {
    const r = encodeBits('01000001', { startFen: FORCED_FEN });
    const d = decodePgn(r.pgn, { startFen: FORCED_FEN });
    expect(d.error).toBeNull();
    expect(d.text).toBe('A');
    expect(d.steps[0].forced).toBe(true);
    expect(d.steps[0].bits).toBe('');
  });

  it('a game that has ended cannot be extended', () => {
    const d = decodePgn('1... Kg8', { startFen: STALEMATE_FEN });
    expect(d.text).toBeNull();
    expect(d.error).toMatch(/already ended/);
  });

  it('refuses to encode from a position that is already over', () => {
    expect(() => encodeBits('0101', { startFen: STALEMATE_FEN })).toThrow(CodecError);
  });
});

describe('padding', () => {
  it('pads a short last group on the right with zeros', () => {
    const r = encodeBits('01');
    expect(r.steps).toHaveLength(1);
    expect(r.steps[0].san).toBe('e4'); // 01 -> 0100
    expect(r.steps[0].bits).toBe('0100');
    expect(r.steps[0].padBits).toBe(2);
    expect([r.steps[0].bitStart, r.steps[0].bitEnd]).toEqual([0, 2]);
  });

  it('stops when the input ends (no extra moves are played)', () => {
    expect(encodeText('A').steps).toHaveLength(2);
  });

  it('discards zero padding after the last whole byte', () => {
    // 9 bits: A plus one extra bit that is padded out to a full third move.
    const enc = encodeBits('010000010');
    expect(enc.steps).toHaveLength(3);
    expect(enc.steps[2].padBits).toBe(enc.steps[2].k - 1);
    const dec = decodePgn(enc.pgn);
    expect(dec.error).toBeNull();
    expect(dec.text).toBe('A');
    expect(dec.discardedBits).toBe('0'.repeat(enc.steps[2].k));
  });

  it('rejects a final partial byte that contains a 1', () => {
    const dec = decodePgn('1. e4'); // 0100 is only four bits and not all zero
    expect(dec.text).toBeNull();
    expect(dec.error).toMatch(/not all zero/);
  });

  it('accepts a final partial byte of zeros and yields the empty string', () => {
    const dec = decodePgn('1. h4'); // h2h4 = 0000
    expect(dec.error).toBeNull();
    expect(dec.text).toBe('');
  });

  it('checks padding only after joining the bits of all games', () => {
    // Each game alone leaves 4 loose bits; the check must run on all bits joined.
    const dec = decodePgn('1. e4 *\n\n1. e4 Nh6 *');
    // 0100 + 0100 + 0001 = 12 bits -> byte 01000100, then tail 0001 which has a 1.
    expect(dec.text).toBeNull();
    expect(dec.error).toMatch(/not all zero/);
    const ok = decodePgn('1. e4 *\n\n1. h4 *');
    // 0100 + 0000 = 01000000 = '@'
    expect(ok.error).toBeNull();
    expect(ok.text).toBe('@');
  });
});

describe('invalid input', () => {
  it('rejects an empty PGN', () => {
    expect(decodePgn('').error).toMatch(/No games/);
    expect(decodePgn('   \n').text).toBeNull();
  });

  it('rejects an illegal move and reports where, keeping the moves replayed so far', () => {
    const d = decodePgn('1. e4 Nh6 2. e4');
    expect(d.text).toBeNull();
    expect(d.error).toMatch(/illegal/i);
    expect(d.errorAt).toEqual({ game: 1, ply: 3 });
    expect(d.steps.map((s) => s.san)).toEqual(['e4', 'Nh6']);
  });

  it('rejects a legal move that is not in the mapping', () => {
    const d = decodePgn('1. a3'); // a2a3 is the 20th of 20 moves; only 16 are mapped
    expect(d.text).toBeNull();
    expect(d.error).toMatch(/not in the mapping/);
    expect(d.errorAt).toEqual({ game: 1, ply: 1 });
  });

  it('rejects garbage and malformed PGN', () => {
    expect(decodePgn('hello world').text).toBeNull();
    expect(decodePgn('[Event x]').error).toMatch(/Malformed/);
    expect(decodePgn('1. e4 {unterminated').error).toMatch(/Unterminated/);
  });

  it('rejects a game that does not start from the standard position', () => {
    const d = decodePgn('[SetUp "1"]\n[FEN "7k/8/5K2/8/8/8/8/6R1 b - - 0 1"]\n\n1... Kh7 *');
    expect(d.text).toBeNull();
    expect(d.error).toMatch(/standard starting position/);
  });

  it('rejects bytes that are not valid UTF-8', () => {
    const enc = encodeBits('11111111'); // the single byte 0xFF
    const dec = decodePgn(enc.pgn);
    expect(dec.text).toBeNull();
    expect(dec.error).toMatch(/UTF-8/);
  });

  it('rejects non-binary input to the encoder', () => {
    expect(() => encodeBits('01x')).toThrow(CodecError);
  });
});

describe('PGN output', () => {
  it('never contains the message, comments, or anything that depends on its length', () => {
    const a = encodeText('hello world!').pgn;
    const b = encodeText('totally different and much longer message text').pgn;
    expect(a).not.toContain('hello');
    expect(a).not.toMatch(/[{};]/);
    const headers = (pgn: string) =>
      pgn
        .split('\n')
        .filter((l) => l.startsWith('[') && !l.startsWith('[Result'))
        .filter((l, i, all) => all.indexOf(l) === i);
    expect(headers(a)).toEqual(headers(b));
  });

  it('every exported game starts from the normal starting position', () => {
    const { games } = encodeText('hello world!');
    const chess = new Chess();
    for (const san of games[0].sans) chess.move(san); // throws if any move is illegal
    expect(chess.history()).toEqual(games[0].sans);
  });
});
