import { AuraIcons, EnemyClassSelect, combatStatus } from './components/UnitFrames';
import { classIcon } from './data/classes';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ResolvedConfig } from './engine/config';
import type { Ability } from './engine/types';
import { RACE_BY_ID } from './data/races';
import { shareUrl, upsert } from './state';
import { Timeline } from './components/Timeline';
import { AbilityIcon } from './components/AbilityIcon';
import { GROUPS } from './components/AbilityTray';
import { SavedPanel } from './components/SavedPanel';
import { useTooltip } from './components/Tooltip';
import { TalentsPage } from './pages/TalentsPage';
import { AdvancedPage } from './pages/AdvancedPage';
import { SPEEDS, fmt, useTimeline, type App, type TimelineModel } from './pages/useTimeline';
import { SupportLink } from './components/SupportLink';
import type { ViewMode } from './useIsMobile';

type Tab = 'timeline' | 'talents' | 'advanced' | 'saved';
const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'timeline', label: 'Timeline', icon: <path d="M3 12h18M3 6h18M3 18h12" /> },
  { id: 'talents', label: 'Talents', icon: <><circle cx="6" cy="6" r="2" /><circle cx="18" cy="6" r="2" /><circle cx="12" cy="18" r="2" /><path d="M6 8v4h12V8M12 12v4" /></> },
  { id: 'advanced', label: 'Advanced', icon: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></> },
  { id: 'saved', label: 'Saved', icon: <path d="M5 3h14v18l-7-5-7 5z" /> },
];
const tabFromHash = (): Tab => (TABS.find((t) => location.hash.startsWith(`#/${t.id}`))?.id ?? 'timeline');

