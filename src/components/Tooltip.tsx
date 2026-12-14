import { RACE_BY_ID } from '../data/races';
import { createContext, useCallback, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import type { ResolvedConfig } from '../engine/config';
import { auraDuration } from '../engine/config';
import { ABILITY_BY_ID } from '../data/abilities';
import type { CastResult } from '../engine/types';

interface TipState {
  abilityId: string;
  x: number;
  y: number;
  cast?: CastResult;
  /** The element showing it; the tooltip goes when that element is removed. */
  owner?: string;
}

const Ctx = createContext<{ show: (t: TipState) => void; hide: () => void; hideOwner: (owner: string) => void }>({ show: () => {}, hide: () => {}, hideOwner: () => {} });

export const useTooltip = () => useContext(Ctx);

/** Handlers to spread on any element that should show an ability tooltip on hover/focus. */
export function useAbilityTip(abilityId: string, cast?: CastResult) {
  const { show, hide, hideOwner } = useTooltip();
  const owner = useId();
  // a removed cast takes its tooltip with it
  useEffect(() => () => hideOwner(owner), [hideOwner, owner]);
  const at = (el: Element) => {
    const r = el.getBoundingClientRect();
    show({ abilityId, x: r.right + 10, y: r.top, cast, owner });
  };
  return {
    onMouseEnter: (e: React.MouseEvent) => at(e.currentTarget),
    onFocus: (e: React.FocusEvent) => at(e.currentTarget),
    onMouseLeave: hide,
    onBlur: hide,
    onDragStart: hide,
  };
}

const fmtCd = (s: number) => (s >= 60 ? `${+(s / 60).toFixed(1)} min cooldown` : `${s} sec cooldown`);

export function TooltipProvider({ resolved, children }: { resolved: ResolvedConfig; children: ReactNode }) {
  const [tip, setTip] = useState<TipState | null>(null);
  const show = useCallback((t: TipState) => setTip(t), []);
  const hide = useCallback(() => setTip(null), []);
  const hideOwner = useCallback((owner: string) => setTip((t) => (t?.owner === owner ? null : t)), []);

  const ab = tip ? resolved.abilities[tip.abilityId] : undefined;
  const base = tip ? ABILITY_BY_ID[tip.abilityId] : undefined;
  const changes: string[] = [];
  if (ab && base) {
    if (ab.cost !== base.cost) changes.push(`Energy cost ${base.cost} → ${ab.cost}`);
    if (ab.cooldown !== base.cooldown) changes.push(`Cooldown ${base.cooldown}s → ${ab.cooldown}s`);
    if ((ab.energyGain ?? 0) !== (base.energyGain ?? 0)) changes.push(`Energy generated ${base.energyGain ?? 0} → ${ab.energyGain ?? 0}`);
    if (!ab.finisher && (ab.comboPoints ?? 0) !== (base.comboPoints ?? 0)) changes.push(`Combo points ${base.comboPoints ?? 0} → ${ab.comboPoints ?? 0}`);
    ab.auras?.slice(base.auras?.length ?? 0).forEach((a) => changes.push(`Also: ${a.name}${a.note ? ` (${a.note.toLowerCase()})` : ` for ${a.duration}s`}`));
    ab.auras?.forEach((a, i) => {
      const b = base.auras?.[i];
      if (b && (auraDuration(a, 5) !== auraDuration(b, 5) || a.duration !== b.duration)) {
        changes.push(a.perComboPoint !== undefined || a.durationByCp ? `${a.name} at 5 CP: ${auraDuration(b, 5)}s → ${auraDuration(a, 5)}s` : `${a.name}: ${b.duration}s → ${a.duration}s`);
      }
    });
  }

  // keep on screen
  const left = tip ? Math.min(tip.x, window.innerWidth - 340) : 0;
  const top = tip ? Math.min(Math.max(8, tip.y), window.innerHeight - 260) : 0;

  return (
    <Ctx.Provider value={{ show, hide, hideOwner }}>
      {children}
      {tip && ab && (
        <div className="wow-tip" style={{ left, top }} role="tooltip">
          <div className="tip-name">{ab.name}</div>
          <div className="tip-row">
            <span>{ab.cost > 0 ? `${ab.cost} Energy` : ''}</span>
            <span>{ab.tooltip.range}</span>
          </div>
          <div className="tip-row">
            <span>{ab.tooltip.castTime ?? 'Instant'}</span>
            <span>{ab.cooldown > 0 ? fmtCd(ab.cooldown) : ''}</span>
          </div>
          {ab.requiresRace && <div className={resolved.available.some((a) => a.id === ab.id) ? 'tip-meta' : 'tip-red'}>Racial: {RACE_BY_ID[ab.requiresRace]?.name ?? ab.requiresRace}</div>}
          {ab.requiresTalent && !resolved.available.some((a) => a.id === ab.id) && <div className="tip-red">Requires talent</div>}
          <div className="tip-desc">{ab.tooltip.text}</div>
          {!ab.onGcd && <div className="tip-meta">Not on the global cooldown</div>}
          {ab.plannerTip && <div className="tip-advice">{ab.plannerTip}</div>}
          {changes.length > 0 && (
            <div className="tip-mods">
              {changes.map((c) => (
                <div key={c}>{c}</div>
              ))}
            </div>
          )}
          {tip.cast && (
            <div className="tip-meta">
              {tip.cast.invalid ? (
                <span className="tip-red">{tip.cast.invalid}</span>
              ) : (
                <>
                  Cast at {(tip.cast.at / 10).toFixed(1)}s · energy {Math.round(tip.cast.energyBefore)} → {Math.round(tip.cast.energyAfter)}
                  {tip.cast.cpSpent > 0 && ` · spends ${tip.cast.cpSpent} CP`}
                  {tip.cast.poised && <span className="tip-green"> · Poised −{resolved.poisedDiscount} energy</span>}
                  {tip.cast.delay > 0 && ` · waited ${(tip.cast.delay / 10).toFixed(1)}s (${tip.cast.delayReasons.join(', ')})`}
                </>
              )}
            </div>
          )}
          {!ab.verified && <div className="tip-meta">Placeholder data</div>}
        </div>
      )}
    </Ctx.Provider>
  );
}
