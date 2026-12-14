import { upsert } from '../state';
import type { ResolvedConfig } from '../engine/config';
import { SavedPanel } from '../components/SavedPanel';
import { ExamplesPanel } from '../components/ExamplesPanel';
import { EXAMPLE_TALENTS } from '../data/exampleOpeners';
import { AbilityTray } from '../components/AbilityTray';
import { Timeline } from '../components/Timeline';
import { Overview } from '../components/Overview';
import { UnitFrames } from '../components/UnitFrames';
import { SPEEDS, fmt, useTimeline, type App } from './useTimeline';

export function TimelinePage({ app, resolved }: { app: App; resolved: ResolvedConfig }) {
  const m = useTimeline(app, resolved);
  const {
    state, setState, plan, sim, drag, setDrag, view, setView, playhead, playing, speed, setSpeed, snap, setSnap,
    selected, setSelected, notice, setNotice, onDrop, onAppend, remove, nudge, problems, sel, selAb, stunCoverage, lastCast,
    copied, copyShare, togglePlay, restart, seek, clear,
  } = m;

  return (
    <main className="timeline-page">
      <AbilityTray resolved={resolved} setDrag={setDrag} onAppend={(id) => onAppend(id)} />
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
          <button
            type="button"
            className="btn"
            onClick={copyShare}
          >
            {copied ? 'Link copied' : 'Share link'}
          </button>
          <button type="button" className="btn ghost-btn" onClick={clear}>
            Clear
          </button>
        </div>

        <UnitFrames
          sim={sim}
          playhead={playhead}
          enemyClass={state.opener.enemyClass}
          onEnemyClass={(v) => setState((s) => ({ ...s, opener: { ...s.opener, enemyClass: v } }))}
        />

        <section className="panel timeline-panel" onContextMenu={(e) => e.preventDefault()}>
          <div className="controls">
            <button type="button" className="btn-icon primary" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? (
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h3v12H4zM9 2h3v12H9z" fill="currentColor" /></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor" /></svg>
              )}
            </button>
            <button type="button" className="btn-icon" onClick={restart} aria-label="Restart">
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
            <span className="clock" style={{ marginLeft: 0 }}>
              {fmt(playhead)} / {fmt(sim.length)}
            </span>
            <label className="sr-only" htmlFor="seek">Seek</label>
            <input id="seek" className="seek" type="range" min={0} max={sim.length} step={1} value={Math.round(playhead)} onChange={(e) => seek(Number(e.target.value))} />
            <label className="muted snap-lbl" htmlFor="snap">Snap</label>
            <select id="snap" className="input small" value={snap} onChange={(e) => setSnap(Number(e.target.value))}>
              <option value={1}>0.1 s</option>
              <option value={5}>0.5 s</option>
              <option value={10}>1 s</option>
            </select>
          </div>

          <Timeline
            sim={sim}
            resolved={resolved}
            plan={plan}
            view={view}
            playhead={playhead}
            snap={snap}
            onTrackWidth={m.setTrackWidth}
            drag={drag}
            setDrag={setDrag}
            selected={selected}
            onSelect={setSelected}
            onDrop={onDrop}
            onRemove={remove}
            onSeek={seek}
          />

          {notice && (
            <div className={`notice ${notice.kind}`} role="status">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M8 1.5l7 13H1z M8 6v4 M8 12v.5" /></svg>
              <span>{notice.text}</span>
              <button type="button" className="link-btn" onClick={() => setNotice(null)}>Dismiss</button>
            </div>
          )}

          <Overview sim={sim} view={view} setView={setView} playhead={playhead} oneSecond={m.oneSecondZoom} />
        </section>

        <div className="below">
          <section className="panel inspector">
            {sel && selAb ? (
              <>
                <h2>{selAb.name}</h2>
                <dl>
                  <dt>Placed at</dt><dd>{fmt(sel.requestedAt)}</dd>
                  <dt>Casts at</dt><dd>{fmt(sel.at)}{!sel.invalid && sel.delay > 0 && ` (waited ${fmt(sel.delay)}: ${sel.delayReasons.join(', ')})`}</dd>
                  <dt>Energy</dt><dd>{Math.round(sel.energyBefore)} → {Math.round(sel.energyAfter)}{sel.poised && ` (Poised −${resolved.poisedDiscount})`}</dd>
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
              <p className="muted">Select a cast to inspect it. Drag casts to move them; right-click, shift-click, double-click or press Delete to remove.</p>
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
          <SavedPanel
            title="Saved openers"
            items={state.saved}
            defaultName={state.opener.name}
            describe={(o) => `${o.plan.length} casts`}
            onSave={(name) => setState((s) => ({ ...s, opener: { ...s.opener, name }, saved: upsert(s.saved, structuredClone({ ...s.opener, name })) }))}
            onLoad={(o) => { setState((s) => ({ ...s, opener: structuredClone(o) })); setSelected(null); setNotice(null); }}
            onDelete={(name) => setState((s) => ({ ...s, saved: s.saved.filter((o) => o.name !== name) }))}
          />
          <ExamplesPanel
            talents={state.config.talents}
            onLoad={(o) => { setState((s) => ({ ...s, opener: { name: o.name, plan: structuredClone(o.plan), enemyClass: s.opener.enemyClass } })); setSelected(null); setNotice(null); }}
            onUseTalents={() => setState((s) => ({ ...s, config: { ...s.config, talents: { ...EXAMPLE_TALENTS } } }))}
          />
        </div>
      </div>
    </main>
  );
}
