import { DR_LABEL } from './Timeline';
import type { SimResult } from '../engine/types';
import { RACE_BY_ID } from '../data/races';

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
          <div className="unit-status target-status">{list('target')}</div>
        </div>
      </div>
    </div>
  );
}
