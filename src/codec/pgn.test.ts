import { describe, expect, it } from 'vitest';
import { CodecError } from './errors';
import { formatGame, formatPgn, parsePgn } from './pgn';

describe('formatPgn', () => {
  it('writes constant headers, numbered moves and the result', () => {
    const out = formatGame({ sans: ['e4', 'Nh6', 'd4'], result: '*' });
    expect(out).toContain('[Event "Chess Text Codec"]');
    expect(out).toContain('[Result "*"]');
    expect(out).toContain('1. e4 Nh6 2. d4 *');
    expect(out).not.toContain('{');
    expect(out).not.toContain(';');
  });

  it('separates games with a blank line and wraps long movetext at 80 columns', () => {
    const sans = Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? 'Nf3' : 'Nf6'));
    const pgn = formatPgn([
      { sans, result: '1/2-1/2' },
      { sans: ['e4'], result: '*' },
    ]);
    for (const line of pgn.split('\n')) expect(line.length).toBeLessThanOrEqual(80);
    expect(parsePgn(pgn)).toHaveLength(2);
  });
});

describe('parsePgn', () => {
  it('reads tags, moves and result', () => {
    const [g] = parsePgn('[Event "x"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 1-0');
    expect(g.headers).toEqual({ Event: 'x', Result: '1-0' });
    expect(g.sans).toEqual(['e4', 'e5', 'Nf3']);
    expect(g.result).toBe('1-0');
  });

  it('skips comments, variations, NAGs, move numbers and annotation marks', () => {
    const [g] = parsePgn(
      '1. e4 {best by test} e5 $1 (1... c5 {sicilian} 2. Nf3 (2. c3)) 2. Nf3! ; line comment\nNc6?! 3.Bb5 *',
    );
    expect(g.sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']);
  });

  it('splits several games, with or without headers', () => {
    expect(parsePgn('1. e4 *\n\n1. d4 d5 1/2-1/2\n1. c4 *').map((g) => g.sans)).toEqual([
      ['e4'],
      ['d4', 'd5'],
      ['c4'],
    ]);
    const tagged = parsePgn('[A "1"]\n\n1. e4 *\n\n[A "2"]\n\n1. d4 *');
    expect(tagged).toHaveLength(2);
    expect(tagged[1].headers.A).toBe('2');
  });

  it('starts a new game at a tag block even if the previous game has no result', () => {
    expect(parsePgn('[A "1"]\n1. e4\n[A "2"]\n1. d4').map((g) => g.sans)).toEqual([['e4'], ['d4']]);
  });

  it('accepts a game with no moves', () => {
    const [g] = parsePgn('[Result "*"]\n\n*');
    expect(g.sans).toEqual([]);
  });

  it('returns no games for blank input', () => {
    expect(parsePgn('  \n ')).toEqual([]);
  });

  it('rejects malformed input', () => {
    expect(() => parsePgn('[Event x]')).toThrow(CodecError);
    expect(() => parsePgn('1. e4 {open')).toThrow(/Unterminated/);
    expect(() => parsePgn('1. e4 (1. d4')).toThrow(/Unbalanced/);
    expect(() => parsePgn('1. e4 ) *')).toThrow(/Unbalanced/);
  });
});
