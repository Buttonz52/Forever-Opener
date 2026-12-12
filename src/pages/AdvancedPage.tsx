import type { useAppState } from '../state';
import { upsert, withoutTalents } from '../state';
import { BASE_MAX_ENERGY, DEFAULT_CONFIG, type ResolvedConfig } from '../engine/config';
import { SavedPanel } from '../components/SavedPanel';
import type { Modifier } from '../engine/types';
import { RACES, RACE_BY_ID } from '../data/races';

type App = ReturnType<typeof useAppState>;

export function AdvancedPage({ app, resolved }: { app: App; resolved: ResolvedConfig }) {
  const { config } = app.state;
  const set = app.setConfig;

  const energySteps: { label: string; value: string }[] = [];
  for (const m of resolved.modifiers) {
    if (m.type === 'maxEnergy') energySteps.push({ label: sourceOf(m), value: `${m.delta > 0 ? '+' : ''}${m.delta}` });
    if (m.type === 'maxEnergyMultiplier') energySteps.push({ label: sourceOf(m), value: `×${m.value}` });
  }
  function sourceOf(m: Modifier): string {
    return RACE_BY_ID[config.race]?.modifiers.includes(m) ? RACE_BY_ID[config.race].name : 'Talents';
  }

  const num = (v: string, fallback: number) => (v === '' || Number.isNaN(Number(v)) ? fallback : Number(v));

  return (
    <main className="page">
      <SavedPanel
        title="Saved settings"
        items={app.state.savedSettings}
        defaultName={`${RACE_BY_ID[config.race]?.name ?? ''} · ${resolved.maxEnergy} energy`}
        describe={(s) => `${RACE_BY_ID[s.settings.race]?.name ?? s.settings.race}${s.settings.startingEnergy === 'max' ? '' : ` · starts with ${s.settings.startingEnergy}`}${s.settings.startStealthed ? ' · stealthed' : ''}`}
        onSave={(name) => app.setState((st) => ({ ...st, savedSettings: upsert(st.savedSettings, { name, settings: withoutTalents(st.config) }) }))}
        onLoad={(s) => set((c) => ({ ...structuredClone(s.settings), talents: c.talents }))}
        onDelete={(name) => app.setState((st) => ({ ...st, savedSettings: st.savedSettings.filter((x) => x.name !== name) }))}
      />
      <div className="adv-grid">
        <section className="panel">
          <h1>Character</h1>
          <div className="field">
            <label htmlFor="race">Race</label>
            <select id="race" className="input" value={config.race} onChange={(e) => set((c) => ({ ...c, race: e.target.value }))}>
              {RACES.map((r) => (
                <option key={r.id} value={r.id}>{r.name} ({r.faction})</option>
              ))}
            </select>
            <p className="muted small">{RACE_BY_ID[config.race]?.note}</p>
          </div>
          <div className="field">
            <label htmlFor="start">Starting energy</label>
            <input
              id="start"
              className="input"
              type="number"
              placeholder="max"
              value={config.startingEnergy === 'max' ? '' : config.startingEnergy}
              onChange={(e) => set((c) => ({ ...c, startingEnergy: e.target.value === '' ? 'max' : num(e.target.value, 100) }))}
            />
            <p className="muted small">Leave empty to start at max.</p>
          </div>
          <div className="field">
            <label>
              <input type="checkbox" checked={config.startStealthed} onChange={(e) => set((c) => ({ ...c, startStealthed: e.target.checked }))} /> Start in Stealth
            </label>
          </div>
          <button type="button" className="btn" onClick={() => set((c) => ({ ...DEFAULT_CONFIG, talents: c.talents }))}>Reset to defaults</button>
        </section>

        <section className="panel">
          <h1>Energy</h1>
          <div className="fixed-stat"><span>Base max energy</span><span>{BASE_MAX_ENERGY}</span></div>
          {energySteps.map((st) => (
            <div key={st.label} className="fixed-stat"><span className="muted">{st.label}</span><span>{st.value}</span></div>
          ))}
          <div className="fixed-stat"><strong>Max energy</strong><strong className="ok-text">{resolved.maxEnergy}</strong></div>
          <p className="muted small">
            Starting {config.startingEnergy === 'max' ? 'at max' : `with ${resolved.startEnergy}`} energy{config.startStealthed ? ', in Stealth' : ''}.
            Max energy changes with Gnome (+5) and the Vigor talent (+5 per point).
          </p>
        </section>
      </div>
    </main>
  );
}
