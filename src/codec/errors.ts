/** Error raised for any invalid input to the codec. */
export class CodecError extends Error {
  readonly game: number | null;
  readonly ply: number | null;

  constructor(message: string, game: number | null = null, ply: number | null = null) {
    super(message);
    this.name = 'CodecError';
    this.game = game;
    this.ply = ply;
  }
}
