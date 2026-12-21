interface BitStreamProps {
  bits: string;
  /** Highlighted range [start, end). Empty range (start === end) shows a caret. */
  start: number;
  end: number;
  /** Half-width of the visible window, in bits. */
  radius?: number;
}

/** Bit stream grouped by byte, windowed around the highlighted bits. */
export function BitStream({ bits, start, end, radius = 120 }: BitStreamProps) {
  if (bits.length === 0) return <div className="bitstream empty">(no bits)</div>;

  const lo = Math.max(0, Math.floor((start - radius) / 8) * 8);
  const hi = Math.min(bits.length, Math.ceil((end + radius) / 8) * 8);
  const spans: JSX.Element[] = [];
  for (let i = lo; i < hi; i++) {
    const cls = ['bit'];
    if (i % 8 === 0) cls.push('byte-start');
    if (i >= start && i < end) cls.push('on');
    if (start === end && i === start) cls.push('caret');
    spans.push(
      <span key={i} className={cls.join(' ')}>
        {bits[i]}
      </span>,
    );
  }
  return (
    <div className="bitstream" aria-label="Message bits">
      {lo > 0 && <span className="ellipsis">… </span>}
      {spans}
      {hi < bits.length && <span className="ellipsis"> …</span>}
      {start >= bits.length && start === end && <span className="bit caret end">⏐</span>}
    </div>
  );
}
