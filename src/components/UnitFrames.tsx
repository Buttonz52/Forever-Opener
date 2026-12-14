import { DR_LABEL } from './Timeline';
import type { SimResult } from '../engine/types';
import { RACE_BY_ID } from '../data/races';
import { ABILITY_BY_ID, iconUrl } from '../data/abilities';

/** In-game style timer: one decimal under 10 s, whole seconds above. */
const timer = (ds: number) => (ds < 100 ? (ds / 10).toFixed(1) : `${Math.ceil(ds / 10)}s`);

/** Small buff/debuff icons with a timer underneath, like the in-game unit frames. */
export function AuraIcons({ sim, playhead, target }: { sim: SimResult; playhead: number; target: 'self' | 'target' }) {
  const t = Math.min(sim.length, Math.max(0, Math.floor(playhead)));
  const active = sim.auras.filter((a) => a.target === target && playhead >= a.start && playhead < a.end);
  const stealthed = target === 'self' && sim.stealth[t];
  if (!active.length && !stealthed) return null;
  return (
    <div className={`aura-icons ${target}`}>
      {stealthed && (
        <span className="aura-icon buff" title="Stealth">
          <img src={iconUrl('ability_stealth')} alt="Stealth" />
        </span>
      )}
      {active.map((a) => {
        const icon = ABILITY_BY_ID[a.sourceAbility]?.icon;
        const left = a.end - playhead;
        return (
          <span key={a.key} className={`aura-icon ${a.category} ${target === 'target' ? 'debuff' : 'buff'}`} title={`${a.name}${a.dr ? ` (${DR_LABEL[a.dr]})` : ''} · ${(left / 10).toFixed(1)}s left`}>
            {icon ? <img src={iconUrl(icon)} alt={a.name} /> : <b>{a.name.slice(0, 2)}</b>}
            {a.dr ? <em className="aura-dr">{['', '½', '¼', '✕'][a.dr]}</em> : null}
            <small className={left < 50 ? 'low' : ''}>{timer(left)}</small>
          </span>
        );
      })}
    </div>
  );
}

/** stealthed / in combat / out of combat, plus Poised when it is up. */
export const combatStatus = (sim: SimResult, t: number) =>
  (sim.stealth[t] ? 'stealthed' : sim.combat[t] ? 'in combat' : 'out of combat') + (sim.poised[t] ? ' · Poised' : '');

export function UnitFrames({ sim, playhead, race }: { sim: SimResult; playhead: number; race: string }) {
  const t = Math.min(sim.length, Math.max(0, Math.floor(playhead)));
  const energy = Math.round(sim.energy[t] ?? 0);
  const cp = sim.comboPoints[t] ?? 0;
  const active = sim.auras.filter((a) => playhead >= a.start && playhead < a.end);
  const list = (target: 'self' | 'target') =>
    active
      .filter((a) => a.target === target)
      .map((a) => `${a.name}${a.dr ? ` (${DR_LABEL[a.dr]})` : ""} ${((a.end - playhead) / 10).toFixed(1)}s`)
      .join(' · ') || '—';

  return (
    <div className="unit-frames">
      <div className="unit">
        <div className="portrait rogue" aria-hidden="true">R</div>
        <div className="unit-body">
          <div className="unit-head">
            <strong>You · Rogue</strong>
            <span>
              {RACE_BY_ID[race]?.name} · {combatStatus(sim, t)}
            </span>
          </div>
          <div className="bar hp"><div style={{ width: '100%' }} /></div>
          <span className="cps" aria-label={`${cp} combo points`}>
            {Array.from({ length: 5 }, (_, i) => (
              <i key={i} className={i < cp ? 'on' : ''} />
            ))}
          </span>
          <div className="bar energy" title={`${energy} / ${sim.maxEnergy} energy`}>
            <div style={{ width: `${(energy / sim.maxEnergy) * 100}%` }} />
            <span>{energy} / {sim.maxEnergy}</span>
          </div>
          <AuraIcons sim={sim} playhead={playhead} target="self" />
          <div className="unit-status">
            <span>{list('self')}</span>
          </div>
        </div>
      </div>
      <div className="unit">
        <div className="portrait target" aria-hidden="true">T</div>
        <div className="unit-body">
          <div className="unit-head">
            <strong>Target</strong>
            <span>Enemy player</span>
          </div>
          <div className="bar hp"><div style={{ width: '100%' }} /></div>
          <AuraIcons sim={sim} playhead={playhead} target="target" />
          <div className="unit-status target-status">{list('target')}</div>
        </div>
      </div>
    </div>
  );
}
