import { Chess } from 'chess.js';
import { bitsToBytes, decodeUtf8Strict } from './bits';
import { CodecError } from './errors';
import { parsePgn } from './pgn';
import { START_FEN, buildMapping, gameResult, isOver, splitUci } from './position';
import type { Game, Step } from './types';

export interface DecodeOptions {
  /** Test hook: games begin from this FEN instead of the standard start. */
  startFen?: string;
}

export interface DecodeResult {
  /** Recovered text, or null when decoding failed. */
  text: string | null;
  error: string | null;
  /** 1-based game and ply where a replay error happened, if any. */
  errorAt: { game: number; ply: number } | null;
  games: Game[];
  /** Every ply that was replayed successfully (partial when there is an error). */
  steps: Step[];
  /** Bits collected from the moves, all games joined. */
  bits: string;
  /** Trailing zero bits (fewer than 8) that were dropped as padding. */
  discardedBits: string;
}

/**
 * Decode PGN text back to the original message. Never throws: failures are
 * reported in `error`, together with whatever was replayed up to that point.
 */
export function decodePgn(pgn: string, options: DecodeOptions = {}): DecodeResult {
  const startFen = options.startFen ?? START_FEN;
  const games: Game[] = [];
  const steps: Step[] = [];
  let bits = '';
  let discardedBits = '';

  const fail = (e: unknown): DecodeResult => {
    const err = e instanceof CodecError ? e : new CodecError(String(e));
    return {
      text: null,
      error: err.message,
      errorAt: err.game !== null && err.ply !== null ? { game: err.game + 1, ply: err.ply } : null,
      games,
      steps,
      bits,
      discardedBits,
    };
  };

  try {
    const parsed = parsePgn(pgn);
    if (parsed.length === 0) throw new CodecError('No games found in the PGN.');

    parsed.forEach((pg, gameIndex) => {
      const fenHeader = pg.headers['FEN'];
      if (fenHeader !== undefined && fenHeader !== startFen) {
        throw new CodecError(
          `Game ${gameIndex + 1} does not start from the standard starting position (FEN header present).`,
          gameIndex,
          0,
        );
      }
      const chess = new Chess(startFen);
      const game: Game = { sans: [], result: '*', steps: [] };
      games.push(game);

      pg.sans.forEach((san, i) => {
        const ply = i + 1;
        if (isOver(chess)) {
          throw new CodecError(
            `Game ${gameIndex + 1}: move ${san} appears after the game has already ended.`,
            gameIndex,
            ply,
          );
        }
        const fenBefore = chess.fen();
        const mapping = buildMapping(chess);
        const color = chess.turn();
        let played;
        try {
          played = chess.move(san);
        } catch {
          throw new CodecError(`Game ${gameIndex + 1}, ply ${ply}: illegal move "${san}".`, gameIndex, ply);
        }
        const uci = played.from + played.to + (played.promotion ?? '');
        const mapped = mapping.moves.find((m) => m.uci === uci);
        if (!mapped || mapped.code === null) {
          throw new CodecError(
            `Game ${gameIndex + 1}, ply ${ply}: move ${played.san} is legal but not in the mapping ` +
              `(it ranks ${(mapped?.index ?? -1) + 1} of ${mapping.legalCount}; only the first ${mapping.M} are used).`,
            gameIndex,
            ply,
          );
        }
        const { from, to } = splitUci(uci);
        const step: Step = {
          game: gameIndex,
          ply,
          color,
          moveNumber: Math.ceil(ply / 2),
          fenBefore,
          fenAfter: chess.fen(),
          san: played.san,
          uci,
          from,
          to,
          mapping,
          k: mapping.k,
          forced: mapping.k === 0,
          bits: mapped.code,
          padBits: 0,
          bitStart: bits.length,
          bitEnd: bits.length + mapped.code.length,
        };
        bits += mapped.code;
        game.sans.push(played.san);
        game.steps.push(step);
        steps.push(step);
      });
      game.result = gameResult(chess);
    });

    // Join all games' bits first, then check the padding.
    const extra = bits.length % 8;
    const tail = extra === 0 ? '' : bits.slice(bits.length - extra);
    if (/1/.test(tail)) {
      throw new CodecError(
        `The last ${extra} bit${extra === 1 ? '' : 's'} (${tail}) do not make a full byte and are not all zero, so they are not valid padding.`,
      );
    }
    discardedBits = tail;
    const text = decodeUtf8Strict(bitsToBytes(bits.slice(0, bits.length - extra)));
    return { text, error: null, errorAt: null, games, steps, bits, discardedBits };
  } catch (e) {
    return fail(e);
  }
}
