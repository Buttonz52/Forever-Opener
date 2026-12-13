import { useEffect, useState } from 'react';
import { upsert, type useAppState } from '../state';
import { SavedPanel } from '../components/SavedPanel';
import { SLOT_BY_ID, TREES, TREE_ORDER, wowheadTalentLink, type TreeSlot } from '../data/talentTrees';
import { affectsTimeline, TALENT_BY_ID, TREE_NAMES, type TreeId } from '../data/talents';
import { iconUrl } from '../data/abilities';

const MAX_POINTS = 51;

/** Wowhead's tree ids, for the background art in public/talent-bg. */
const TREE_BG: Record<TreeId, number> = { assassination: 182, combat: 181, subtlety: 183 };
const TREE_ICON: Record<TreeId, string> = { assassination: 'ability_rogue_eviscerate', combat: 'ability_backstab', subtlety: 'ability_stealth' };
/** Talent grid geometry (px). */
const COL = 60;
const ROW = 60;
const ICON = 40;
const TOP = 16;
const cellX = (col: number) => col * COL + (COL - ICON) / 2;
const cellY = (row: number) => TOP + row * ROW;

/** Points spent in a tree's rows above `row`. */
const pointsBefore = (talents: Record<string, number>, tree: TreeId, row: number) =>
  TREE_ORDER[tree].reduce((m, s) => m + (s.row < row ? talents[s.id] ?? 0 : 0), 0);

/** Why a point can't be added to this talent, or null if it can. */
function addBlock(talents: Record<string, number>, tree: TreeId, slot: TreeSlot, total: number): string | null {
  if ((talents[slot.id] ?? 0) >= slot.maxRank) return 'Max rank';
  if (total >= MAX_POINTS) return `All ${MAX_POINTS} points spent`;
  const need = slot.requiredPoints - pointsBefore(talents, tree, slot.row);
  if (need > 0) return `Requires ${slot.requiredPoints} points in ${TREE_NAMES[tree]} (${need} more)`;
  for (const req of slot.requires) {
    if ((talents[req.id] ?? 0) < req.rank) return `Requires ${req.rank} point${req.rank > 1 ? 's' : ''} in ${SLOT_BY_ID[req.id]?.name ?? req.id}`;
  }
  return null;
}

/** Removing a point must not strand talents further down the tree. */
function canRemove(talents: Record<string, number>, tree: TreeId, slot: TreeSlot): boolean {
  const rank = talents[slot.id] ?? 0;
  if (rank === 0) return false;
  const next = { ...talents, [slot.id]: rank - 1 };
  return TREE_ORDER[tree].every(
    (t) => !(next[t.id] ?? 0) || (pointsBefore(next, tree, t.row) >= t.requiredPoints && t.requires.every((q) => (next[q.id] ?? 0) >= q.rank)),
  );
}
import { exportTalentCode, parseTalentImport } from '../engine/talentImport';

type App = ReturnType<typeof useAppState>;

