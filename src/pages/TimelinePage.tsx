import { useEffect, useMemo, useRef, useState } from 'react';
import type { ResolvedConfig } from '../engine/config';
import { simulate } from '../engine/simulate';
import type { CastResult, PlanItem } from '../engine/types';
import { newUid, shareUrl, type useAppState } from '../state';
import { AbilityTray } from '../components/AbilityTray';
import { Timeline, type DragPayload, type View } from '../components/Timeline';
import { Overview } from '../components/Overview';
import { UnitFrames } from '../components/UnitFrames';

type App = ReturnType<typeof useAppState>;
const SPEEDS = [1, 2, 4] as const;
const fmt = (ds: number) => `${(ds / 10).toFixed(1)}s`;

function describe(c: CastResult, name: string, cost: number): { kind: 'bad' | 'late'; text: string } | null {
  if (c.invalid) return { kind: 'bad', text: `${name} at ${fmt(c.at)}: ${c.invalid}.` };
  if (c.delayReasons.includes('energy')) {
    const pushed = c.readyAt > c.requestedAt ? ` (placed at ${fmt(c.requestedAt)}, but the casts before it push it to ${fmt(c.readyAt)})` : '';
    return { kind: 'late', text: `${name} needs ${cost} energy at ${fmt(c.readyAt)}${pushed} — you'll have ${Math.floor(c.energyAtReady)}. Moved to ${fmt(c.at)}, the first moment you can cast it.` };
  }
  if (c.delayReasons.includes('cooldown')) return { kind: 'late', text: `${name} is on cooldown at ${fmt(c.requestedAt)}. Moved to ${fmt(c.at)}.` };
  return null;
}

