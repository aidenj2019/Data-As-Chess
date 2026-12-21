# Chess Text Codec

Turn text into legal chess games, and recover the original text from the moves alone.
React + TypeScript + [chess.js](https://github.com/jhlywa/chess.js). Everything runs locally in your browser; there are no network calls at runtime.

## Quick start

Requires Node.js 18 or newer.

```bash
npm install        # install dependencies
npm run dev        # start the app (http://localhost:5173)
npm test           # run the test suite once
```

Other commands:

```bash
npm run typecheck  # TypeScript check
npm run build      # type-check and build a static site into dist/
npm run preview    # serve the built site locally
npm run test:watch # tests in watch mode
```

## Using the app

**Encode tab.** Type or paste text (or load a text file). The app converts it to UTF-8 bytes, plays it out as one or more legal games, and shows the PGN with Copy, Download and "Open in Decode" buttons. A badge confirms that decoding the PGN returns your exact text.

**Decode tab.** Paste, upload or type PGN (several games may follow each other) and read the recovered text. Errors say which game and ply failed and why; the moves replayed before the error stay visible.

**Replay panel (both tabs).** Step with the buttons, the slider, or the arrow keys (click the panel first), or press play. For each step it shows:

- the legal move count `n`, bits per move `k = floor(log2 n)` and mapped moves `M = 2^k`;
- the bits of the current move, highlighted inside the full message bit stream (grouped by byte);
- the whole mapping table for that ply, with the chosen move highlighted and unmapped moves greyed out.

A checkbox switches the board between the position after the move (default) and before it.

## How it works

**Encoding.**

1. Text becomes UTF-8 bytes, read most significant bit first.
2. Start from the normal starting position. Before every ply, sort all legal moves in descending order of their UCI string (promotion suffix included).
3. With `n` legal moves, `k = floor(log2 n)` and `M = 2^k`. The first `M` moves are kept and given `k`-bit values in the order `0, M-1, 1, M-2, 2, M-3, ...`.
4. Read the next `k` bits, play that move. A forced move (`n = 1`, so `k = 0`) uses no bits. A short last group is padded on the right with zeros. Stop when the input ends.
5. If a game ends while bits remain, a new game starts from the standard position. All games are exported in order. The PGN headers are constant and there are no comments, so neither the message nor its length appears in the PGN.

**Decoding.** Replay each game's mainline from the starting position, rebuild the same mapping before every ply, reject illegal or unmapped moves, and append the exact `k` bits of each move (leading zeros kept). All games' bits are joined, an incomplete final byte must be all zeros (and is discarded), and the remaining bytes are decoded as strict UTF-8.

Worked example: `A` is `01000001`. At the start there are 20 legal moves, so 16 are mapped with 4 bits; `0100` is `e4`. After 1. e4 Black also has 20 moves and `0001` is `Nh6`. So `1. e4 Nh6` decodes to `A`.

### Choices the spec leaves open

- **When a game ends:** checkmate, stalemate, insufficient material, threefold repetition or the fifty-move rule (chess.js `isGameOver()`). Encoder and decoder share this rule, and the decoder rejects a move that appears after it.
- **Game results** in the PGN (`1-0`, `0-1`, `1/2-1/2`, `*`) come from the final position, not from the message. The last game of a message usually ends with `*`.
- **Empty text** produces a single empty game (`*`), which decodes to the empty string.
- **Start position:** PGN with a `FEN` header is rejected; games must start from the standard position.
- **PGN reading** keeps the mainline only and skips comments, variations, NAGs and `%` lines. SAN parsing is chess.js's.
- **A leading BOM** in the text is preserved (not stripped) on decode.

## Project layout

```
src/codec/       pure logic: mapping, bits, PGN, encode, decode (the only chess.js user is position.ts + encode/decode)
src/components/  Board, BitStream, Replay
src/App.tsx      Encode / Decode tabs
src/**/*.test.*  Vitest suites (codec in Node, UI in jsdom)
```

`src/codec/mapping.ts` has no chess.js dependency: it only turns a list of legal moves into the bit mapping.

## Tests

`npm test` covers: 20 opening moves giving 16 choices and 4 bits; `A = 01000001` with `0100 -> e4` and `0001 -> Nh6`, and `1. e4 Nh6` decoding to `A`; round-trips for `hello world!`, emoji and a multi-game message; forced moves, padding, and invalid input (illegal moves, unmapped moves, non-zero padding, invalid UTF-8, malformed PGN, FEN headers, moves after game end); plus UI tests for both tabs.

## Publishing on GitHub

```bash
git init -b main
git add .
git commit -m "Initial commit"
# with the GitHub CLI:
gh repo create chess-text-codec --public --source=. --push
# or create an empty repo on github.com, then:
git remote add origin https://github.com/<you>/chess-text-codec.git
git push -u origin main
```

Run `npm install` once before committing if you want a `package-lock.json` in the repo (recommended), then change `npm install` to `npm ci` in `.github/workflows/ci.yml`.

To host it on GitHub Pages: build with `npm run build` and publish `dist/` (asset paths are relative, so a sub-path works).

## License

MIT
