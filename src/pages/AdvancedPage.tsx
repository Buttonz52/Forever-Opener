import { useState } from 'react';
import type { useAppState } from '../state';
import { newUid, upsert, withoutTalents } from '../state';
import { BASE_MAX_ENERGY, DEFAULT_CONFIG, REGEN_PER_SECOND, type CustomModifier, type ResolvedConfig } from '../engine/config';
import { SavedPanel } from '../components/SavedPanel';
import type { Modifier } from '../engine/types';
import { RACES, RACE_BY_ID } from '../data/races';
import { ABILITIES } from '../data/abilities';

type App = ReturnType<typeof useAppState>;

const AURAS = Array.from(new Map(ABILITIES.flatMap((a) => a.auras ?? []).map((a) => [a.id, a.name])).entries());

const KINDS: { type: Modifier['type']; label: string; needs: 'ability' | 'aura' | 'none'; field: 'delta' | 'multiplier' | 'value' }[] = [
  { type: 'cost', label: 'Energy cost ±', needs: 'ability', field: 'delta' },
  { type: 'cooldown', label: 'Cooldown ± (s)', needs: 'ability', field: 'delta' },
  { type: 'comboPoints', label: 'Combo points ±', needs: 'ability', field: 'delta' },
  { type: 'auraDuration', label: 'Duration ± (s)', needs: 'aura', field: 'delta' },
  { type: 'auraDuration', label: 'Duration × ', needs: 'aura', field: 'multiplier' },
  { type: 'maxEnergy', label: 'Max energy ± (gear)', needs: 'none', field: 'delta' },
];

function describeMod(m: Modifier): string {
  const ab = (id: string) => ABILITIES.find((a) => a.id === id)?.name ?? id;
  const au = (id: string) => AURAS.find(([k]) => k === id)?.[1] ?? id;
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  switch (m.type) {
    case 'cost': return `${ab(m.ability)} energy cost ${sign(m.delta)}`;
    case 'cooldown': return `${ab(m.ability)} cooldown ${sign(m.delta)}s`;
    case 'comboPoints': return `${ab(m.ability)} combo points ${sign(m.delta)}`;
    case 'auraDuration': return `${au(m.aura)} duration ${m.multiplier ? `×${m.multiplier}` : `${sign(m.delta ?? 0)}s`}`;
    case 'maxEnergy': return `Max energy ${sign(m.delta)}`;
    case 'maxEnergyMultiplier': return `Max energy ×${m.value}`;
    case 'regenMultiplier': return `Energy regen ×${m.value}`;
    case 'unlock': return `Unlock ${ab(m.ability)}`;
  }
}

