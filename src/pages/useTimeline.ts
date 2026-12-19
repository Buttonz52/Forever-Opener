import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ResolvedConfig } from '../engine/config';
import { simulate } from '../engine/simulate';
import { sapWarnings } from '../engine/warnings';
import { insertCast } from '../engine/edit';
import type { CastResult, PlanItem } from '../engine/types';
import { newUid, shareUrl, type useAppState } from '../state';
import { ICON_PX, type DragPayload, type View } from '../components/Timeline';

export type App = ReturnType<typeof useAppState>;
export const SPEEDS = [1, 2, 4] as const;
export const fmt = (ds: number) => `${(ds / 10).toFixed(1)}s`;

export function describe(c: CastResult, name: string, cost: number): { kind: 'bad' | 'late'; text: string } | null {
  if (c.invalid) return { kind: 'bad', text: `${name} at ${fmt(c.at)}: ${c.invalid}.` };
  if (c.delayReasons.includes('energy')) {
    const pushed = c.readyAt > c.requestedAt ? ` (placed at ${fmt(c.requestedAt)}, but the casts before it push it to ${fmt(c.readyAt)})` : '';
    const paid = c.energyBefore - c.energyAfter || cost;
    return { kind: 'late', text: `${name} needs ${paid} energy at ${fmt(c.readyAt)}${pushed} — you'll have ${Math.floor(c.energyAtReady)}. Moved to ${fmt(c.at)}, the first moment you can cast it.` };
  }
  if (c.delayReasons.includes('cooldown')) return { kind: 'late', text: `${name} is on cooldown at ${fmt(c.requestedAt)}. Moved to ${fmt(c.at)}.` };
  return null;
}

