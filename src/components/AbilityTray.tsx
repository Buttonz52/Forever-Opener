import { useState } from 'react';
import type { ResolvedConfig } from '../engine/config';
import type { Ability, AbilityCategory } from '../engine/types';
import { AbilityIcon } from './AbilityIcon';
import { useAbilityTip } from './Tooltip';
import type { DragPayload } from './Timeline';

/** The tray ability under the mouse, so pressing a number key binds it. */
export const hoveredTrayAbility: { id: string | null } = { id: null };

export const GROUPS: { label: string; cats: AbilityCategory[] }[] = [
  { label: 'Openers', cats: ['opener'] },
  { label: 'Builders', cats: ['builder'] },
  { label: 'Finishers', cats: ['finisher'] },
  { label: 'Utility', cats: ['utility'] },
  { label: 'Cooldowns', cats: ['cooldown'] },
  { label: 'Racials', cats: ['racial'] },
];

interface Props {
  resolved: ResolvedConfig;
  setDrag: (d: DragPayload | null) => void;
  onAppend: (abilityId: string) => void;
  /** Ability id → the number key it's bound to. */
  keyOf?: Record<string, string>;
}

export function AbilityTray({ resolved, setDrag, onAppend, keyOf = {} }: Props) {
  const [q, setQ] = useState('');
  const match = (a: Ability) => a.name.toLowerCase().includes(q.trim().toLowerCase());

  return (
    <aside className="tray" aria-label="Ability tray">
      <h2>Ability tray</h2>
      <label className="sr-only" htmlFor="tray-search">Search abilities</label>
      <input id="tray-search" className="input" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
      <p className="hint">Drag onto the timeline, click, or press its number key to add after the last cast. Hover an ability and press a number to change its key.</p>
      {GROUPS.map((g) => {
        const items = resolved.available.filter((a) => g.cats.includes(a.category) && match(a));
        if (!items.length) return null;
        return (
          <section key={g.label}>
            <h3>{g.label}</h3>
            <div className="tray-grid">
              {items.map((a) => (
                <TrayItem key={a.id} a={a} setDrag={setDrag} onAppend={onAppend} hotkey={keyOf[a.id]} />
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

function TrayItem({ a, locked, setDrag, onAppend, hotkey }: { a: Ability; locked?: boolean; setDrag?: Props['setDrag']; onAppend?: Props['onAppend']; hotkey?: string }) {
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
      onMouseEnter={(e) => { if (!locked) hoveredTrayAbility.id = a.id; tip.onMouseEnter(e); }}
      onMouseLeave={() => { if (hoveredTrayAbility.id === a.id) hoveredTrayAbility.id = null; tip.onMouseLeave(); }}
      onFocus={tip.onFocus}
      onBlur={tip.onBlur}
    >
      {hotkey && <span className="tray-key" aria-label={`Key ${hotkey}`}>{hotkey}</span>}
      <AbilityIcon ability={a} size={38} />
      <span className="tray-name">{a.name}</span>
      <span className="tray-cost">{a.cost > 0 ? a.cost : a.onGcd ? '0' : 'off-GCD'}</span>
    </button>
  );
}
