import { Chess } from 'chess.js';
import { isBitString, textToBits } from './bits';
import { CodecError } from './errors';
import { moveForValue } from './mapping';
import { formatPgn } from './pgn';
import { START_FEN, buildMapping, gameResult, isOver, splitUci } from './position';
import type { Game, Step } from './types';

export interface EncodeOptions {
  /** Test hook: begin each game from this FEN instead of the standard start. */
  startFen?: string;
}

export interface EncodeResult {
  /** The message as a bit string (MSB first per byte). */
  bits: string;
  games: Game[];
  /** All steps of all games, in order. */
  steps: Step[];
  pgn: string;
}

/** Encode an arbitrary bit string as one or more legal chess games. */
export function encodeBits(bits: string, options: EncodeOptions = {}): EncodeResult {
  if (!isBitString(bits)) throw new CodecError('Bit string may only contain 0 and 1.');
  const startFen = options.startFen ?? START_FEN;
  const games: Game[] = [];
  const steps: Step[] = [];
  let pos = 0;

  if (bits.length === 0) {
    // An empty message still yields one (empty) game so the PGN is not blank.
    games.push({ sans: [], result: '*', steps: [] });
  }

  while (pos < bits.length) {
    const gameIndex = games.length;
    const chess = new Chess(startFen);
    const game: Game = { sans: [], result: '*', steps: [] };

    while (pos < bits.length && !isOver(chess)) {
      const fenBefore = chess.fen();
      const mapping = buildMapping(chess);
      const k = mapping.k;
      const real = bits.slice(pos, pos + k);
      const padBits = k - real.length;
      const code = real + '0'.repeat(padBits);
      const value = k === 0 ? 0 : parseInt(code, 2);
      const mv = moveForValue(mapping, value);
      const { from, to, promotion } = splitUci(mv.uci);
      const color = chess.turn();
      chess.move({ from, to, promotion });

      const ply = game.sans.length + 1;
      const step: Step = {
        game: gameIndex,
        ply,
        color,
        moveNumber: Math.ceil(ply / 2),
        fenBefore,
        fenAfter: chess.fen(),
        san: mv.san,
        uci: mv.uci,
        from,
        to,
        mapping,
        k,
        forced: k === 0,
        bits: code,
        padBits,
        bitStart: pos,
        bitEnd: pos + real.length,
      };
      pos += real.length;
      game.sans.push(mv.san);
      game.steps.push(step);
      steps.push(step);
    }

    if (game.steps.length === 0) {
      // Only reachable with a custom start position that is already over;
      // without this check the loop would never terminate.
      throw new CodecError('The start position has no legal moves, so no bits can be encoded.');
    }
    game.result = gameResult(chess);
    games.push(game);
  }

  return { bits, games, steps, pgn: formatPgn(games, startFen) };
}

export function encodeText(text: string, options: EncodeOptions = {}): EncodeResult {
  return encodeBits(textToBits(text), options);
}