/** Everything the timeline needs, shared by the desktop and mobile layouts. */
export function useTimeline(app: App, resolved: ResolvedConfig) {
  const { state, setPlan, setState } = app;
  const plan = state.opener.plan;
  /** Seconds that fit on screen when each second is one icon wide (set once the track is measured). */
  const [oneSecondSpan, setOneSecondSpan] = useState(120);
  const sim = useMemo(() => simulate(plan, resolved, { minLength: oneSecondSpan }), [plan, resolved, oneSecondSpan]);

  const [drag, setDrag] = useState<DragPayload | null>(null);
  const [view, setView] = useState<View>({ start: 0, end: 120 });
  /** The track's width in px: the default zoom makes one second as wide as an ability icon. */
  const scaled = useRef(false);
  const setTrackWidth = useCallback((px: number) => {
    const span = Math.max(30, Math.round((px / ICON_PX) * 10));
    setOneSecondSpan(span);
    if (!scaled.current && px > 0) {
      scaled.current = true;
      setView({ start: 0, end: span });
    }
  }, []);
  const oneSecondZoom = () => setView((v) => ({ start: v.start, end: v.start + oneSecondSpan }));
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [snap, setSnap] = useState(10);
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'bad' | 'late' | 'ok'; text: string } | null>(null);

  // keep the view inside the timeline
  useEffect(() => {
    if (view.end > sim.length) setView((v) => ({ start: Math.max(0, sim.length - (v.end - v.start)), end: sim.length }));
  }, [sim.length, view.end]);

  // playback
  const raf = useRef(0);
  const playheadRef = useRef(playhead);
  playheadRef.current = playhead;
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let pos = playheadRef.current;
    const tick = (now: number) => {
      pos += ((now - last) / 100) * speed; // ms → ds
      last = now;
      if (pos >= sim.length) {
        setPlayhead(sim.length);
        setPlaying(false);
        return;
      }
      setPlayhead(pos);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, speed, sim.length]);

  // follow the playhead while playing
  useEffect(() => {
    if (playing && (playhead > view.end || playhead < view.start)) {
      const s = view.end - view.start;
      const start = Math.max(0, Math.min(playhead, sim.length - s));
      setView({ start, end: start + s });
    }
  }, [playhead, playing, view, sim.length]);

  const report = (next: PlanItem[], uid: string) => {
    const r = simulate(next, resolved);
    const c = r.casts.find((x) => x.uid === uid);
    const ab = c && resolved.abilities[c.abilityId];
    setNotice(c && ab ? describe(c, ab.name, ab.cost) : null);
  };

  const onDrop = (p: DragPayload, requestedAt: number) => {
    if (p.kind === 'new') {
      const uid = newUid();
      const next = insertCast(plan, sim, resolved, { uid, abilityId: p.abilityId, requestedAt });
      setPlan(() => next);
      report(next, uid);
      setSelected(uid);
    } else {
      const moving = plan.find((x) => x.uid === p.uid);
      if (!moving) return;
      // keep its place in the plan order unless it lands on another cast
      const swapped = insertCast(plan, sim, resolved, { ...moving, requestedAt });
      const next = swapped.some((x) => x.uid !== p.uid && plan.find((y) => y.uid === x.uid)!.requestedAt !== x.requestedAt)
        ? swapped
        : plan.map((x) => (x.uid === p.uid ? { ...x, requestedAt } : x));
      setPlan(() => next);
      report(next, p.uid);
    }
  };

  /** When the next ability would go if added "after the last cast". */
  const appendAt = plan.length
    ? sim.casts.filter((c) => !c.invalid).reduce((m, c) => Math.max(m, c.at + (resolved.abilities[c.abilityId]?.onGcd ? resolved.gcdDs : 0)), 0)
    : 0;
  const onAppend = (abilityId: string, at: number = appendAt) => onDrop({ kind: 'new', abilityId }, at);

  const remove = (uid: string) => {
    setPlan((p) => p.filter((x) => x.uid !== uid));
    if (selected === uid) setSelected(null);
    setNotice(null);
  };

  const nudge = (uid: string, d: number) => {
    const c = sim.casts.find((x) => x.uid === uid);
    if (!c) return;
    const next = plan.map((x) => (x.uid === uid ? { ...x, requestedAt: Math.max(0, c.at + d) } : x));
    setPlan(() => next);
    report(next, uid);
  };

  const problems = useMemo(() => sim.casts
    .map((c) => {
      const ab = resolved.abilities[c.abilityId];
      return ab ? describe(c, ab.name, ab.cost) : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .concat(
      sapWarnings(sim, resolved),
      sim.auras
        .filter((a) => a.brokenBy)
        .map((a) => ({ kind: 'late' as const, text: `${a.name} from ${fmt(a.start)} is broken by ${a.brokenBy} at ${fmt(a.end)}.` })),
      sim.auras
        .filter((a) => a.dr)
        .map((a) =>
          a.dr === 3
            ? { kind: 'bad' as const, text: `${a.name} at ${fmt(a.start)}: the target is immune (diminishing returns). Wait 20 s after the last one ends.` }
            : { kind: 'late' as const, text: `${a.name} at ${fmt(a.start)} is diminished to ${a.dr === 1 ? 'half' : 'a quarter'} duration (${((a.end - a.start) / 10).toFixed(1)}s) — within 20 s of the last one ending.` },
        ),
    )
    .sort((x, y) => (x.kind === y.kind ? 0 : x.kind === 'bad' ? -1 : 1)), [sim, resolved]);

  const sel = sim.casts.find((c) => c.uid === selected);
  const selAb = sel && resolved.abilities[sel.abilityId];

  const stunCoverage = useMemo(() => {
    const stuns = sim.auras.filter((a) => a.target === 'target' && (a.category === 'stun' || a.category === 'incapacitate'));
    const covered = new Set<number>();
    for (const a of stuns) for (let t = a.start; t < a.end; t++) covered.add(t);
    return covered.size / 10;
  }, [sim]);
  const lastCast = sim.casts.filter((c) => !c.invalid).reduce((m, c) => Math.max(m, c.at), 0);



  const [copied, setCopied] = useState(false);
  const copyShare = async () => {
    await navigator.clipboard?.writeText(shareUrl(state));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const togglePlay = () => {
    if (playhead >= sim.length) setPlayhead(0);
    setPlaying((p) => !p);
  };
  const restart = () => {
    setPlayhead(0);
    setPlaying(false);
  };
  const seek = (t: number) => {
    setPlayhead(t);
    setPlaying(false);
    // keep the playhead on screen
    setView((v) => {
      if (t >= v.start && t <= v.end) return v;
      const s = v.end - v.start;
      const start = Math.min(Math.max(0, t - s / 2), Math.max(0, sim.length - s));
      return { start, end: start + s };
    });
  };
  const clear = () => {
    setPlan(() => []);
    setNotice(null);
  };

  return {
    state, setState, plan, sim, drag, setDrag, view, setView, playhead, playing, speed, setSpeed, snap, setSnap,
    selected, setSelected, appendAt, notice, setNotice, onDrop, onAppend, remove, nudge, problems, sel, selAb, stunCoverage, lastCast,
    copied, copyShare, togglePlay, restart, seek, clear, setTrackWidth, oneSecondZoom,
  };
}

export type TimelineModel = ReturnType<typeof useTimeline>;