const Icon = ({ children, size = 20 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

/** The phone layout: header, one page at a time, tabs along the bottom. */
export function MobileApp({ app, resolved, setViewMode }: { app: App; resolved: ResolvedConfig; setViewMode: (m: ViewMode) => void }) {
  const [tab, setTab] = useState<Tab>(tabFromHash);
  useEffect(() => {
    const on = () => setTab(tabFromHash());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  const [toast, setToast] = useState<string | null>(null);
  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1600);
  };
  const { state, setState } = app;
  const saveOpener = () => {
    setState((s) => ({ ...s, saved: upsert(s.saved, structuredClone(s.opener)) }));
    flash(`Saved “${state.opener.name}”`);
  };
  const share = async () => {
    await navigator.clipboard?.writeText(shareUrl(state));
    flash('Share link copied');
  };

  return (
    <div className="m-app">
      <header className="m-header">
        <h1 className="m-brand">Forever Opener</h1>
        <SupportLink compact short />
        <button type="button" className="m-icon-btn" aria-label="Undo" onClick={app.undo} disabled={!app.canUndo}>
          <Icon size={18}><path d="M9 5L4 10l5 5" /><path d="M4 10h10a6 6 0 0 1 0 12h-3" /></Icon>
        </button>
        <button type="button" className="m-icon-btn" aria-label="Redo" onClick={app.redo} disabled={!app.canRedo}>
          <Icon size={18}><path d="M15 5l5 5-5 5" /><path d="M20 10H10a6 6 0 0 0 0 12h3" /></Icon>
        </button>
        <button type="button" className="m-icon-btn" aria-label="Save opener" onClick={saveOpener}>
          <Icon size={18}><path d="M5 3h11l3 3v15H5z" /><path d="M8 3v6h8" /></Icon>
        </button>
        <button type="button" className="m-icon-btn" aria-label="Copy share link" onClick={share}>
          <Icon size={18}><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></Icon>
        </button>
      </header>

      {tab === 'timeline' && <MobileTimeline app={app} resolved={resolved} />}
      {tab === 'talents' && <div className="m-scroll"><TalentsPage app={app} /></div>}
      {tab === 'advanced' && <div className="m-scroll"><AdvancedPage app={app} resolved={resolved} /></div>}
      {tab === 'saved' && (
        <div className="m-scroll">
          <section className="panel">
            <label className="m-label" htmlFor="m-opener-name">Opener name</label>
            <input
              id="m-opener-name"
              className="input"
              style={{ width: '100%' }}
              value={state.opener.name}
              onChange={(e) => setState((s) => ({ ...s, opener: { ...s.opener, name: e.target.value } }))}
            />
            <div className="row" style={{ marginTop: 10 }}>
              <button type="button" className="btn" onClick={share}>Copy share link</button>
              <button type="button" className="btn ghost-btn" onClick={() => { app.setPlan(() => []); flash('Timeline cleared'); }}>Clear timeline</button>
            </div>
          </section>
          <SavedPanel
            title="Saved openers"
            items={state.saved}
            defaultName={state.opener.name}
            describe={(o) => `${o.plan.length} casts`}
            onSave={(name) => setState((s) => ({ ...s, opener: { ...s.opener, name }, saved: upsert(s.saved, structuredClone({ ...s.opener, name })) }))}
            onLoad={(o) => { setState((s) => ({ ...s, opener: structuredClone(o) })); flash(`Loaded “${o.name}”`); }}
            onDelete={(name) => setState((s) => ({ ...s, saved: s.saved.filter((o) => o.name !== name) }))}
          />
          <div className="m-support"><SupportLink /></div>
          <p className="muted small">Talent builds and settings are saved on the Talents and Advanced tabs. Saves live in this browser; use a share link to move an opener to another device.</p>
          <p className="muted small">© 2026 Forever Opener. All rights reserved. World of Warcraft is a trademark of Blizzard Entertainment; this fan-made tool is not affiliated with Blizzard or Wowhead.</p>
          <button type="button" className="btn ghost-btn" onClick={() => setViewMode('desktop')}>Switch to desktop view</button>
        </div>
      )}

      {toast && <div className="m-toast" role="status">{toast}</div>}

      <nav className="m-nav" aria-label="Pages">
        {TABS.map((t) => (
          <a key={t.id} href={`#/${t.id}`} className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined}>
            <Icon>{t.icon}</Icon>
            {t.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

function MobileTimeline({ app, resolved }: { app: App; resolved: ResolvedConfig }) {
  const m = useTimeline(app, resolved);
  const { sim, view, setView, playhead, playing, speed, setSpeed, notice, setNotice, sel, selAb, problems, state } = m;
  const [sheet, setSheet] = useState(false);
  const t = Math.min(sim.length, Math.max(0, Math.floor(playhead)));
  const energy = Math.round(sim.energy[t] ?? 0);
  const cp = sim.comboPoints[t] ?? 0;
  const active = sim.auras.filter((a) => playhead >= a.start && playhead < a.end);


  return (
    <>
      <div className="m-scroll m-timeline">
        <div className="m-units">
          <div className="m-unit">
            <div className="m-label">You · {RACE_BY_ID[state.config.race]?.name} · {combatStatus(sim, t)}</div>
            <span className="cps" aria-label={`${cp} combo points`}>
              {Array.from({ length: 5 }, (_, i) => <i key={i} className={i < cp ? 'on' : ''} />)}
            </span>
            <div className="m-energy"><div style={{ width: `${(energy / sim.maxEnergy) * 100}%` }} /></div>
            <div className="m-unit-row"><span>{energy} / {sim.maxEnergy} energy</span></div>
            <AuraIcons sim={sim} playhead={playhead} target="self" />
          </div>
          <div className="m-unit">
            <div className="m-target-head">
              {app.state.opener.enemyClass && <img className="m-class" src={classIcon(app.state.opener.enemyClass)} alt="" />}
              <EnemyClassSelect id="m-enemy-class" value={app.state.opener.enemyClass} onChange={(v) => app.setState((s) => ({ ...s, opener: { ...s.opener, enemyClass: v } }))} />
            </div>
            <AuraIcons sim={sim} playhead={playhead} target="target" />
            {!active.some((a) => a.target === 'target') && <span className="muted small">No effects</span>}
          </div>
        </div>

        <section className="panel m-track-panel" onContextMenu={(e) => e.preventDefault()}>
          <Timeline
            sim={sim}
            resolved={resolved}
            plan={m.plan}
            view={view}
            playhead={playhead}
            snap={m.snap}
            onTrackWidth={m.setTrackWidth}
            drag={m.drag}
            setDrag={m.setDrag}
            selected={m.selected}
            onSelect={m.setSelected}
            onDrop={m.onDrop}
            onRemove={m.remove}
            onSeek={m.seek}
            touch
            onView={setView}
          />
          <div className="m-seek">
            <label className="m-label" htmlFor="m-seek" style={{ margin: 0 }}>Seek</label>
            <input id="m-seek" className="seek" type="range" min={0} max={sim.length} step={1} value={Math.round(playhead)} onChange={(e) => m.seek(Number(e.target.value))} />
          </div>
          <div className="m-zoom">
            <span className="muted small">Drag the ruler to seek · swipe to scroll · pinch to zoom · hold a cast to move it</span>
            <button type="button" className="m-chip" aria-label="Zoom out" onClick={() => zoomBy(m, 1.5)}>−</button>
            <button type="button" className="m-chip" aria-label="Zoom in" onClick={() => zoomBy(m, 1 / 1.5)}>+</button>
          </div>
        </section>

        {notice && (
          <div className={`notice ${notice.kind}`} role="status">
            <span>{notice.text}</span>
            <button type="button" className="link-btn" onClick={() => setNotice(null)}>Dismiss</button>
          </div>
        )}

        {sel && selAb && (
          <section className="panel m-inspector">
            <div className="m-insp-head">
              <AbilityIcon ability={selAb} size={40} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{selAb.name}</strong>
                <div className="muted small">
                  placed {fmt(sel.requestedAt)} · casts {fmt(sel.at)}
                  {!sel.invalid && sel.delay > 0 && ` (waited ${fmt(sel.delay)})`}
                </div>
              </div>
              <button type="button" className="m-icon-btn" aria-label="Close" onClick={() => m.setSelected(null)}>
                <Icon size={16}><path d="M6 6l12 12M18 6L6 18" /></Icon>
              </button>
            </div>
            <div className="muted small">Energy {Math.round(sel.energyBefore)} → {Math.round(sel.energyAfter)} · Combo points {sel.cpBefore} → {sel.cpAfter}{sel.poised && ` · Poised −${resolved.poisedDiscount} energy`}</div>
            {sel.invalid && <p className="bad-text small" style={{ margin: '6px 0 0' }}>{sel.invalid}</p>}
            <p className="m-tip-text">{selAb.tooltip.text}</p>
            <div className="m-nudge">
              <button type="button" className="m-chip" onClick={() => m.nudge(sel.uid, -5)}>−0.5</button>
              <button type="button" className="m-chip" onClick={() => m.nudge(sel.uid, -1)}>−0.1</button>
              <button type="button" className="m-chip" onClick={() => m.nudge(sel.uid, 1)}>+0.1</button>
              <button type="button" className="m-chip" onClick={() => m.nudge(sel.uid, 5)}>+0.5</button>
              <button type="button" className="m-chip danger" onClick={() => m.remove(sel.uid)}>Remove</button>
            </div>
          </section>
        )}

        <details className="panel m-details">
          <summary>Summary {problems.length > 0 ? <span className="warn-text">· {problems.length} problem{problems.length > 1 ? 's' : ''}</span> : <span className="ok-text">· no problems</span>}</summary>
          <dl>
            <dt>Last cast</dt><dd>{fmt(m.lastCast)}</dd>
            <dt>Stun / incap</dt><dd>{m.stunCoverage.toFixed(1)} s</dd>
            <dt>Ends with</dt><dd>{sim.comboPoints[m.lastCast] ?? 0} CP, {Math.round(sim.energy[m.lastCast] ?? 0)} energy</dd>
          </dl>
          {problems.length > 0 && (
            <ul className="problems">
              {problems.map((p, i) => <li key={i} className={p.kind}>{p.text}</li>)}
            </ul>
          )}
        </details>
      </div>

      <div className="m-controls">
        <button type="button" className="m-play" onClick={m.togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h3v12H4zM9 2h3v12H9z" fill="currentColor" /></svg> : <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor" /></svg>}
        </button>
        <div className="seg" role="group" aria-label="Playback speed">
          {SPEEDS.map((s) => (
            <button key={s} type="button" className={speed === s ? 'on' : ''} onClick={() => setSpeed(s)} aria-pressed={speed === s}>{s}×</button>
          ))}
        </div>
        <button type="button" className="m-clock" onClick={m.restart} aria-label="Back to start">{fmt(playhead)}</button>
        <button type="button" className="m-fab" aria-label="Add ability" onClick={() => setSheet(true)}>+</button>
      </div>

      {sheet && <AddSheet m={m} resolved={resolved} onClose={() => setSheet(false)} />}
    </>
  );
}

function zoomBy(m: TimelineModel, factor: number) {
  const { view, sim, setView } = m;
  const span = Math.min(sim.length, Math.max(30, (view.end - view.start) * factor));
  const mid = (view.start + view.end) / 2;
  const start = Math.min(Math.max(0, mid - span / 2), sim.length - span);
  setView({ start, end: start + span });
}

/** The ability tray as a bottom sheet. Tap adds; hold shows the tooltip. */
function AddSheet({ m, resolved, onClose }: { m: TimelineModel; resolved: ResolvedConfig; onClose: () => void }) {
  const [where, setWhere] = useState<'end' | 'playhead'>('end');
  const [cat, setCat] = useState<string>('All');
  const [q, setQ] = useState('');
  const [added, setAdded] = useState<string | null>(null);
  const at = where === 'end' ? m.appendAt : Math.round(m.playhead / m.snap) * m.snap;
  const match = (a: Ability) => a.name.toLowerCase().includes(q.trim().toLowerCase());

  // abilities still cooling down at the insert time
  const onCd = useMemo(() => {
    const set = new Set<string>();
    for (const c of m.sim.casts) {
      const ab = resolved.abilities[c.abilityId];
      if (!c.invalid && ab && ab.cooldown > 0 && c.at <= at && c.at + ab.cooldown * 10 > at) set.add(ab.id);
    }
    return set;
  }, [m.sim, resolved, at]);

  const add = (a: Ability) => {
    m.onAppend(a.id, at);
    setAdded(`Added ${a.name} at ${fmt(at)}`);
  };

  const groups = GROUPS.filter((g) => cat === 'All' || g.label === cat);
  return (
    <div className="m-sheet-wrap" onClick={onClose}>
      <div className="m-sheet" role="dialog" aria-modal="true" aria-label="Add ability" onClick={(e) => e.stopPropagation()}>
        <div className="m-grip" aria-hidden="true" />
        <div className="m-sheet-head">
          <h2>Add ability</h2>
          <button type="button" className="btn primary-btn" onClick={onClose}>Done</button>
        </div>
        <div className="seg m-where" role="group" aria-label="Where to add">
          <button type="button" className={where === 'end' ? 'on' : ''} onClick={() => setWhere('end')}>After last cast · {fmt(m.appendAt)}</button>
          <button type="button" className={where === 'playhead' ? 'on' : ''} onClick={() => setWhere('playhead')}>At playhead · {fmt(Math.round(m.playhead / m.snap) * m.snap)}</button>
        </div>
        <label className="sr-only" htmlFor="m-search">Search abilities</label>
        <input id="m-search" className="input" placeholder="Search abilities" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="m-cats">
          {['All', ...GROUPS.map((g) => g.label)].map((c) => (
            <button key={c} type="button" className={`m-chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <div className="m-sheet-body">
          {groups.map((g) => {
            const items = resolved.available.filter((a) => g.cats.includes(a.category) && match(a));
            if (!items.length) return null;
            return (
              <section key={g.label}>
                <h3>{g.label}</h3>
                <div className="m-tiles">
                  {items.map((a) => <Tile key={a.id} a={a} cd={onCd.has(a.id)} onAdd={() => add(a)} />)}
                </div>
              </section>
            );
          })}
          {cat === 'All' && resolved.locked.filter(match).length > 0 && (
            <section>
              <h3>Needs a talent or another race</h3>
              <div className="m-tiles">
                {resolved.locked.filter(match).map((a) => <Tile key={a.id} a={a} locked />)}
              </div>
            </section>
          )}
        </div>
        <p className="m-sheet-status" role="status">{added ?? 'Tap to add. Hold an icon to read its tooltip.'}</p>
      </div>
    </div>
  );
}

function Tile({ a, cd, locked, onAdd }: { a: Ability; cd?: boolean; locked?: boolean; onAdd?: () => void }) {
  const { show, hide } = useTooltip();
  const held = useRef<{ timer: number; shown: boolean } | null>(null);
  const cost = a.energyGain ? `+${a.energyGain - a.cost}` : a.cost > 0 ? String(a.cost) : a.onGcd ? '0' : 'off-GCD';
  return (
    <button
      type="button"
      className={`m-tile ${cd ? 'cd' : ''} ${locked ? 'locked' : ''}`}
      aria-disabled={locked}
      onPointerDown={(e) => {
        const el = e.currentTarget;
        const timer = window.setTimeout(() => {
          const r = el.getBoundingClientRect();
          show({ abilityId: a.id, x: 8, y: Math.max(8, r.top - 240) });
          if (held.current) held.current.shown = true;
        }, 400);
        held.current = { timer, shown: false };
      }}
      onPointerUp={() => {
        if (held.current) clearTimeout(held.current.timer);
        hide();
      }}
      onPointerCancel={() => {
        if (held.current) clearTimeout(held.current.timer);
        hide();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        const wasHeld = held.current?.shown;
        held.current = null;
        if (!wasHeld && !locked) onAdd?.();
      }}
    >
      <AbilityIcon ability={a} size={40} />
      <span className="m-tile-name">{a.name}</span>
      <span className={`m-tile-cost ${a.energyGain ? 'gain' : ''}`}>{locked ? (a.requiresRace ? 'race' : 'talent') : cd ? 'cooldown' : cost}</span>
    </button>
  );
}
