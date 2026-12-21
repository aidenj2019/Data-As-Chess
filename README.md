# Data As Chess

Hide text in legal chess games, and recover it from the moves alone.

Type a message and the app plays it out as a real chess game. Paste the game's PGN back in and it recovers the exact original text. Everything runs locally in your browser, with no server and no network calls.

Built with React, TypeScript, Vite and [chess.js](https://github.com/jhlywa/chess.js).

## Quick start

Requires Node.js 18 or newer.

```bash
npm install
npm run dev     # open http://localhost:5173
npm test        # run the test suite
```

Press Ctrl+C in the terminal to stop the dev server.

Other commands: `npm run build` (type-check and build into `dist/`), `npm run preview` (serve the build), `npm run typecheck`, `npm run test:watch`.

## Using the app

**Encode tab.** Enter text, or load a `.txt` file. The app shows the generated PGN, with Copy, Download and "Open in Decode" buttons. A badge confirms that decoding the PGN gives back your exact text.

**Decode tab.** Paste or upload PGN (several games can follow one another) and read the recovered text. If something is wrong, the error names the game and move that failed.

**Replay panel.** Step through the game with the buttons, the slider or the arrow keys, or press play. At each step it shows:

- the number of legal moves and how many bits the move carries,
- the move's bits, highlighted inside the whole message,
- the full mapping table for that position, with the chosen move highlighted.

## How it works

1. The text is converted to UTF-8 bytes and read bit by bit, most significant bit first.
2. Before every move, all legal moves are sorted in descending order of their UCI string.
3. With `n` legal moves, `k = floor(log2 n)` and `M = 2^k`. The first `M` moves are kept and given `k`-bit codes in the order `0, M-1, 1, M-2, 2, M-3, ...`.
4. The next `k` bits choose the move to play. A forced move (only one legal move) uses no bits. A short last group is padded with zeros, and encoding stops when the input ends.
5. If a game ends while bits remain, a new game starts. All games are exported in order. The PGN headers are constant, so neither the message nor its length appears in the PGN.

Decoding replays each game, rebuilds the same mapping before every move, rejects illegal or unmapped moves, joins all the bits, checks that any leftover partial byte is all zeros, and decodes the rest as strict UTF-8.

**Example.** The letter `A` is `01000001`. At the start there are 20 legal moves, so 16 are mapped using 4 bits, and `0100` is `e4`. After 1. e4, Black also has 20 moves, and `0001` is `Nh6`. So `1. e4 Nh6` decodes to `A`.

### Design choices

- A game ends on checkmate, stalemate, insufficient material, threefold repetition or the fifty-move rule (chess.js `isGameOver()`). The decoder rejects moves after that point.
- Results in the PGN (`1-0`, `0-1`, `1/2-1/2`, `*`) come from the final position, not from the message.
- Empty text produces one empty game, which decodes to the empty string.
- Games must start from the standard position. PGN with a `FEN` header is rejected.

## Project layout

```
src/codec/        mapping, bits, PGN, encode and decode logic
src/components/   board, bit stream and replay panel
src/App.tsx       Encode and Decode tabs
src/**/*.test.*   Vitest tests
```

## Tests

`npm test` covers the opening-move mapping (20 moves, 16 choices, 4 bits), the `A` example, round-trips for `hello world!`, emoji and multi-game messages, forced moves, padding, invalid input, and both UI tabs.

## License

MIT
