import { describe, expect, it } from 'vitest';
import { bitsToBytes, bytesToBits, decodeUtf8Strict, textToBits } from './bits';
import {
  bitsPerMove,
  indexForValue,
  mappingFromMoves,
  moveForValue,
  valueForIndex,
} from './mapping';
import type { LegalMove } from './types';

// The 20 legal moves at the start of a game, written out by hand (not from chess.js).
const OPENING: LegalMove[] = [
  ['a2a3', 'a3'], ['a2a4', 'a4'], ['b2b3', 'b3'], ['b2b4', 'b4'],
  ['c2c3', 'c3'], ['c2c4', 'c4'], ['d2d3', 'd3'], ['d2d4', 'd4'],
  ['e2e3', 'e3'], ['e2e4', 'e4'], ['f2f3', 'f3'], ['f2f4', 'f4'],
  ['g2g3', 'g3'], ['g2g4', 'g4'], ['h2h3', 'h3'], ['h2h4', 'h4'],
  ['b1a3', 'Na3'], ['b1c3', 'Nc3'], ['g1f3', 'Nf3'], ['g1h3', 'Nh3'],
].map(([uci, san]) => ({ uci, san }));

describe('bit width', () => {
  it('k = floor(log2 n), 0 for forced moves', () => {
    expect([0, 1, 2, 3, 4, 7, 8, 20, 31, 32, 33, 218].map(bitsPerMove)).toEqual([0, 0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 7]);
  });
});

describe('code assignment order 0, M-1, 1, M-2, ...', () => {
  it('matches the spec for M = 16', () => {
    const values = Array.from({ length: 16 }, (_, i) => valueForIndex(i, 16));
    expect(values).toEqual([0, 15, 1, 14, 2, 13, 3, 12, 4, 11, 5, 10, 6, 9, 7, 8]);
  });

  it('is a bijection that indexForValue inverts, for every M', () => {
    for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const M = 2 ** k;
      const seen = new Set<number>();
      for (let i = 0; i < M; i++) {
        const v = valueForIndex(i, M);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(M);
        seen.add(v);
        expect(indexForValue(v, M)).toBe(i);
      }
      expect(seen.size).toBe(M);
    }
  });
});

describe('opening position: 20 moves give 16 choices and 4 bits', () => {
  const mapping = mappingFromMoves(OPENING);

  it('has n = 20, k = 4, M = 16', () => {
    expect(mapping.legalCount).toBe(20);
    expect(mapping.k).toBe(4);
    expect(mapping.M).toBe(16);
  });

  it('sorts descending by UCI and keeps the first 16', () => {
    expect(mapping.moves.slice(0, 4).map((m) => m.uci)).toEqual(['h2h4', 'h2h3', 'g2g4', 'g2g3']);
    expect(mapping.moves.filter((m) => m.code !== null)).toHaveLength(16);
    expect(mapping.moves.slice(16).map((m) => m.uci)).toEqual(['b1c3', 'b1a3', 'a2a4', 'a2a3']);
    expect(mapping.moves.slice(16).every((m) => m.code === null)).toBe(true);
  });

  it('assigns e4 = 0100', () => {
    const e4 = mapping.moves.find((m) => m.san === 'e4');
    expect(e4?.code).toBe('0100');
    expect(moveForValue(mapping, 0b0100).san).toBe('e4');
  });

  it('assigns the first codes in the order low, high, low, high', () => {
    expect(mapping.moves.slice(0, 4).map((m) => m.code)).toEqual(['0000', '1111', '0001', '1110']);
  });
});

describe('forced and tiny positions', () => {
  it('one legal move: k = 0, M = 1, empty code', () => {
    const m = mappingFromMoves([{ uci: 'h8h7', san: 'Kh7' }]);
    expect([m.legalCount, m.k, m.M]).toEqual([1, 0, 1]);
    expect(m.moves[0].code).toBe('');
    expect(moveForValue(m, 0).san).toBe('Kh7');
  });

  it('three moves: k = 1, only the first two are mapped', () => {
    const m = mappingFromMoves([
      { uci: 'a1a2', san: 'Ra2' },
      { uci: 'a1a3', san: 'Ra3' },
      { uci: 'a1a4', san: 'Ra4' },
    ]);
    expect(m.moves.map((x) => [x.uci, x.code])).toEqual([
      ['a1a4', '0'],
      ['a1a3', '1'],
      ['a1a2', null],
    ]);
  });

  it('promotion suffix takes part in the sort (r > q > n > b)', () => {
    const m = mappingFromMoves(
      ['b', 'n', 'q', 'r'].map((p) => ({ uci: `e7e8${p}`, san: `e8=${p.toUpperCase()}` })),
    );
    expect(m.moves.map((x) => x.uci)).toEqual(['e7e8r', 'e7e8q', 'e7e8n', 'e7e8b']);
  });
});

describe('bit helpers', () => {
  it('A = 01000001, read MSB first', () => {
    expect(textToBits('A')).toBe('01000001');
  });
  it('bytes <-> bits round-trip, with UTF-8 multi-byte characters', () => {
    const bits = textToBits('é😀');
    expect(decodeUtf8Strict(bitsToBytes(bits))).toBe('é😀');
    expect(bytesToBits(bitsToBytes(bits))).toBe(bits);
  });
  it('rejects invalid UTF-8', () => {
    expect(() => decodeUtf8Strict(new Uint8Array([0xff]))).toThrow(/UTF-8/);
    expect(() => decodeUtf8Strict(new Uint8Array([0xc3]))).toThrow(/UTF-8/);
  });
  it('keeps a leading BOM', () => {
    expect(decodeUtf8Strict(new Uint8Array([0xef, 0xbb, 0xbf, 0x41]))).toBe('\uFEFFA');
  });
});