export function AdvancedPage({ app, resolved }: { app: App; resolved: ResolvedConfig }) {
  const { config } = app.state;
  const set = app.setConfig;
  const [kind, setKind] = useState(0);
  const [target, setTarget] = useState(ABILITIES[0].id);
  const [aura, setAura] = useState(AURAS[0][0]);
  const [amount, setAmount] = useState(-5);
  const [label, setLabel] = useState('');

  const add = () => {
    const k = KINDS[kind];
    let m: Modifier;
    if (k.type === 'cost' || k.type === 'cooldown' || k.type === 'comboPoints') m = { type: k.type, ability: target, delta: amount };
    else if (k.type === 'auraDuration') m = k.field === 'multiplier' ? { type: 'auraDuration', aura, multiplier: amount } : { type: 'auraDuration', aura, delta: amount };
    else m = { type: 'maxEnergy', delta: amount };
    const c: CustomModifier = { id: newUid(), label: label || describeMod(m), enabled: true, modifier: m };
    set((cfg) => ({ ...cfg, customModifiers: [...cfg.customModifiers, c] }));
    setLabel('');
  };

  const energySteps: { label: string; value: string }[] = [];
  for (const m of resolved.modifiers) {
    if (m.type === 'maxEnergy') energySteps.push({ label: sourceOf(m), value: `${m.delta > 0 ? '+' : ''}${m.delta}` });
    if (m.type === 'maxEnergyMultiplier') energySteps.push({ label: sourceOf(m), value: `×${m.value} (+${Math.round((m.value - 1) * 100)}%)` });
  }
  function sourceOf(m: Modifier): string {
    if (RACE_BY_ID[config.race]?.modifiers.includes(m)) return RACE_BY_ID[config.race].name;
    const custom = config.customModifiers.find((c) => c.modifier === m);
    if (custom) return custom.label;
    return 'Talents';
  }

  const num = (v: string, fallback: number) => (v === '' || Number.isNaN(Number(v)) ? fallback : Number(v));

  return (
    <main className="page">
      <SavedPanel
        title="Saved settings"
        items={app.state.savedSettings}
        defaultName={`${RACE_BY_ID[config.race]?.name ?? ''} · ${resolved.maxEnergy} energy`}
        describe={(s) => `${RACE_BY_ID[s.settings.race]?.name ?? s.settings.race} · ${s.settings.customModifiers.filter((m) => m.enabled).length} modifiers${s.settings.startStealthed ? ' · stealthed' : ''}`}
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
          <h2>Energy</h2>
          <div className="fixed-stat"><span>Base max energy</span><span>{BASE_MAX_ENERGY}</span></div>
          {energySteps.map((st) => (
            <div key={st.label} className="fixed-stat"><span className="muted">{st.label}</span><span>{st.value}</span></div>
          ))}
          <div className="fixed-stat"><strong>Max energy</strong><strong className="ok-text">{resolved.maxEnergy}</strong></div>
          <div className="fixed-stat"><span>Regeneration</span><span>{REGEN_PER_SECOND} / s (1 every 0.1 s)</span></div>
          <p className="muted small">Base energy and regen are fixed. Max energy changes with Gnome (+5), the Vigor talent (+5 per point), and gear (add gear as a custom modifier).</p>
          <div className="field">
            <label htmlFor="gcd">Global cooldown (s)</label>
            <input id="gcd" className="input" type="number" step="0.1" value={config.gcd} onChange={(e) => set((c) => ({ ...c, gcd: num(e.target.value, 1) }))} />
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
          <div className="result">
            Result: <strong>{resolved.maxEnergy}</strong> max energy, GCD <strong>{resolved.gcdDs / 10}s</strong>, starting {config.startingEnergy === 'max' ? 'at max' : `with ${resolved.startEnergy}`} energy{config.startStealthed ? ', stealthed' : ''}
          </div>
          <button type="button" className="btn" onClick={() => set((c) => ({ ...DEFAULT_CONFIG, talents: c.talents }))}>Reset to defaults</button>
        </section>

        <section className="panel">
          <h1>Custom modifiers</h1>
          <p className="muted">For gear, set bonuses, consumables or anything else outside talents.</p>
          <div className="mod-form">
            <div className="field">
              <label htmlFor="kind">Effect</label>
              <select id="kind" className="input" value={kind} onChange={(e) => setKind(Number(e.target.value))}>
                {KINDS.map((k, i) => (
                  <option key={i} value={i}>{k.label}</option>
                ))}
              </select>
            </div>
            {KINDS[kind].needs === 'ability' && (
              <div className="field">
                <label htmlFor="tgt">Ability</label>
                <select id="tgt" className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
                  {ABILITIES.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            )}
            {KINDS[kind].needs === 'aura' && (
              <div className="field">
                <label htmlFor="aura">Buff / debuff</label>
                <select id="aura" className="input" value={aura} onChange={(e) => setAura(e.target.value)}>
                  {AURAS.map(([id, name]) => (
                    <option key={id} value={id}>{name}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label htmlFor="amt">Amount</label>
              <input id="amt" className="input" type="number" step="0.1" value={amount} onChange={(e) => setAmount(num(e.target.value, 0))} />
            </div>
            <div className="field">
              <label htmlFor="lbl">Label (optional)</label>
              <input id="lbl" className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. 3-piece set bonus" />
            </div>
            <button type="button" className="btn primary-btn" onClick={add}>Add modifier</button>
          </div>

          {config.customModifiers.length === 0 ? (
            <p className="muted">No custom modifiers yet.</p>
          ) : (
            <ul className="mods">
              {config.customModifiers.map((c) => (
                <li key={c.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={c.enabled}
                      onChange={(e) => set((cfg) => ({ ...cfg, customModifiers: cfg.customModifiers.map((x) => (x.id === c.id ? { ...x, enabled: e.target.checked } : x)) }))}
                    />{' '}
                    <strong>{c.label}</strong> <span className="muted">{describeMod(c.modifier)}</span>
                  </label>
                  <button type="button" className="link-btn" onClick={() => set((cfg) => ({ ...cfg, customModifiers: cfg.customModifiers.filter((x) => x.id !== c.id) }))}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          <h2>Everything currently applied</h2>
          {resolved.modifiers.length === 0 ? (
            <p className="muted">Nothing — base values.</p>
          ) : (
            <ul className="applied">
              {resolved.modifiers.map((m, i) => (
                <li key={i}>{describeMod(m)}</li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
