const GLYPH: Record<string, string> = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

interface BoardProps {
  fen: string;
  /** Squares to highlight (the move being shown). */
  from?: string;
  to?: string;
}

export function Board({ fen, from, to }: BoardProps) {
  const rows = fen.split(' ')[0].split('/');
  const cells: JSX.Element[] = [];

  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/[1-8]/.test(ch)) {
        const empty = parseInt(ch, 10);
        for (let e = 0; e < empty; e++) {
          cells.push(square(f, r, null, from, to));
          f++;
        }
      } else {
        cells.push(square(f, r, ch, from, to));
        f++;
      }
    }
  });

  return (
    <div className="board" role="img" aria-label={`Chess position ${fen}`}>
      {cells}
    </div>
  );
}

function square(
  file: number,
  rankIndex: number,
  piece: string | null,
  from?: string,
  to?: string,
): JSX.Element {
  const name = 'abcdefgh'[file] + String(8 - rankIndex);
  const light = (file + rankIndex) % 2 === 0;
  const cls = ['sq', light ? 'light' : 'dark'];
  if (name === from) cls.push('from');
  if (name === to) cls.push('to');
  const white = piece !== null && piece === piece.toUpperCase();
  return (
    <div key={name} className={cls.join(' ')} data-square={name}>
      {file === 0 && <span className="coord rank">{8 - rankIndex}</span>}
      {rankIndex === 7 && <span className="coord file">{'abcdefgh'[file]}</span>}
      {piece && <span className={`piece ${white ? 'w' : 'b'}`}>{GLYPH[piece.toLowerCase()]}</span>}
    </div>
  );
}
