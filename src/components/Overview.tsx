import { useRef } from 'react';
import type { SimResult } from '../engine/types';
import type { View } from './Timeline';

const MIN_SPAN = 30; // 3 s

/** Mini-map of the whole opener. Drag the window to pan, drag its edges to zoom. */
export function Overview({ sim, view, setView, playhead, oneSecond }: { sim: SimResult; view: View; setView: (v: View) => void; playhead: number; oneSecond?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const total = sim.length;
  const pct = (t: number) => `${(t / total) * 100}%`;

  const startDrag = (mode: 'move' | 'left' | 'right') => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const r = ref.current!.getBoundingClientRect();
    const x0 = e.clientX;
    const v0 = view;
    const move = (ev: PointerEvent) => {
      const dt = ((ev.clientX - x0) / r.width) * total;
      let { start, end } = v0;
      if (mode === 'move') {
        const s = Math.min(Math.max(0, v0.start + dt), total - (v0.end - v0.start));
        start = s;
        end = s + (v0.end - v0.start);
      } else if (mode === 'left') start = Math.min(Math.max(0, v0.start + dt), v0.end - MIN_SPAN);
      else end = Math.max(Math.min(total, v0.end + dt), v0.start + MIN_SPAN);
      setView({ start, end });
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  };

  const zoom = (factor: number) => {
    const mid = (view.start + view.end) / 2;
    const half = Math.max(MIN_SPAN / 2, Math.min(total / 2, ((view.end - view.start) * factor) / 2));
    let start = mid - half;
    let end = mid + half;
    if (start < 0) [start, end] = [0, end - start];
    if (end > total) [start, end] = [Math.max(0, start - (end - total)), total];
    setView({ start, end });
  };

  return (
    <div className="overview-row">
      <span className="lbl">Overview</span>
      <div
        className="overview"
        ref={ref}
        onPointerDown={(e) => {
          // click outside the window → centre it there
          const r = ref.current!.getBoundingClientRect();
          const t = ((e.clientX - r.left) / r.width) * total;
          const s = view.end - view.start;
          const start = Math.min(Math.max(0, t - s / 2), total - s);
          setView({ start, end: start + s });
        }}
      >
        {sim.casts.map((c) => (
          <span key={c.uid} className={`ov-cast ${c.invalid ? 'bad' : ''}`} style={{ left: pct(c.at) }} />
        ))}
        <span className="ov-playhead" style={{ left: pct(playhead) }} />
        <div className="ov-window" style={{ left: pct(view.start), width: pct(view.end - view.start) }} onPointerDown={startDrag('move')}>
          <span className="ov-handle left" onPointerDown={startDrag('left')} aria-hidden="true" />
          <span className="ov-label">
            {(view.start / 10).toFixed(1)}–{(view.end / 10).toFixed(1)} s of {(total / 10).toFixed(0)} s
          </span>
          <span className="ov-handle right" onPointerDown={startDrag('right')} aria-hidden="true" />
        </div>
      </div>
      <div className="zoom-btns">
        <button type="button" onClick={() => zoom(0.7)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => zoom(1 / 0.7)} aria-label="Zoom out">−</button>
        {oneSecond && <button type="button" onClick={oneSecond} title="Each second as wide as an ability icon">1 s</button>}
        <button type="button" onClick={() => setView({ start: 0, end: total })}>Fit</button>
      </div>
    </div>
  );
}