export function TalentsPage({ app }: { app: App }) {
  const { config } = app.state;
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; lines: string[] } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const setRank = (id: string, rank: number) =>
    app.setConfig((c) => {
      const talents = { ...c.talents };
      if (rank <= 0) delete talents[id];
      else talents[id] = rank;
      return { ...c, talents };
    });

  const doImport = () => {
    try {
      const r = parseTalentImport(text);
      app.setConfig((c) => ({ ...c, talents: r.talents }));
      setMsg({ kind: 'ok', lines: [`Imported ${r.points.join('/')} (${r.points[0] + r.points[1] + r.points[2]} points).`, ...r.warnings] });
    } catch (e) {
      setMsg({ kind: 'bad', lines: [(e as Error).message] });
    }
  };

  const split = (t: Record<string, number>) => TREES.map((tree) => TREE_ORDER[tree].reduce((m, s) => m + (t[s.id] ?? 0), 0)).join('/');
  const total = TREES.reduce((n, t) => n + TREE_ORDER[t].reduce((m, s) => m + (config.talents[s.id] ?? 0), 0), 0);

  return (
    <main className="page">
      <section className="panel">
        <h1>Import talents</h1>
        <p className="muted">
          Paste a link from Wowhead's WoW Forever talent calculator (e.g. <code>…/forever/talent-calc/rogue/vgakgd00532021201-32-00523303132100115</code>) or just its code.
          Talents that change energy costs, cooldowns, combo points or durations update the timeline straight away.
        </p>
        <div className="row">
          <label className="sr-only" htmlFor="import">Talent link or code</label>
          <input id="import" className="input grow" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste link or code" onKeyDown={(e) => e.key === 'Enter' && doImport()} />
          <button type="button" className="btn primary-btn" onClick={doImport}>Import</button>
          <button type="button" className="btn" onClick={() => app.setConfig((c) => ({ ...c, talents: {} }))}>Reset</button>
        </div>
        {msg && (
          <div className={`notice ${msg.kind === 'ok' ? 'ok' : 'bad'}`}>
            <span>{msg.lines.map((l) => <span key={l} style={{ display: 'block' }}>{l}</span>)}</span>
          </div>
        )}
        <p className="muted small">
          Current code: <code>{exportTalentCode(config.talents) || '(none)'}</code> · {total}/{MAX_POINTS} points ·{' '}
          <a href={wowheadTalentLink(exportTalentCode(config.talents))} target="_blank" rel="noreferrer">Open in Wowhead's calculator</a>
        </p>
        <p className="muted small">Trees, ranks and text are WoW Forever's, from Wowhead's talent calculator data.</p>
      </section>

      <SavedPanel
        title="Saved talent builds"
        items={app.state.savedTalents}
        defaultName={`Build ${split(config.talents)}`}
        describe={(b) => split(b.talents)}
        onSave={(name) => app.setState((s) => ({ ...s, savedTalents: upsert(s.savedTalents, { name, talents: { ...s.config.talents } }) }))}
        onLoad={(b) => app.setConfig((c) => ({ ...c, talents: { ...b.talents } }))}
        onDelete={(name) => app.setState((s) => ({ ...s, savedTalents: s.savedTalents.filter((x) => x.name !== name) }))}
      />

      <section className="calc">
        <div className="calc-top">
          <span className="muted small"><span className="hover-only">Left-click to add a point, right-click to remove one.</span><span className="touch-only">Tap to add a point; tap a talent and use − to remove one.</span> A green dot marks talents that change the timeline.</span>
          <span className="calc-left">Points left: <strong>{MAX_POINTS - total}</strong></span>
        </div>
        <div className="calc-trees">
          {TREES.map((tree) => (
            <TreePanel key={tree} tree={tree} talents={config.talents} total={total} setRank={setRank} selected={selected} setSelected={setSelected}
              reset={() => app.setConfig((c) => ({ ...c, talents: Object.fromEntries(Object.entries(c.talents).filter(([id]) => !TREE_ORDER[tree].some((s) => s.id === id))) }))} />
          ))}
        </div>
      </section>
    </main>
  );
}

function TalentDetail({ tree, slot, talents, total, setRank }: { tree: TreeId; slot: TreeSlot; talents: Record<string, number>; total: number; setRank: (id: string, rank: number) => void }) {
  const t = TALENT_BY_ID[slot.id];
  const rank = talents[slot.id] ?? 0;
  const block = addBlock(talents, tree, slot, total);
  return (
    <div className="tdetail">
      <div className="talent-name">
        {slot.name} <span className="muted">{rank}/{slot.maxRank}</span> {t && affectsTimeline(t) && <span className="pill">affects timeline</span>}
      </div>
      <div className="talent-desc">{t?.description(Math.max(1, rank))}</div>
      {rank > 0 && rank < slot.maxRank && <div className="talent-desc"><strong>Next rank:</strong> {t?.description(rank + 1)}</div>}
      {t?.plannerNote && <div className="talent-desc warn-text">{t.plannerNote}</div>}
      {block && rank < slot.maxRank && <div className="talent-desc tip-red">{block}</div>}
      <div className="stepper" role="group" aria-label={`${slot.name} rank`}>
        <button type="button" onClick={() => setRank(slot.id, rank - 1)} disabled={!canRemove(talents, tree, slot)} aria-label={`Remove a point from ${slot.name}`}>−</button>
        <span>{rank}/{slot.maxRank}</span>
        <button type="button" onClick={() => setRank(slot.id, rank + 1)} disabled={!!block} aria-label={`Add a point to ${slot.name}`}>+</button>
      </div>
    </div>
  );
}

type TipState = { slot: TreeSlot; tree: TreeId; x: number; y: number } | null;

