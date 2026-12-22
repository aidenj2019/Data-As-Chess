import { useMemo, useRef, useState } from 'react';
import { decodePgn, encodeText } from './codec';
import { Replay } from './components/Replay';
import { copyText, downloadText, readFileText } from './util';

type Tab = 'encode' | 'decode';

const SAMPLES: { label: string; text: string }[] = [
  { label: 'A', text: 'A' },
  { label: 'hello world!', text: 'hello world!' },
  { label: 'Emoji', text: 'Chess ♞ + 😀 = 你好 🎉' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('encode');
  const [text, setText] = useState('A');
  const [pgnInput, setPgnInput] = useState('');

  return (
    <div className="app">
      <header>
        <nav className="topbar">
          <span className="wordmark">Chess Text Codec</span>
          <div role="tablist" className="tabs">
            <button role="tab" aria-selected={tab === 'encode'} onClick={() => setTab('encode')}>
              Encode
            </button>
            <button role="tab" aria-selected={tab === 'decode'} onClick={() => setTab('decode')}>
              Decode
            </button>
          </div>
        </nav>
        <div className="hero">
          <h1>
            Text in,
            <br />
            chess out.
          </h1>
          <p className="lede">
            Hide text in legal chess games, and recover it from the moves alone. Everything runs in your browser. Built by Aiden Joseph.
          </p>
        </div>
      </header>

      {tab === 'encode' ? (
        <EncodeTab
          text={text}
          setText={setText}
          openInDecode={(pgn) => {
            setPgnInput(pgn);
            setTab('decode');
          }}
        />
      ) : (
        <DecodeTab pgn={pgnInput} setPgn={setPgnInput} />
      )}
    </div>
  );
}

function useFlash(): [string, (msg: string) => void] {
  const [msg, setMsg] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flash = (m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(''), 1800);
  };
  return [msg, flash];
}

function EncodeTab({
  text,
  setText,
  openInDecode,
}: {
  text: string;
  setText: (t: string) => void;
  openInDecode: (pgn: string) => void;
}) {
  const result = useMemo(() => encodeText(text), [text]);
  const roundTrip = useMemo(() => decodePgn(result.pgn), [result]);
  const [flash, setFlash] = useFlash();
  const fileRef = useRef<HTMLInputElement>(null);

  const byteCount = result.bits.length / 8;
  const plies = result.steps.length;

  return (
    <main className="cols">
      <div className="col">
        <div className="card">
          <label htmlFor="message" className="label">
            Message
          </label>
          <textarea
            id="message"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            spellCheck={false}
            placeholder="Type or paste text to encode…"
          />
          <div className="row">
            <span className="muted small">Samples:</span>
            {SAMPLES.map((s) => (
              <button key={s.label} className="chip" onClick={() => setText(s.text)}>
                {s.label}
              </button>
            ))}
            <button className="chip" onClick={() => fileRef.current?.click()}>
              Load text file…
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,text/plain"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setText(await readFileText(f));
                e.target.value = '';
              }}
            />
          </div>
          <div className="stats" data-testid="stats">
            <span className="tag">{byteCount} bytes</span>
            <span className="tag">{result.bits.length} bits</span>
            <span className="tag">
              {result.games.length} game{result.games.length === 1 ? '' : 's'}
            </span>
            <span className="tag">{plies} plies</span>
            <span
              className={'tag ' + (roundTrip.text === text ? 'ok' : 'bad')}
              data-testid="roundtrip"
              title="Decoding the generated PGN gives back the message"
            >
              {roundTrip.text === text ? '✓ round-trip OK' : '✗ round-trip failed'}
            </span>
          </div>
        </div>

        <div className="card">
          <div className="row between">
            <label htmlFor="pgn-out" className="label">
              PGN
            </label>
            <div className="row">
              <button
                onClick={async () => setFlash((await copyText(result.pgn)) ? 'Copied' : 'Copy failed')}
                disabled={!result.pgn}
              >
                Copy
              </button>
              <button onClick={() => downloadText('message.pgn', result.pgn)} disabled={!result.pgn}>
                Download
              </button>
              <button className="accent" onClick={() => openInDecode(result.pgn)} disabled={!result.pgn}>
                Open in Decode →
              </button>
            </div>
          </div>
          <textarea id="pgn-out" className="mono" readOnly value={result.pgn} rows={10} spellCheck={false} />
          <div className="muted small">{flash || 'Headers are constant; the message never appears in the PGN.'}</div>
        </div>
      </div>

      <div className="col">
        <div className="card">
          <Replay steps={result.steps} bits={result.bits} />
        </div>
      </div>
    </main>
  );
}

function DecodeTab({ pgn, setPgn }: { pgn: string; setPgn: (p: string) => void }) {
  const result = useMemo(() => (pgn.trim() === '' ? null : decodePgn(pgn)), [pgn]);
  const [flash, setFlash] = useFlash();
  const fileRef = useRef<HTMLInputElement>(null);

  const loadExample = () => setPgn(encodeText('A').pgn);

  return (
    <main className="cols">
      <div className="col">
        <div className="card">
          <div className="row between">
            <label htmlFor="pgn-in" className="label">
              PGN
            </label>
            <div className="row">
              <button onClick={() => fileRef.current?.click()}>Upload…</button>
              <input
                ref={fileRef}
                type="file"
                accept=".pgn,.txt,text/plain"
                hidden
                data-testid="pgn-upload"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setPgn(await readFileText(f));
                  e.target.value = '';
                }}
              />
              <button onClick={async () => setFlash((await copyText(pgn)) ? 'Copied' : 'Copy failed')} disabled={!pgn}>
                Copy
              </button>
              <button onClick={() => downloadText('message.pgn', pgn)} disabled={!pgn}>
                Download
              </button>
              <button onClick={loadExample}>Example</button>
            </div>
          </div>
          <textarea
            id="pgn-in"
            className="mono"
            value={pgn}
            onChange={(e) => setPgn(e.target.value)}
            rows={10}
            spellCheck={false}
            placeholder="Paste one or more games (mainline moves from the standard start)…"
          />
          <div className="muted small">{flash || 'Several games may be pasted one after another.'}</div>
        </div>

        <div className="card">
          <div className="label">Decoded text</div>
          {result === null ? (
            <p className="muted">Paste a PGN above.</p>
          ) : result.error !== null ? (
            <div className="error" role="alert" data-testid="decode-error">
              {result.error}
            </div>
          ) : (
            <>
              <pre className="decoded" data-testid="decoded-text">
                {result.text}
              </pre>
              <div className="row">
                <button onClick={async () => setFlash((await copyText(result.text ?? '')) ? 'Copied' : 'Copy failed')}>
                  Copy text
                </button>
                <span className="muted small">
                  {result.games.length} game{result.games.length === 1 ? '' : 's'} · {result.bits.length} bits
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="col">
        <div className="card">
          <Replay steps={result?.steps ?? []} bits={result?.bits ?? ''} discardedBits={result?.discardedBits ?? ''} />
          {result?.error && result.steps.length > 0 && (
            <p className="muted small">Showing the moves that were replayed before the error.</p>
          )}
        </div>
      </div>
    </main>
  );
}
