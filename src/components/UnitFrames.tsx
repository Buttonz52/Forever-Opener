import { DR_LABEL } from './Timeline';
import type { SimResult } from '../engine/types';
import { ABILITY_BY_ID, iconUrl } from '../data/abilities';
import { SupportLink } from './SupportLink';
import { CLASSES, CLASS_BY_ID, classIcon } from '../data/classes';

/** Choose the enemy's class; saved with the opener. */
export function EnemyClassSelect({ value, onChange, id = 'enemy-class' }: { value?: string; onChange: (v: string | undefined) => void; id?: string }) {
  return (
    <label className="enemy-select" htmlFor={id}>
      <span>Enemy class</span>
      <select id={id} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">Unknown</option>
        {CLASSES.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
    </label>
  );
}

/** In-game style timer: one decimal under 10 s, whole seconds above. */
const timer = (ds: number) => (ds < 100 ? (ds / 10).toFixed(1) : `${Math.ceil(ds / 10)}s`);

/** Tooltip shown while hovering an aura icon, styled like the in-game one. */
function AuraTip({ name, lines, left }: { name: string; lines: string[]; left?: number }) {
  return (
    <span className="aura-tip" role="tooltip">
      <span className="tip-name">{name}</span>
      {lines.map((l) => (
        <span key={l} className="aura-tip-line">{l}</span>
      ))}
      {left !== undefined && <span className="aura-tip-left">{(left / 10).toFixed(1)} seconds remaining</span>}
    </span>
  );
}

/** Small buff/debuff icons with a timer underneath, like the in-game unit frames. */
export function AuraIcons({ sim, playhead, target }: { sim: SimResult; playhead: number; target: 'self' | 'target' }) {
  const t = Math.min(sim.length, Math.max(0, Math.floor(playhead)));
  // crowd control first, so stuns and incapacitates sit next to each other
  const isCC = (c: string) => c === 'stun' || c === 'incapacitate';
  const active = sim.auras
    .filter((a) => a.target === target && playhead >= a.start && playhead < a.end)
    .sort((x, y) => Number(isCC(y.category)) - Number(isCC(x.category)));
  const stealthed = target === 'self' && sim.stealth[t];
  const poised = target === 'self' && sim.poised[t];
  if (!active.length && !stealthed && !poised) return null;
  return (
    <div className={`aura-icons ${target}`}>
      {stealthed && (
        <span className="aura-icon buff" tabIndex={0}>
          <img src={iconUrl('ability_stealth')} alt="Stealth" />
          <AuraTip name="Stealth" lines={['Stealthed. Openers like Cheap Shot, Ambush and Garrote can be used.']} />
        </span>
      )}
      {poised && (
        <span className="aura-icon buff" tabIndex={0}>
          <img src={iconUrl('ability_rogue_fleetfooted')} alt="Poised" />
          <AuraTip name="Poised" lines={[`Out of combat at maximum energy: your next ability costs ${sim.poisedDiscount} less energy.`]} />
        </span>
      )}
      {active.map((a) => {
        const icon = ABILITY_BY_ID[a.sourceAbility]?.icon;
        // an effect that is about to be reapplied still counts down from its own full duration until then
        const left = (a.fullEnd ?? a.end) - playhead;
        return (
          <span key={a.key} className={`aura-icon ${a.category} ${target === 'target' ? 'debuff' : 'buff'}`} tabIndex={0}>
            <AuraTip
              name={a.name}
              left={left}
              lines={[
                ...(ABILITY_BY_ID[a.sourceAbility] && ABILITY_BY_ID[a.sourceAbility].name !== a.name ? [`From ${ABILITY_BY_ID[a.sourceAbility].name}`] : []),
                ...(a.dr ? [`Diminishing returns: ${DR_LABEL[a.dr]}`] : []),
              ]}
            />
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

export function UnitFrames({ sim, playhead, enemyClass, onEnemyClass }: { sim: SimResult; playhead: number; enemyClass?: string; onEnemyClass: (v: string | undefined) => void }) {
  const enemy = enemyClass ? CLASS_BY_ID[enemyClass] : undefined;
  const t = Math.min(sim.length, Math.max(0, Math.floor(playhead)));
  const energy = Math.round(sim.energy[t] ?? 0);
  const cp = sim.comboPoints[t] ?? 0;

  return (
    <div className="unit-frames">
      <div className="wf-wrap">
        <span className="cps big" aria-label={`${cp} combo points`}>
          {Array.from({ length: 5 }, (_, i) => (
            <i key={i} className={i < cp ? 'on' : ''} />
          ))}
        </span>
        <div className="wf player">
          <div className="wf-portrait">
            <img src={`${import.meta.env.BASE_URL}portraits/rogue.jpg`} alt="" />
            <span className="wf-level">60</span>
            {sim.combat[t] && (
              <span className="wf-combat" title="In combat" aria-label="In combat">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {[0, 1].map((k) => (
                    <g key={k} transform={k ? 'translate(24 0) scale(-1 1)' : undefined} strokeLinecap="round">
                      <path d="M3.5 3.5L15 15" stroke="#1a1206" strokeWidth="4" />
                      <path d="M3.5 3.5L15 15" stroke="#ece6d2" strokeWidth="2.2" />
                      <path d="M12.6 17.4l4.8-4.8" stroke="#1a1206" strokeWidth="3.4" />
                      <path d="M12.6 17.4l4.8-4.8" stroke="#e0b43c" strokeWidth="1.8" />
                      <path d="M16 16l3.4 3.4" stroke="#1a1206" strokeWidth="3.2" />
                      <path d="M16 16l3.4 3.4" stroke="#8a5a1c" strokeWidth="1.6" />
                      <circle cx="20.2" cy="20.2" r="1.5" fill="#e0b43c" stroke="#1a1206" strokeWidth="0.8" />
                    </g>
                  ))}
                </svg>
              </span>
            )}
          </div>
          <div className="wf-plate">
            <div className="wf-name">You</div>
            <div className="wf-bar hp">
              <div style={{ width: '100%' }} />
              <span className="wf-left">100%</span>
            </div>
            <div className="wf-bar energy" title={`${energy} / ${sim.maxEnergy} energy`}>
              <div style={{ width: `${(energy / sim.maxEnergy) * 100}%` }} />
              <span className="wf-mid">{energy} / {sim.maxEnergy}</span>
            </div>
          </div>
        </div>
        <AuraIcons sim={sim} playhead={playhead} target="self" />
      </div>

      <div className="support-slot"><SupportLink /></div>

      <div className="wf-wrap">
        <EnemyClassSelect value={enemyClass} onChange={onEnemyClass} />
        <div className="wf target">
          <div className="wf-plate">
            <div className="wf-name" style={enemy ? { color: enemy.color } : undefined}>{enemy ? enemy.name : 'Target'}</div>
            <div className="wf-bar hp">
              <div style={{ width: '100%' }} />
              <span className="wf-left">100%</span>
            </div>
            {enemy ? (
              (() => {
                const res = enemy.id === 'warrior' ? { kind: 'rage', value: 0 } : enemy.id === 'rogue' ? { kind: 'energy', value: 100 } : { kind: 'mana', value: 100 };
                return (
                  <div className={`wf-bar ${res.kind}`} title={`${res.value} / 100 ${res.kind}`}>
                    <div style={{ width: `${res.value}%` }} />
                    <span className="wf-mid">{res.value} / 100</span>
                  </div>
                );
              })()
            ) : (
              <div className="wf-bar empty" />
            )}
          </div>
          <div className="wf-portrait enemy">
            {enemy ? <img src={classIcon(enemy.id)} alt={enemy.name} /> : <span aria-hidden="true">?</span>}
            <span className="wf-level">60</span>
          </div>
        </div>
        <AuraIcons sim={sim} playhead={playhead} target="target" />
      </div>
    </div>
  );
}
