import { CodecError } from './errors';
import { START_FEN } from './position';
import type { GameResult } from './types';

const RESULTS = new Set<string>(['1-0', '0-1', '1/2-1/2', '*']);

export interface PgnGameInput {
  sans: string[];
  result: GameResult;
}

export interface ParsedPgnGame {
  headers: Record<string, string>;
  sans: string[];
  result: GameResult | null;
}

/**
 * Headers are constant on purpose: nothing about the message, its length or
 * the number of games may leak into them (only the game's own result varies).
 */
function headerBlock(result: GameResult, startFen: string): string[] {
  const lines = [
    '[Event "Chess Text Codec"]',
    '[Site "?"]',
    '[Date "????.??.??"]',
    '[Round "?"]',
    '[White "?"]',
    '[Black "?"]',
    `[Result "${result}"]`,
  ];
  if (startFen !== START_FEN) {
    lines.push('[SetUp "1"]', `[FEN "${startFen}"]`);
  }
  return lines;
}

function wrap(tokens: string[], width = 80): string {
  const lines: string[] = [];
  let line = '';
  for (const t of tokens) {
    if (line === '') line = t;
    else if (line.length + 1 + t.length <= width) line += ' ' + t;
    else {
      lines.push(line);
      line = t;
    }
  }
  if (line !== '') lines.push(line);
  return lines.join('\n');
}

export function formatGame(game: PgnGameInput, startFen: string = START_FEN): string {
  const whiteFirst = startFen.split(' ')[1] !== 'b';
  const firstNumber = parseInt(startFen.split(' ')[5] ?? '1', 10) || 1;
  const tokens: string[] = [];
  game.sans.forEach((san, i) => {
    const whiteMove = whiteFirst ? i % 2 === 0 : i % 2 === 1;
    const number = firstNumber + Math.floor((i + (whiteFirst ? 0 : 1)) / 2);
    if (whiteMove) tokens.push(`${number}.`);
    else if (i === 0) tokens.push(`${number}...`);
    tokens.push(san);
  });
  tokens.push(game.result);
  return headerBlock(game.result, startFen).join('\n') + '\n\n' + wrap(tokens) + '\n';
}

export function formatPgn(games: PgnGameInput[], startFen: string = START_FEN): string {
  return games.map((g) => formatGame(g, startFen)).join('\n');
}

const TAG_RE = /\[\s*([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\s*\]/y;

/**
 * Minimal PGN reader. It returns the mainline of every game and skips
 * comments, variations, NAGs, escape lines and move numbers.
 */
export function parsePgn(text: string): ParsedPgnGame[] {
  const games: ParsedPgnGame[] = [];
  // `as` stops TypeScript narrowing this to `null`: it is reassigned inside the closures below.
  let current = null as ParsedPgnGame | null;
  let finished = false;
  const start = (): ParsedPgnGame => {
    current = { headers: {}, sans: [], result: null };
    finished = false;
    return current;
  };
  const finish = () => {
    if (current) games.push(current);
    current = null;
    finished = false;
  };

  const n = text.length;
  let i = 0;
  let atLineStart = true;
  while (i < n) {
    const ch = text[i];
    if (ch === '\n') {
      atLineStart = true;
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '%' && atLineStart) {
      while (i < n && text[i] !== '\n') i++;
      continue;
    }
    atLineStart = false;

    if (ch === '[') {
      TAG_RE.lastIndex = i;
      const m = TAG_RE.exec(text);
      if (!m) throw new CodecError(`Malformed PGN tag near "${text.slice(i, i + 30)}".`);
      if (current && (current.sans.length > 0 || finished || current.result !== null)) finish();
      const g = current ?? start();
      g.headers[m[1]] = m[2].replace(/\\(.)/g, '$1');
      i = TAG_RE.lastIndex;
      continue;
    }
    if (ch === '{') {
      const end = text.indexOf('}', i + 1);
      if (end < 0) throw new CodecError('Unterminated { comment in PGN.');
      i = end + 1;
      continue;
    }
    if (ch === ';') {
      while (i < n && text[i] !== '\n') i++;
      continue;
    }
    if (ch === '(') {
      let depth = 0;
      while (i < n) {
        const c = text[i];
        if (c === '{') {
          const end = text.indexOf('}', i + 1);
          if (end < 0) throw new CodecError('Unterminated { comment in PGN.');
          i = end;
        } else if (c === '(') depth++;
        else if (c === ')') {
          depth--;
          if (depth === 0) break;
        }
        i++;
      }
      if (depth !== 0) throw new CodecError('Unbalanced parentheses (variation) in PGN.');
      i++;
      continue;
    }
    if (ch === ')') throw new CodecError('Unbalanced ")" in PGN.');
    if (ch === '$') {
      i++;
      while (i < n && /[0-9]/.test(text[i])) i++;
      continue;
    }

    let j = i;
    while (j < n && !/[\s{}();]/.test(text[j])) j++;
    let word = text.slice(i, j);
    i = j;

    if (RESULTS.has(word)) {
      const g = current ?? start();
      g.result = word as GameResult;
      finished = true;
      finish();
      continue;
    }
    word = word.replace(/^\d+\.+/, '').replace(/[!?]+$/, '');
    if (word === '') continue;
    if (/^\d+$/.test(word)) throw new CodecError(`Unexpected token "${word}" in PGN.`);
    const g = current ?? start();
    if (finished) throw new CodecError('Moves after the game result.');
    g.sans.push(word);
  }
  if (current) finish();
  return games;
}
