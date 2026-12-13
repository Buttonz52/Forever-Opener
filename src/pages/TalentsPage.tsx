import { useState } from 'react';
import { upsert, type useAppState } from '../state';
import { SavedPanel } from '../components/SavedPanel';
import { SLOT_BY_ID, TREES, TREE_ORDER, wowheadTalentLink, type TreeSlot } from '../data/talentTrees';
import { affectsTimeline, TALENT_BY_ID, TREE_NAMES, type TreeId } from '../data/talents';
import { iconUrl } from '../data/abilities';

const MAX_POINTS = 51;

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
        <p className="muted small">
          Trees, ranks and text are WoW Forever's, from Wowhead. Click or tap a talent to add a point; right-click, or select it and use −, to remove one.
          A green dot marks talents that change the timeline.
        </p>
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

      <div className="trees">
        {TREES.map((tree) => {
          const slots = TREE_ORDER[tree];
          const pts = slots.reduce((m, s) => m + (config.talents[s.id] ?? 0), 0);
          const rows = Math.max(...slots.map((s) => s.row)) + 1;
          const sel = slots.find((s) => s.id === selected);
          return (
            <section key={tree} className="panel tree">
              <h2>
                {TREE_NAMES[tree]} <span className="muted">{pts}</span>
              </h2>
              <div className="tgrid" style={{ gridTemplateRows: `repeat(${rows}, auto)` }}>
                {slots.map((slot) => {
                  const rank = config.talents[slot.id] ?? 0;
                  const block = addBlock(config.talents, tree, slot, total);
                  const t = TALENT_BY_ID[slot.id];
                  const cls = ['tcell', rank > 0 ? 'on' : '', rank >= slot.maxRank ? 'max' : '', rank === 0 && block ? 'locked' : '', selected === slot.id ? 'sel' : ''].join(' ');
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      className={cls}
                      style={{ gridRow: slot.row + 1, gridColumn: slot.col + 1 }}
                      title={`${slot.name} ${rank}/${slot.maxRank}\n${t?.description(Math.max(1, rank)) ?? ''}${block && rank < slot.maxRank ? `\n${block}` : ''}`}
                      aria-label={`${slot.name}, ${rank} of ${slot.maxRank}`}
                      onClick={() => {
                        setSelected(slot.id);
                        if (!block) setRank(slot.id, rank + 1);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setSelected(slot.id);
                        if (canRemove(config.talents, tree, slot)) setRank(slot.id, rank - 1);
                      }}
                    >
                      <img src={iconUrl(slot.icon)} alt="" />
                      <span className="trank">{rank}/{slot.maxRank}</span>
                      {t && affectsTimeline(t) && <i className="tdot" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
              {sel && <TalentDetail tree={tree} slot={sel} talents={config.talents} total={total} setRank={setRank} />}
            </section>
          );
        })}
      </div>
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
