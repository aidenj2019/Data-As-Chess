import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { START_FEN } from '../codec';
import type { Step } from '../codec';
import { BitStream } from './BitStream';
import { Board } from './Board';

interface ReplayProps {
  steps: Step[];
  /** Full message bit stream, used for the highlighted display. */
  bits: string;
  /** Bits dropped as padding by the decoder, shown after the stream. */
  discardedBits?: string;
}

export function Replay({ steps, bits, discardedBits = '' }: ReplayProps) {
  const [cursor, setCursor] = useState(0);
  const [showBefore, setShowBefore] = useState(false);
  const [playing, setPlaying] = useState(false);
  const chosenRow = useRef<HTMLTableRowElement | null>(null);

  const total = steps.length;
  const c = Math.min(cursor, total);

  useEffect(() => {
    if (cursor > total) setCursor(total);
  }, [cursor, total]);

  useEffect(() => {
    if (!playing) return;
    if (c >= total) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => setCursor((x) => Math.min(x + 1, total)), 600);
    return () => clearTimeout(id);
  }, [playing, c, total]);

  useEffect(() => {
    chosenRow.current?.scrollIntoView?.({ block: 'nearest' });
  }, [c, steps]);

  const current: Step | null = c > 0 ? steps[c - 1] : null;
  const shown: Step | null = current ?? steps[0] ?? null;
  const fen = current ? (showBefore ? current.fenBefore : current.fenAfter) : START_FEN;
  const gameCount = total > 0 ? steps[total - 1].game + 1 : 0;

  const go = (n: number) => {
    setPlaying(false);
    setCursor(Math.max(0, Math.min(total, n)));
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) {
      if (!(e.target instanceof HTMLInputElement && e.target.type === 'range')) return;
    }
    if (e.key === 'ArrowRight') go(c + 1);
    else if (e.key === 'ArrowLeft') go(c - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(total);
    else return;
    e.preventDefault();
  };

  const currentGameSteps = shown ? steps.filter((s) => s.game === shown.game) : [];

  return (
    <section className="replay" tabIndex={0} onKeyDown={onKeyDown} aria-label="Game replay">
      <div className="replay-board">
        <Board fen={fen} from={current?.from} to={current?.to} />
        <div className="controls">
          <button onClick={() => go(0)} disabled={c === 0} aria-label="First position" title="Start">
            ⏮
          </button>
          <button onClick={() => go(c - 1)} disabled={c === 0} aria-label="Step back" title="Back (←)">
            ◀
          </button>
          <button
            onClick={() => (c >= total ? (go(0), setPlaying(true)) : setPlaying((p) => !p))}
            disabled={total === 0}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? '⏸' : '▶▶'}
          </button>
          <button onClick={() => go(c + 1)} disabled={c >= total} aria-label="Step forward" title="Forward (→)">
            ▶
          </button>
          <button onClick={() => go(total)} disabled={c >= total} aria-label="Last position" title="End">
            ⏭
          </button>
        </div>
        <input
          type="range"
          min={0}
          max={total}
          value={c}
          onChange={(e) => go(Number(e.target.value))}
          disabled={total === 0}
          aria-label="Step slider"
        />
        <div className="muted small center">
          Step {c} of {total}
          {current && ` · game ${current.game + 1} of ${gameCount}`}
        </div>
        <label className="small">
          <input type="checkbox" checked={showBefore} onChange={(e) => setShowBefore(e.target.checked)} /> Show the
          position before the move
        </label>
      </div>

      <div className="replay-info">
        {total === 0 ? (
          <p className="muted">No moves to show.</p>
        ) : (
          shown && (
            <>
              <div className="stepline">
                {current ? (
                  <>
                    <strong>
                      {current.moveNumber}
                      {current.color === 'w' ? '.' : '...'} {current.san}
                    </strong>{' '}
                    <span className="muted">
                      ({current.uci}) · game {current.game + 1}, ply {current.ply}
                    </span>
                  </>
                ) : (
                  <span className="muted">Starting position. Step forward to play the first move.</span>
                )}
              </div>

              <dl className="facts" data-testid="facts">
                <dt>Legal moves (n)</dt>
                <dd data-testid="legal-count">{shown.mapping.legalCount}</dd>
                <dt>Bits per move (k)</dt>
                <dd data-testid="k">
                  {shown.k}
                  {shown.forced && <span className="badge">forced move: 0 bits</span>}
                </dd>
                <dt>Moves mapped (M)</dt>
                <dd data-testid="m">{shown.mapping.M}</dd>
                <dt>{current ? 'Bits of this move' : 'Bits of the next move'}</dt>
                <dd data-testid="move-bits" className="mono">
                  {current ? (
                    <>
                      <span className="hl">{shown.bits.slice(0, shown.bits.length - shown.padBits) || '—'}</span>
                      {shown.padBits > 0 && (
                        <span className="pad" title="zero padding">
                          {shown.bits.slice(shown.bits.length - shown.padBits)}
                        </span>
                      )}
                      {shown.padBits > 0 && <span className="muted small"> (padding)</span>}
                    </>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </dd>
              </dl>

              <BitStream
                bits={bits}
                start={current ? current.bitStart : 0}
                end={current ? current.bitEnd : 0}
              />
              {discardedBits !== '' && (
                <div className="muted small">
                  Discarded trailing padding: <span className="mono">{discardedBits}</span>
                </div>
              )}

              <div className="map-title">
                Mapping used {current ? 'for this move' : 'for the first move'}
                <span className="muted small">
                  {' '}
                  — sorted descending by UCI; only the first {shown.mapping.M} get codes
                </span>
              </div>
              <div className="map-scroll">
                <table className="map">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Move</th>
                      <th>UCI</th>
                      <th>Code</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.mapping.moves.map((m) => {
                      const chosen = current !== null && m.uci === current.uci;
                      return (
                        <tr
                          key={m.uci}
                          ref={chosen ? chosenRow : undefined}
                          className={[chosen ? 'chosen' : '', m.code === null ? 'unmapped' : ''].join(' ')}
                        >
                          <td>{m.index + 1}</td>
                          <td>{m.san}</td>
                          <td className="mono">{m.uci}</td>
                          <td className="mono">{m.code === null ? 'unmapped' : m.code === '' ? '(none)' : m.code}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}
      </div>

      {shown && (
        <div className="movelist" aria-label="Moves">
          <div className="map-title">Game {shown.game + 1} moves</div>
          {currentGameSteps.map((s) => (
            <button
              key={`${s.game}-${s.ply}`}
              className={'mv' + (current && s.game === current.game && s.ply === current.ply ? ' active' : '')}
              onClick={() => go(steps.indexOf(s) + 1)}
            >
              {s.color === 'w' ? `${s.moveNumber}. ` : ''}
              {s.san}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
