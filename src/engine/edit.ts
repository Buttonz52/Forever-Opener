import type { ResolvedConfig } from './config';
import type { PlanItem, SimResult } from './types';

/**
 * Add an ability to the plan, or move one already in it (same uid). A global-cooldown ability dropped on top of
 * another one takes its place,
 * and the one it landed on moves 1 GCD later; any GCD casts that would then overlap are pushed along too.
 */
export function insertCast(plan: PlanItem[], sim: SimResult, rc: ResolvedConfig, item: PlanItem): PlanItem[] {
  const gcd = rc.gcdDs;
  plan = plan.filter((x) => x.uid !== item.uid); // moving: take it out first
  if (!rc.abilities[item.abilityId]?.onGcd) return [...plan, item];

  const gcdCasts = sim.casts
    .filter((c) => c.uid !== item.uid && !c.invalid && rc.abilities[c.abilityId]?.onGcd)
    .sort((a, b) => a.at - b.at);
  const hitIndex = gcdCasts.findIndex((c) => item.requestedAt >= c.at && item.requestedAt < c.at + gcd);
  if (hitIndex < 0) return [...plan, item];

  const hit = gcdCasts[hitIndex];
  const moved = new Map<string, number>();
  let free = hit.at + gcd;
  for (const c of gcdCasts.slice(hitIndex)) {
    if (c.at >= free) break;
    moved.set(c.uid, free);
    free += gcd;
  }
  return [
    ...plan.map((x) => (moved.has(x.uid) ? { ...x, requestedAt: moved.get(x.uid)! } : x)),
    { ...item, requestedAt: hit.at },
  ];
}
