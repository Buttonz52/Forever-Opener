import { useMemo, useRef, useState, useEffect } from 'react';
import type { ResolvedConfig } from '../engine/config';
import type { AuraInstance, CastResult, PlanItem, SimResult } from '../engine/types';
import { previewDrop } from '../engine/simulate';
import { AbilityIcon, CATEGORY_COLOR } from './AbilityIcon';
import { useAbilityTip } from './Tooltip';

export type DragPayload = { kind: 'new'; abilityId: string } | { kind: 'move'; abilityId: string; uid: string };

export interface View {
  start: number; // ds
  end: number; // ds
}

/** Width of an ability icon on the GCD row; the default zoom makes one second this wide. */
export const ICON_PX = 44;

interface Props {
  /** Told the track's width whenever it changes. */
  onTrackWidth?: (px: number) => void;
  sim: SimResult;
  resolved: ResolvedConfig;
  plan: PlanItem[];
  view: View;
  playhead: number;
  snap: number; // ds
  drag: DragPayload | null;
  setDrag: (d: DragPayload | null) => void;
  selected: string | null;
  onSelect: (uid: string | null) => void;
  onDrop: (payload: DragPayload, requestedAt: number) => void;
  onRemove: (uid: string) => void;
  onSeek: (t: number) => void;
  /** Phone mode: swipe to scroll, pinch to zoom, long-press a cast to move it. No hover tooltips. */
  touch?: boolean;
  onView?: (v: View) => void;
}

const MIN_SPAN = 30;
const LONG_PRESS_MS = 350;

/** Diminishing-returns steps as shown on bars. */
export const DR_LABEL = ['', '½ DR', '¼ DR', 'immune'];

const AURA_COLOR: Record<AuraInstance['category'], [string, string]> = {
  stun: ['#4a2420', '#e0624f'],
  incapacitate: ['#3a2350', '#b79cff'],
  bleed: ['#3d2a16', '#d89a3a'],
  snare: ['#1d3346', '#7fc7ff'],
  buff: ['#1f3b2c', '#4fbf7f'],
  stealth: ['#25213a', '#8f86c9'],
  other: ['#2a2e38', '#a9a59a'],
};

/** Greedy interval packing → row index per item. */
function pack<T>(items: T[], start: (x: T) => number, end: (x: T) => number): { item: T; row: number }[] {
  const rowsEnd: number[] = [];
  return [...items]
    .sort((a, b) => start(a) - start(b))
    .map((item) => {
      let row = rowsEnd.findIndex((e) => e <= start(item));
      if (row === -1) row = rowsEnd.push(0) - 1;
      rowsEnd[row] = end(item);
      return { item, row };
    });
}

