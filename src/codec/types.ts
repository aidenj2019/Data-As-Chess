export type GameResult = '1-0' | '0-1' | '1/2-1/2' | '*';

/** A legal move as UCI (with promotion suffix) plus its SAN. */
export interface LegalMove {
  uci: string;
  san: string;
}

/** A legal move after sorting, with its position in the mapping. */
export interface MappedMove extends LegalMove {
  /** 0-based position in the descending-UCI order. */
  index: number;
  /** Numeric code value, or null if the move is beyond the first M moves. */
  value: number | null;
  /** k-bit code string (empty string when k = 0), or null if unmapped. */
  code: string | null;
}

export interface Mapping {
  /** n: number of legal moves. */
  legalCount: number;
  /** k = floor(log2 n), or 0 when n <= 1. */
  k: number;
  /** M = 2^k, the number of moves that receive a code. */
  M: number;
  /** All legal moves in descending UCI order. */
  moves: MappedMove[];
}

/** One ply of an encoded or decoded game. */
export interface Step {
  /** 0-based game index. */
  game: number;
  /** 1-based ply within the game. */
  ply: number;
  color: 'w' | 'b';
  moveNumber: number;
  fenBefore: string;
  fenAfter: string;
  san: string;
  uci: string;
  from: string;
  to: string;
  mapping: Mapping;
  k: number;
  forced: boolean;
  /** The k-bit code of the move (for the encoder this includes any zero padding). */
  bits: string;
  /** Number of zero bits appended to the message to fill the last group. */
  padBits: number;
  /** Offsets into the message bit stream: [bitStart, bitEnd). Padding is not part of the stream. */
  bitStart: number;
  bitEnd: number;
}

export interface Game {
  sans: string[];
  result: GameResult;
  steps: Step[];
}
