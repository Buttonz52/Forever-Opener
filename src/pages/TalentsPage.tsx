import { useState } from 'react';
import { upsert, type useAppState } from '../state';
import { SavedPanel } from '../components/SavedPanel';
import { TREES, TREE_ORDER } from '../data/talentTrees';
import { TALENT_BY_ID, TREE_NAMES } from '../data/talents';
import { exportTalentCode, parseTalentImport } from '../engine/talentImport';

type App = ReturnType<typeof useAppState>;

export function TalentsPage({ app }: { app: App }) {
  const { config } = app.state;
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; lines: string[] } | null>(null);
  const [onlyModelled, setOnlyModelled] = useState(false);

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
          Paste a talent calculator link (e.g. <code>…/talent-calc/rogue/3053011-0230500-50220201001010101</code>) or just its code.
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
          Current code: <code>{exportTalentCode(config.talents) || '(none)'}</code> · {total}/51 points ·{' '}
          <label><input type="checkbox" checked={onlyModelled} onChange={(e) => setOnlyModelled(e.target.checked)} /> only show talents that affect the timeline</label>
        </p>
        <p className="warn-text small">Tree layout is a placeholder (WoW Classic order) until checked against the WoW Forever calculator.</p>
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
          const pts = TREE_ORDER[tree].reduce((m, s) => m + (config.talents[s.id] ?? 0), 0);
          return (
            <section key={tree} className="panel tree">
              <h2>
                {TREE_NAMES[tree]} <span className="muted">{pts}</span>
              </h2>
              {TREE_ORDER[tree].map((slot) => {
                const t = TALENT_BY_ID[slot.id];
                const modelled = !!t && t.modifiers(slot.maxRank).length > 0;
                if (onlyModelled && !modelled) return null;
                const rank = config.talents[slot.id] ?? 0;
                return (
                  <div key={slot.id} className={`talent ${rank > 0 ? 'on' : ''}`}>
                    <div className="talent-main">
                      <div className="talent-name">
                        {slot.name} {modelled && <span className="pill">affects timeline</span>}
                      </div>
                      {t && <div className="talent-desc">{t.description(Math.max(1, rank))}</div>}
                    </div>
                    <div className="stepper" role="group" aria-label={`${slot.name} rank`}>
                      <button type="button" onClick={() => setRank(slot.id, rank - 1)} disabled={rank === 0} aria-label={`Remove a point from ${slot.name}`}>−</button>
                      <span>{rank}/{slot.maxRank}</span>
                      <button type="button" onClick={() => setRank(slot.id, rank + 1)} disabled={rank >= slot.maxRank} aria-label={`Add a point to ${slot.name}`}>+</button>
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </main>
  );
}