export function Timeline(props: Props) {
  const { sim, resolved, view, playhead, drag } = props;
  const trackRef = useRef<HTMLDivElement>(null);
  const [hoverT, setHoverT] = useState<number | null>(null);
  const { onTrackWidth } = props;
  useEffect(() => {
    const el = trackRef.current;
    if (!el || !onTrackWidth) return;
    const ro = new ResizeObserver(() => onTrackWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [onTrackWidth]);
  const span = view.end - view.start;
  const pct = (t: number) => `${((t - view.start) / span) * 100}%`;
  const w = (d: number) => `${(d / span) * 100}%`;

  /** Casts are just their icon: as wide as the icon, or the GCD slot if that's narrower (zoomed out). */
  const slim = (gcd: boolean) => `min(${gcd ? ICON_PX : 30}px, ${w(resolved.gcdDs)})`;

  const timeAt = (clientX: number, snap = props.snap) => {
    const r = trackRef.current!.getBoundingClientRect();
    const raw = view.start + ((clientX - r.left) / r.width) * span;
    return Math.min(sim.length, Math.max(0, Math.round(raw / snap) * snap));
  };

  // ── Touch: long-press drag of casts (HTML drag and drop doesn't work on phones) ──
  const dragging = useRef(false);
  const startPointerDrag = (p: DragPayload) => {
    dragging.current = true;
    props.setDrag(p);
    navigator.vibrate?.(10);
    const move = (ev: PointerEvent) => setHoverT(timeAt(ev.clientX));
    const finish = (ev: PointerEvent, drop: boolean) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cancel);
      dragging.current = false;
      if (drop) props.onDrop(p, timeAt(ev.clientX));
      setHoverT(null);
      props.setDrag(null);
    };
    const up = (ev: PointerEvent) => finish(ev, true);
    const cancel = (ev: PointerEvent) => finish(ev, false);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
  };

  // ── Touch: one finger scrolls sideways, two fingers pinch-zoom ──
  const fingers = useRef(new Map<number, number>());
  const gesture = useRef<{ v0: View; x0: number; d0: number; c0: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const beginGesture = () => {
    const xs = [...fingers.current.values()];
    const c0 = xs.reduce((a, b) => a + b, 0) / xs.length;
    gesture.current = { v0: view, x0: c0, d0: xs.length > 1 ? Math.abs(xs[0] - xs[1]) : 0, c0, moved: gesture.current?.moved ?? false };
  };
  const onTrackPointerDown = (e: React.PointerEvent) => {
    if (!props.touch || e.pointerType !== 'touch' || dragging.current) return;
    if (fingers.current.size === 0) suppressClick.current = false;
    fingers.current.set(e.pointerId, e.clientX);
    beginGesture();
    if (fingers.current.size > 1) return;
    gesture.current!.moved = false;
    const move = (ev: PointerEvent) => {
      if (!fingers.current.has(ev.pointerId) || dragging.current || !gesture.current || !props.onView) return;
      fingers.current.set(ev.pointerId, ev.clientX);
      const g = gesture.current;
      const r = trackRef.current!.getBoundingClientRect();
      const xs = [...fingers.current.values()];
      const c = xs.reduce((a, b) => a + b, 0) / xs.length;
      const span0 = g.v0.end - g.v0.start;
      const total = Math.max(sim.length, MIN_SPAN);
      let span = span0;
      if (xs.length > 1 && g.d0 > 0) span = Math.min(total, Math.max(MIN_SPAN, (span0 * g.d0) / Math.max(1, Math.abs(xs[0] - xs[1]))));
      if (Math.abs(c - g.x0) > 6 || span !== span0) g.moved = true;
      if (!g.moved) return;
      const anchor = g.v0.start + ((g.c0 - r.left) / r.width) * span0;
      let start = anchor - ((c - r.left) / r.width) * span;
      start = Math.min(Math.max(0, start), total - span);
      props.onView({ start, end: start + span });
    };
    const up = (ev: PointerEvent) => {
      fingers.current.delete(ev.pointerId);
      if (fingers.current.size > 0) { beginGesture(); return; }
      if (gesture.current?.moved) suppressClick.current = true;
      gesture.current = null;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  };

  const preview = useMemo(() => {
    if (!drag || hoverT === null) return undefined;
    return previewDrop(props.plan, resolved, drag.abilityId, hoverT, drag.kind === 'move' ? drag.uid : undefined);
  }, [drag, hoverT, props.plan, resolved]);

  const gcdCasts = useMemo(() => sim.casts.filter((c) => resolved.abilities[c.abilityId]?.onGcd !== false), [sim, resolved]);
  const offCasts = useMemo(
    () => pack(sim.casts.filter((c) => resolved.abilities[c.abilityId]?.onGcd === false), (c) => c.at, (c) => c.at + 8),
    [sim, resolved],
  );
  const offRows = Math.max(1, ...offCasts.map((x) => x.row + 1));
  // Stealth periods shown as a bar in the Buffs lane: from the start, and after Vanish or Shadowmeld-like casts.
  // Combat and Poised (out of combat at max energy) are shown the same way.
  const stealthBars = useMemo(() => {
    const bars: AuraInstance[] = [];
    const runs = (on: (t: number) => boolean, make: (start: number, end: number) => AuraInstance) => {
      let from: number | null = null;
      for (let t = 0; t <= sim.length; t++) {
        const now = t < sim.length && on(t);
        if (now && from === null) from = t;
        if (!now && from !== null) {
          bars.push(make(from, t));
          from = null;
        }
      }
    };
    runs((t) => !!sim.stealth[t], (start, end) => {
      const by = sim.casts.find((c) => !c.invalid && c.at === start && resolved.abilities[c.abilityId]?.entersStealth);
      return { key: `stealth${start}`, auraId: 'stealth', name: by ? `Stealth (${resolved.abilities[by.abilityId].name})` : 'Stealth', target: 'self', category: 'stealth', start, end, sourceUid: by?.uid ?? '', sourceAbility: by?.abilityId ?? '' };
    });
    runs((t) => !!sim.combat[t], (start, end) => ({ key: `combat${start}`, auraId: 'combat', name: 'In combat', target: 'self', category: 'other', start, end, sourceUid: '', sourceAbility: '' }));
    runs((t) => !!sim.poised[t], (start, end) => ({ key: `poised${start}`, auraId: 'poised', name: `Poised · next ability −${resolved.poisedDiscount} energy`, target: 'self', category: 'buff', start, end, sourceUid: '', sourceAbility: '' }));
    return bars;
  }, [sim, resolved]);
  const selfAuras = useMemo(() => pack([...stealthBars, ...sim.auras.filter((a) => a.target === 'self')], (a) => a.start, (a) => a.end), [stealthBars, sim]);
  const targetAuras = useMemo(() => pack(sim.auras.filter((a) => a.target === 'target' && a.end > a.start), (a) => a.start, (a) => a.end), [sim]);
  const selfRows = Math.max(1, ...selfAuras.map((x) => x.row + 1));
  const targetRows = Math.max(1, ...targetAuras.map((x) => x.row + 1));

  // Ruler ticks: every 1 s, labels thinned when zoomed out.
  const secs = span / 10;
  const labelEvery = props.touch ? (secs <= 7 ? 1 : secs <= 16 ? 2 : secs <= 40 ? 5 : 10) : secs <= 16 ? 1 : secs <= 40 ? 5 : 10;
  const ticks: number[] = [];
  for (let s = Math.ceil(view.start / 10); s <= Math.floor(view.end / 10); s++) ticks.push(s);

  // Energy polyline: include the pre-cast value so each cast is a vertical drop.
  const energyPts = useMemo(() => {
    const before = new Map<number, number>();
    for (const c of sim.casts) if (!c.invalid && !before.has(c.at)) before.set(c.at, c.energyBefore);
    const pts: string[] = [];
    const a = Math.max(0, Math.floor(view.start));
    const b = Math.min(sim.energy.length - 1, Math.ceil(view.end));
    for (let t = a; t <= b; t++) {
      if (before.has(t)) pts.push(`${t},${sim.maxEnergy - before.get(t)!}`);
      pts.push(`${t},${sim.maxEnergy - sim.energy[t]}`);
    }
    return { line: pts.join(' '), fill: `${a},${sim.maxEnergy} ${pts.join(' ')} ${b},${sim.maxEnergy}` };
  }, [sim, view]);

  // Energy shown as its own row, or drawn behind the GCD abilities. Remembered per browser.
  const [energyBehind, setEnergyBehind] = useState(() => localStorage.getItem('of-energy-behind') !== '0');
  const toggleEnergy = () =>
    setEnergyBehind((v) => {
      localStorage.setItem('of-energy-behind', v ? '0' : '1');
      return !v;
    });
  const energyLevels = useMemo(() => {
    const lv: number[] = [];
    const step = energyBehind ? 25 : 50; // the separate row is shorter
    for (let v = 0; v < sim.maxEnergy - step / 3; v += step) lv.push(v);
    return [...lv, sim.maxEnergy];
  }, [sim.maxEnergy, energyBehind]);
  const gcdHeight = energyBehind ? 110 : 64;
  const energyGraph = (
    <svg className="energy-graph" viewBox={`${view.start} 0 ${span} ${sim.maxEnergy}`} preserveAspectRatio="none" aria-hidden="true">
      {energyLevels.slice(1, -1).map((v) => (
        <line key={v} x1={view.start} x2={view.end} y1={sim.maxEnergy - v} y2={sim.maxEnergy - v} className="egrid" vectorEffect="non-scaling-stroke" />
      ))}
      <polygon points={energyPts.fill} className="efill" />
      <polyline points={energyPts.line} fill="none" stroke="#fff569" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
  const energyAxis = (
    <span className="eaxis">
      {energyLevels.map((v) => (
        <i key={v} style={{ top: `${(1 - v / sim.maxEnergy) * 100}%` }}>{v}</i>
      ))}
    </span>
  );

  const handleDragOver = (e: React.DragEvent) => {
    if (!drag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = drag.kind === 'move' ? 'move' : 'copy';
    const t = timeAt(e.clientX);
    if (t !== hoverT) setHoverT(t);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (drag) props.onDrop(drag, timeAt(e.clientX));
    setHoverT(null);
    props.setDrag(null);
  };

  // While dragging, shade the stretches where that ability is still on cooldown.
  const cdZones = useMemo(() => {
    if (!drag) return [];
    const ab = resolved.abilities[drag.abilityId];
    if (!ab || ab.cooldown <= 0) return [];
    const resets = sim.casts.filter((c) => !c.invalid && resolved.abilities[c.abilityId]?.resetsCooldowns).map((c) => c.at);
    return sim.casts
      .filter((c) => c.abilityId === ab.id && !c.invalid && !(drag.kind === 'move' && c.uid === drag.uid))
      .map((c) => {
        const end = c.at + Math.round(ab.cooldown * 10);
        const reset = resets.find((r) => r > c.at && r < end);
        return { start: c.at, end: reset ?? end };
      });
  }, [drag, sim, resolved]);
  const cdShade = cdZones.map((z, i) => (
    <div key={`cd${i}`} className="cd-zone" style={{ left: pct(z.start), width: w(z.end - z.start) }}>
      <span>on cooldown until {(z.end / 10).toFixed(1)}s</span>
    </div>
  ));

  const previewOnGcd = drag ? resolved.abilities[drag.abilityId]?.onGcd !== false : true;
  const ghost = preview && drag && (
    <>
      {hoverT !== null && preview.at !== hoverT && (
        <div className="req-marker ghost" style={{ left: pct(hoverT), width: w(preview.at - hoverT) }} />
      )}
      <div className={`cast ghost ${previewOnGcd ? '' : 'off'} ${preview.invalid ? 'bad' : preview.delay > 0 ? 'late' : ''}`} style={{ left: pct(preview.at), width: slim(previewOnGcd) }}>
        <AbilityIcon ability={resolved.abilities[drag.abilityId]} size={40} fluid />
      </div>
    </>
  );

  return (
    <div className="timeline">
      <div className="lane-labels" aria-hidden="true">
        <span className="lbl ruler-lbl" />
        <span className="lbl" style={{ height: offRows * 34 + 6 }}>Off-GCD</span>
        <span className="lbl rogue" style={{ height: gcdHeight }}>
          {energyBehind ? <span className="gcd-name">Rogue · GCD<br /><small className="elbl">+ energy</small></span> : 'Rogue · GCD'}
          {energyBehind && energyAxis}
        </span>
        <span className="lbl cp-lbl">Combo pts</span>
        {!energyBehind && <span className="lbl" style={{ height: 70 }}><span className="gcd-name">Energy</span>{energyAxis}</span>}
        <span className="lbl buff" style={{ height: selfRows * 24 + 6 }}>Buffs</span>
        <span className="lbl target" style={{ height: targetRows * 24 + 6 }}>Target</span>
      </div>
      <div
        className={`track ${drag ? 'dropping' : ''}`}
        ref={trackRef}
        onPointerDown={onTrackPointerDown}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            suppressClick.current = false;
            e.stopPropagation();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setHoverT(null);
        }}
        onDrop={handleDrop}
        onClick={(e) => {
          if (e.target === e.currentTarget) props.onSelect(null);
        }}
      >
        <div
          className="ruler"
          title="Click or drag to move the playhead"
          onPointerDown={(e) => {
            e.stopPropagation(); // not a scroll gesture
            e.currentTarget.setPointerCapture(e.pointerId);
            props.onSeek(timeAt(e.clientX, 1));
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) props.onSeek(timeAt(e.clientX, 1));
          }}
        >
          <span className="ruler-knob" style={{ left: pct(playhead) }} aria-hidden="true" />
          {ticks.map((s) => (
            <span key={s} className={`tick ${s % labelEvery === 0 ? 'major' : ''}`} style={{ left: pct(s * 10) }}>
              {s % labelEvery === 0 && <em>{s}s</em>}
            </span>
          ))}
        </div>

        <div className="lane" style={{ height: offRows * 34 + 6 }}>
          {!previewOnGcd && cdShade}
          {offCasts.map(({ item: c, row }) => (
            <CastBlock key={c.uid} c={c} {...props} startPointerDrag={startPointerDrag} off style={{ left: pct(c.at), width: slim(false), top: 3 + row * 34 }} />
          ))}
          {!previewOnGcd && ghost}
        </div>

        <div className={`lane gcd-lane ${energyBehind ? 'with-energy' : ''}`} style={{ height: gcdHeight, backgroundSize: `${(10 / span) * 100}% 100%`, backgroundPositionX: pct(0) }}>
          {energyBehind && energyGraph}
          {energyBehind && (
            <button type="button" className="lane-note energy-toggle" onClick={toggleEnergy} onPointerDown={(e) => e.stopPropagation()}>
              Energy as own row
            </button>
          )}
          {previewOnGcd && cdShade}
          {gcdCasts.map((c) =>
            c.delay > 0 && !c.invalid ? <div key={`r${c.uid}`} className="req-marker" style={{ left: pct(c.requestedAt), width: w(c.at - c.requestedAt) }} /> : null,
          )}
          {gcdCasts.map((c) => (
            <CastBlock key={c.uid} c={c} {...props} startPointerDrag={startPointerDrag} style={{ left: pct(c.at), width: slim(true) }} />
          ))}
          {previewOnGcd && ghost}
        </div>

        <div className="lane cp-lane">
          {sim.casts
            .filter((c) => !c.invalid && (c.cpAfter > 0 || c.cpSpent > 0))
            .map((c) => (
              <span key={c.uid} className="cp" style={{ left: pct(c.at), width: w(resolved.gcdDs) }} title={`${c.cpAfter} combo points`}>
                {c.cpSpent > 0 ? <s>{'●'.repeat(c.cpSpent)}</s> : null}
                {'●'.repeat(c.cpAfter)}
              </span>
            ))}
        </div>

        {!energyBehind && (
          <div className="lane energy-lane" style={{ height: 70 }}>
            {energyGraph}
            <button type="button" className="lane-note energy-toggle" onClick={toggleEnergy} onPointerDown={(e) => e.stopPropagation()}>
              Energy behind abilities
            </button>
          </div>
        )}

        <AuraLane packed={selfAuras} rows={selfRows} pct={pct} w={w} playhead={playhead} />
        <AuraLane packed={targetAuras} rows={targetRows} pct={pct} w={w} playhead={playhead} />

        <div className="playhead" style={{ left: pct(playhead) }} />
      </div>
    </div>
  );
}

function CastBlock({ c, style, off, resolved, selected, onSelect, setDrag, onRemove, touch, startPointerDrag }: Props & { c: CastResult; style: React.CSSProperties; off?: boolean; startPointerDrag: (p: DragPayload) => void }) {
  const ab = resolved.abilities[c.abilityId];
  const tip = useAbilityTip(c.abilityId, c);
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  if (!ab) return null;
  const cancelPress = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  const touchProps = touch
    ? {
        onPointerDown: (e: React.PointerEvent) => {
          if (e.pointerType !== 'touch') return;
          const timer = window.setTimeout(() => {
            press.current = null;
            onSelect(c.uid);
            startPointerDrag({ kind: 'move', abilityId: ab.id, uid: c.uid });
          }, LONG_PRESS_MS);
          press.current = { timer, x: e.clientX, y: e.clientY };
        },
        onPointerMove: (e: React.PointerEvent) => {
          if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 8) cancelPress();
        },
        onPointerUp: cancelPress,
        onPointerCancel: cancelPress,
        onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      }
    : {
        onMouseEnter: tip.onMouseEnter,
        onMouseLeave: tip.onMouseLeave,
        onFocus: tip.onFocus,
        onBlur: tip.onBlur,
      };
  const cls = ['cast', off ? 'off' : '', c.invalid ? 'bad' : c.delay > 0 && c.delayReasons.some((r) => r !== 'gcd' && r !== 'order') ? 'late' : '', selected === c.uid ? 'selected' : ''].join(' ');
  return (
    <button
      type="button"
      className={cls}
      style={{ ...style, ['--cat' as string]: CATEGORY_COLOR[ab.category] }}
      draggable={!touch}
      onDragStart={(e) => {
        tip.onDragStart();
        e.dataTransfer.setData('text/plain', ab.name);
        e.dataTransfer.effectAllowed = 'move';
        setDrag({ kind: 'move', abilityId: ab.id, uid: c.uid });
      }}
      onDragEnd={() => setDrag(null)}
      onClick={(e) => {
        e.stopPropagation();
        if (e.shiftKey) onRemove(c.uid);
        else onSelect(c.uid);
      }}
      onDoubleClick={() => onRemove(c.uid)}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!touch) onRemove(c.uid);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Delete' || e.key === 'Backspace') onRemove(c.uid);
      }}
      {...touchProps}
      aria-label={`${ab.name} at ${(c.at / 10).toFixed(1)} seconds${c.invalid ? ` — ${c.invalid}` : ''}`}
    >
      <AbilityIcon ability={ab} size={40} fluid />
    </button>
  );
}

