import { useState } from 'react';
import type { ResolvedConfig } from '../engine/config';
import type { Ability, AbilityCategory } from '../engine/types';
import { AbilityIcon } from './AbilityIcon';
import { useAbilityTip } from './Tooltip';
import type { DragPayload } from './Timeline';

export const GROUPS: { label: string; cats: AbilityCategory[] }[] = [
  { label: 'Openers', cats: ['opener'] },
  { label: 'Builders', cats: ['builder'] },
  { label: 'Finishers', cats: ['finisher'] },
  { label: 'Utility', cats: ['utility'] },
  { label: 'Cooldowns', cats: ['cooldown'] },
  { label: 'Racials', cats: ['racial'] },
  { label: 'Consumables', cats: ['consumable'] },
];

interface Props {
  resolved: ResolvedConfig;
  setDrag: (d: DragPayload | null) => void;
  onAppend: (abilityId: string) => void;
}

export function AbilityTray({ resolved, setDrag, onAppend }: Props) {
  const [q, setQ] = useState('');
  const match = (a: Ability) => a.name.toLowerCase().includes(q.trim().toLowerCase());

  return (
    <aside className="tray" aria-label="Ability tray">
      <h2>Ability tray</h2>
      <label className="sr-only" htmlFor="tray-search">Search abilities</label>
      <input id="tray-search" className="input" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="hint">Drag onto the timeline, or click to add after the last cast.</p>
      {GROUPS.map((g) => {
        const items = resolved.available.filter((a) => g.cats.includes(a.category) && match(a));
        if (!items.length) return null;
        return (
          <section key={g.label}>
            <h3>{g.label}</h3>
            <div className="tray-grid">
              {items.map((a) => (
                <TrayItem key={a.id} a={a} setDrag={setDrag} onAppend={onAppend} />
              ))}
            </div>
          </section>
        );
      })}
      <LockedGroup label="Needs a talent" items={resolved.locked.filter((a) => !a.requiresRace && match(a))} />
      <LockedGroup label="Other races' racials" items={resolved.locked.filter((a) => a.requiresRace && match(a))} />
    </aside>
  );
}

function LockedGroup({ label, items }: { label: string; items: Ability[] }) {
  if (!items.length) return null;
  return (
    <section>
      <h3>{label}</h3>
      <div className="tray-grid">
        {items.map((a) => (
          <TrayItem key={a.id} a={a} locked />
        ))}
      </div>
    </section>
  );
}

function TrayItem({ a, locked, setDrag, onAppend }: { a: Ability; locked?: boolean; setDrag?: Props['setDrag']; onAppend?: Props['onAppend'] }) {
  const tip = useAbilityTip(a.id);
  return (
    <button
      type="button"
      className={`tray-item ${locked ? 'locked' : ''}`}
      draggable={!locked}
      aria-disabled={locked}
      onDragStart={(e) => {
        tip.onDragStart();
        e.dataTransfer.setData('text/plain', a.name);
        e.dataTransfer.effectAllowed = 'copy';
        setDrag?.({ kind: 'new', abilityId: a.id });
      }}
      onDragEnd={() => setDrag?.(null)}
      onClick={() => !locked && onAppend?.(a.id)}
      onMouseEnter={tip.onMouseEnter}
      onMouseLeave={tip.onMouseLeave}
      onFocus={tip.onFocus}
      onBlur={tip.onBlur}
    >
      <AbilityIcon ability={a} size={38} />
      <span className="tray-name">{a.name}</span>
      <span className="tray-cost">{a.cost > 0 ? a.cost : a.onGcd ? '0' : 'off-GCD'}</span>
    </button>
  );
}