export function TimelinePage({ app, resolved }: { app: App; resolved: ResolvedConfig }) {
  const { state, setPlan, setState } = app;
  const plan = state.opener.plan;
  const sim = useMemo(() => simulate(plan, resolved), [plan, resolved]);

  const [drag, setDrag] = useState<DragPayload | null>(null);
  const [view, setView] = useState<View>({ start: 0, end: 120 });
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [snap, setSnap] = useState(5);
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'bad' | 'late' | 'ok'; text: string } | null>(null);

  // keep the view inside the timeline
  useEffect(() => {
    if (view.end > sim.length) setView((v) => ({ start: Math.max(0, sim.length - (v.end - v.start)), end: sim.length }));
  }, [sim.length, view.end]);

  // playback
  const raf = useRef(0);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 100; // ms → ds
      last = now;
      setPlayhead((p) => {
        const n = p + dt * speed;
        if (n >= sim.length) {
          setPlaying(false);
          return sim.length;
        }
        return n;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, speed, sim.length]);

  // follow the playhead while playing
  useEffect(() => {
    if (playing && (playhead > view.end || playhead < view.start)) {
      const s = view.end - view.start;
      const start = Math.min(playhead, sim.length - s);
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
      const next = [...plan, { uid, abilityId: p.abilityId, requestedAt }];
      setPlan(() => next);
      report(next, uid);
      setSelected(uid);
    } else {
      const next = plan.map((x) => (x.uid === p.uid ? { ...x, requestedAt } : x));
      setPlan(() => next);
      report(next, p.uid);
    }
  };

  const onAppend = (abilityId: string) => {
    const last = sim.casts.filter((c) => !c.invalid).reduce((m, c) => Math.max(m, c.at + (resolved.abilities[c.abilityId]?.onGcd ? resolved.gcdDs : 0)), 0);
    onDrop({ kind: 'new', abilityId }, plan.length ? last : 0);
  };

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

  const problems = sim.casts
    .map((c) => {
      const ab = resolved.abilities[c.abilityId];
      return ab ? describe(c, ab.name, ab.cost) : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);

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

  return (
    <main className="timeline-page">
      <AbilityTray resolved={resolved} setDrag={setDrag} onAppend={onAppend} />
      <div className="content">
        <div className="opener-bar">
          <label className="sr-only" htmlFor="opener-name">Opener name</label>
          <input
            id="opener-name"
            className="opener-name"
            value={state.opener.name}
            onChange={(e) => setState((s) => ({ ...s, opener: { ...s.opener, name: e.target.value } }))}
          />
          <div className="spacer" />
          {state.saved.length > 0 && (
            <>
              <label className="sr-only" htmlFor="load">Load a saved opener</label>
              <select
                id="load"
                className="input"
                value=""
                onChange={(e) => {
                  const o = state.saved.find((s) => s.name === e.target.value);
                  if (o) setState((s) => ({ ...s, opener: structuredClone(o) }));
                }}
              >
                <option value="">Load saved…</option>
                {state.saved.map((s) => (
                  <option key={s.name}>{s.name}</option>
                ))}
              </select>
            </>
          )}
          <button
            type="button"
            className="btn"
            onClick={() => setState((s) => ({ ...s, saved: [...s.saved.filter((o) => o.name !== s.opener.name), structuredClone(s.opener)] }))}
          >
            Save opener
          </button>
          <button
            type="button"
            className="btn"
            onClick={async () => {
              await navigator.clipboard?.writeText(shareUrl(state));
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? 'Link copied' : 'Share link'}
          </button>
          <button type="button" className="btn ghost-btn" onClick={() => { setPlan(() => []); setNotice(null); }}>
            Clear
          </button>
        </div>

        <UnitFrames sim={sim} playhead={playhead} race={state.config.race} />

        <section className="panel timeline-panel">
          <div className="controls">
            <button type="button" className="btn-icon primary" onClick={() => { if (playhead >= sim.length) setPlayhead(0); setPlaying((p) => !p); }} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? (
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h3v12H4zM9 2h3v12H9z" fill="currentColor" /></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor" /></svg>
              )}
            </button>
            <button type="button" className="btn-icon" onClick={() => { setPlayhead(0); setPlaying(false); }} aria-label="Restart">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.5M3 2v3h3" /></svg>
            </button>
            <span className="muted">Speed</span>
            <div className="seg" role="group" aria-label="Playback speed">
              {SPEEDS.map((s) => (
                <button key={s} type="button" className={speed === s ? 'on' : ''} onClick={() => setSpeed(s)} aria-pressed={speed === s}>
                  {s}×
                </button>
              ))}
            </div>
            <label className="muted" htmlFor="snap">Snap</label>
            <select id="snap" className="input small" value={snap} onChange={(e) => setSnap(Number(e.target.value))}>
              <option value={1}>0.1 s</option>
              <option value={5}>0.5 s</option>
              <option value={10}>1 s</option>
            </select>
            <span className="clock">
              {fmt(playhead)} / {fmt(sim.length)}
            </span>
          </div>

          <Timeline
            sim={sim}
            resolved={resolved}
            plan={plan}
            view={view}
            playhead={playhead}
            snap={snap}
            drag={drag}
            setDrag={setDrag}
            selected={selected}
            onSelect={setSelected}
            onDrop={onDrop}
            onRemove={remove}
            onSeek={(t) => { setPlayhead(t); setPlaying(false); }}
          />

          {notice && (
            <div className={`notice ${notice.kind}`} role="status">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M8 1.5l7 13H1z M8 6v4 M8 12v.5" /></svg>
              <span>{notice.text}</span>
              <button type="button" className="link-btn" onClick={() => setNotice(null)}>Dismiss</button>
            </div>
          )}

          <Overview sim={sim} view={view} setView={setView} playhead={playhead} />
        </section>

        <div className="below">
          <section className="panel inspector">
            {sel && selAb ? (
              <>
                <h2>{selAb.name}</h2>
                <dl>
                  <dt>Placed at</dt><dd>{fmt(sel.requestedAt)}</dd>
                  <dt>Casts at</dt><dd>{fmt(sel.at)}{!sel.invalid && sel.delay > 0 && ` (waited ${fmt(sel.delay)}: ${sel.delayReasons.join(', ')})`}</dd>
                  <dt>Energy</dt><dd>{Math.round(sel.energyBefore)} → {Math.round(sel.energyAfter)}</dd>
                  <dt>Combo points</dt><dd>{sel.cpBefore} → {sel.cpAfter}{sel.cpSpent > 0 && ` (spent ${sel.cpSpent})`}</dd>
                </dl>
                {sel.invalid && <p className="bad-text">{sel.invalid}</p>}
                <div className="row">
                  <button type="button" className="btn" onClick={() => nudge(sel.uid, -1)}>−0.1 s</button>
                  <button type="button" className="btn" onClick={() => nudge(sel.uid, 1)}>+0.1 s</button>
                  <button type="button" className="btn danger" onClick={() => remove(sel.uid)}>Remove</button>
                </div>
              </>
            ) : (
              <p className="muted">Select a cast to inspect it. Drag casts to move them; double-click or press Delete to remove.</p>
            )}
          </section>
          <section className="panel summary">
            <h2>Summary</h2>
            <dl>
              <dt>Last cast</dt><dd>{fmt(lastCast)}</dd>
              <dt>Stun / incap coverage</dt><dd>{stunCoverage.toFixed(1)} s</dd>
              <dt>Ends with</dt><dd>{sim.comboPoints[lastCast] ?? 0} CP, {Math.round(sim.energy[lastCast] ?? 0)} energy</dd>
            </dl>
            <h3>Problems</h3>
            {problems.length === 0 ? (
              <p className="ok-text">No problems — every ability casts when placed.</p>
            ) : (
              <ul className="problems">
                {problems.map((p, i) => (
                  <li key={i} className={p.kind}>{p.text}</li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