function AuraLane({ packed, rows, pct, w, playhead }: { packed: { item: AuraInstance; row: number }[]; rows: number; pct: (t: number) => string; w: (d: number) => string; playhead: number }) {
  return (
    <div className="lane aura-lane" style={{ height: rows * 24 + 6 }}>
      {packed.map(({ item: a, row }) => {
        const [bg, border] = AURA_COLOR[a.category];
        const active = playhead >= a.start && playhead < a.end;
        return (
          <div key={a.key} className={`aura ${active ? 'active' : ''}`} style={{ left: pct(a.start), width: w(a.end - a.start), top: 3 + row * 24, background: bg, borderColor: border }} title={`${a.name}: ${(a.start / 10).toFixed(1)}s → ${(a.end / 10).toFixed(1)}s${a.brokenBy ? ` (broken by ${a.brokenBy})` : ''}${a.ticks?.length ? ` · ticks at ${a.ticks.map((k) => (k / 10).toFixed(0) + 's').join(', ')}` : ''}`}>
            {a.ticks?.map((k) => <i key={k} className="tick" style={{ left: `${((k - a.start) / Math.max(1, a.end - a.start)) * 100}%` }} />)}
            {a.name} · {((a.end - a.start) / 10).toFixed(1)}s{a.dr ? ` · ${DR_LABEL[a.dr]}` : ''}{a.brokenBy && ` · broken by ${a.brokenBy}`}
          </div>
        );
      })}
    </div>
  );
}