function TreePanel({ tree, talents, total, setRank, selected, setSelected, reset }: {
  tree: TreeId; talents: Record<string, number>; total: number; setRank: (id: string, rank: number) => void;
  selected: string | null; setSelected: (id: string | null) => void; reset: () => void;
}) {
  const slots = TREE_ORDER[tree];
  const pts = slots.reduce((m, s) => m + (talents[s.id] ?? 0), 0);
  const rows = Math.max(...slots.map((s) => s.row)) + 1;
  const [tip, setTip] = useState<TipState>(null);
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(window.matchMedia('(hover: none)').matches), []);
  const sel = touch ? slots.find((s) => s.id === selected) : undefined;
  const byId = Object.fromEntries(slots.map((s) => [s.id, s]));

  return (
    <section className="tpanel">
      <header className="tpanel-head">
        <img src={iconUrl(TREE_ICON[tree])} alt="" />
        <h2>{TREE_NAMES[tree]}</h2>
        <span className="tpanel-pts">{pts} / {MAX_POINTS}</span>
      </header>
      <div className="tpanel-body" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}talent-bg/${TREE_BG[tree]}.jpg)` }}>
        <div className="tpanel-grid" style={{ width: COL * 4, height: TOP * 2 + rows * ROW - (ROW - ICON) }}>
          {slots.flatMap((slot) =>
            slot.requires.map((q) => {
              const from = byId[q.id];
              if (!from) return null;
              const lit = !addBlock(talents, tree, slot, MAX_POINTS - 1) || (talents[slot.id] ?? 0) > 0;
              return <Arrow key={`${q.id}>${slot.id}`} from={from} to={slot} lit={lit} />;
            }),
          )}
          {slots.map((slot) => {
            const rank = talents[slot.id] ?? 0;
            const block = addBlock(talents, tree, slot, total);
            const t = TALENT_BY_ID[slot.id];
            const state = rank >= slot.maxRank ? 'max' : rank > 0 || !block ? 'open' : 'locked';
            return (
              <button
                key={slot.id}
                type="button"
                className={`tnode ${state} ${rank === 0 ? 'unlearned' : ''} ${selected === slot.id && touch ? 'sel' : ''}`}
                style={{ left: cellX(slot.col), top: cellY(slot.row) }}
                aria-label={`${slot.name}, ${rank} of ${slot.maxRank}`}
                onClick={() => {
                  setSelected(slot.id);
                  if (!block) setRank(slot.id, rank + 1);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (canRemove(talents, tree, slot)) setRank(slot.id, rank - 1);
                }}
                onMouseEnter={(e) => !touch && setTip({ slot, tree, x: e.clientX, y: e.clientY })}
                onMouseMove={(e) => !touch && setTip({ slot, tree, x: e.clientX, y: e.clientY })}
                onMouseLeave={() => setTip(null)}
              >
                <img src={iconUrl(slot.icon)} alt="" draggable={false} />
                <span className="tnode-rank">{rank}/{slot.maxRank}</span>
                {t && affectsTimeline(t) && <i className="tdot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
      {sel && <TalentDetail tree={tree} slot={sel} talents={talents} total={total} setRank={setRank} />}
      <button type="button" className="tpanel-reset" onClick={reset} disabled={pts === 0}>
        <span aria-hidden="true">✕</span> Reset
      </button>
      {tip && <TalentTip tip={tip} talents={talents} total={total} />}
    </section>
  );
}

/** Prerequisite arrow between two talents (straight down, sideways, or sideways then down). */
function Arrow({ from, to, lit }: { from: TreeSlot; to: TreeSlot; lit: boolean }) {
  const cls = `tarrow ${lit ? 'lit' : ''}`;
  const mid = ICON / 2;
  if (from.row === to.row) {
    const right = to.col > from.col;
    const x1 = right ? cellX(from.col) + ICON : cellX(to.col) + ICON;
    const x2 = right ? cellX(to.col) : cellX(from.col);
    return <i className={`${cls} h ${right ? 'right' : 'left'}`} style={{ left: x1, top: cellY(from.row) + mid - 4, width: x2 - x1 }} />;
  }
  const y1 = from.col === to.col ? cellY(from.row) + ICON : cellY(from.row) + mid;
  const y2 = cellY(to.row);
  const x = cellX(to.col) + mid;
  return (
    <>
      {from.col !== to.col && (
        <i className={`${cls} h`} style={{ left: Math.min(cellX(from.col) + ICON, x), top: cellY(from.row) + mid - 4, width: Math.abs(x - (to.col > from.col ? cellX(from.col) + ICON : cellX(from.col))) }} />
      )}
      <i className={`${cls} v`} style={{ left: x - 4, top: y1, height: y2 - y1 }} />
    </>
  );
}

/** In-game style talent tooltip that follows the mouse. */
function TalentTip({ tip, talents, total }: { tip: NonNullable<TipState>; talents: Record<string, number>; total: number }) {
  const { slot, tree } = tip;
  const t = TALENT_BY_ID[slot.id];
  const rank = talents[slot.id] ?? 0;
  const block = addBlock(talents, tree, slot, total);
  const left = Math.min(tip.x + 18, window.innerWidth - 340);
  const top = Math.min(tip.y + 18, window.innerHeight - 260);
  return (
    <div className="wow-tip ttip" style={{ left, top }} role="tooltip">
      <div className="tip-name">{slot.name}</div>
      <div className="ttip-rank">Rank {rank}/{slot.maxRank}</div>
      {rank === 0 && block && block !== 'Max rank' && <div className="tip-red">{block}</div>}
      <div className="tip-desc">{t?.description(Math.max(1, rank))}</div>
      {rank > 0 && rank < slot.maxRank && (
        <>
          <div className="ttip-next">Next rank:</div>
          <div className="tip-desc">{t?.description(rank + 1)}</div>
        </>
      )}
      {t && affectsTimeline(t) && <div className="tip-mods">Changes the timeline{t.plannerNote ? ` — ${t.plannerNote}` : ''}</div>}
      {!block && <div className="ttip-hint learn">Click to learn</div>}
      {rank > 0 && canRemove(talents, tree, slot) && <div className="ttip-hint unlearn">Right-click to unlearn</div>}
    </div>
  );
}
