import type { LegalMove, MappedMove, Mapping } from './types';

/**
 * Pure mapping logic. It knows nothing about chess rules: it only receives
 * the list of legal moves (as UCI + SAN) and builds the bit mapping.
 */

/** k = floor(log2 n); 0 for n <= 1 (a forced move consumes no bits). */
export function bitsPerMove(n: number): number {
  return n < 2 ? 0 : 31 - Math.clz32(n);
}

/** Descending lexicographic order on UCI strings (promotion suffix included). */
export function compareUciDescending(a: string, b: string): number {
  return a < b ? 1 : a > b ? -1 : 0;
}

/**
 * Value assigned to the move at sorted position `index` among the first M:
 * the order of assignment is 0, M-1, 1, M-2, 2, M-3, ... (low, high, low, ...).
 */
export function valueForIndex(index: number, M: number): number {
  return index % 2 === 0 ? index / 2 : M - (index + 1) / 2;
}

/** Inverse of valueForIndex. */
export function indexForValue(value: number, M: number): number {
  if (M === 1) return 0;
  return value < M / 2 ? 2 * value : 2 * (M - value) - 1;
}

export function toCode(value: number, k: number): string {
  return k === 0 ? '' : value.toString(2).padStart(k, '0');
}

export function mappingFromMoves(legal: LegalMove[]): Mapping {
  const n = legal.length;
  const k = bitsPerMove(n);
  const M = 2 ** k;
  const sorted = [...legal].sort((a, b) => compareUciDescending(a.uci, b.uci));
  const moves: MappedMove[] = sorted.map((m, index) => {
    if (index < M) {
      const value = valueForIndex(index, M);
      return { ...m, index, value, code: toCode(value, k) };
    }
    return { ...m, index, value: null, code: null };
  });
  return { legalCount: n, k, M, moves };
}

/** The move that carries the given code value. */
export function moveForValue(mapping: Mapping, value: number): MappedMove {
  const index = indexForValue(value, mapping.M);
  return mapping.moves[index];
}
