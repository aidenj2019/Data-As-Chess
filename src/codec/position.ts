import { Chess } from 'chess.js';
import { mappingFromMoves } from './mapping';
import type { GameResult, LegalMove, Mapping } from './types';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function legalMoves(chess: Chess): LegalMove[] {
  return chess.moves({ verbose: true }).map((m) => ({
    uci: m.from + m.to + (m.promotion ?? ''),
    san: m.san,
  }));
}

export function buildMapping(chess: Chess): Mapping {
  return mappingFromMoves(legalMoves(chess));
}

/**
 * A game is over on checkmate, stalemate, insufficient material, threefold
 * repetition or the fifty-move rule (chess.js `isGameOver`). Encoder and
 * decoder must share this rule, so it lives in one place.
 */
export function isOver(chess: Chess): boolean {
  return chess.isGameOver();
}

export function gameResult(chess: Chess): GameResult {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? '0-1' : '1-0';
  if (chess.isGameOver()) return '1/2-1/2';
  return '*';
}

export function splitUci(uci: string): { from: string; to: string; promotion?: string } {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci.slice(4) : undefined,
  };
}
