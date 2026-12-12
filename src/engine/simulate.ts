import type { Ability, AuraInstance, AuraSpec, CastResult, DelayReason, PlanItem, SimResult } from './types';
import { auraDuration, type ResolvedConfig } from './config';

const EPS = 1e-9;
/** Give up waiting for energy after this many deciseconds (60 s). */
const MAX_WAIT_DS = 600;
export const MAX_COMBO_POINTS = 5;

export interface SimOptions {
  /** Minimum timeline length in deciseconds. */
  minLength?: number;
  /** Extra time shown after the last cast, in deciseconds. */
  tail?: number;
}

/**
 * Plays the plan as a sequence of key presses, in the order they were placed
 * (by requested time, ties keep insertion order). Each press happens at the
 * first decisecond ≥ its requested time when:
 *   • every earlier press has happened,
 *   • the global cooldown is over (for abilities on the GCD),
 *   • the ability's own cooldown is over, and
 *   • the player has enough energy.
 * Presses that can never work (no stealth, no combo points, cost above max
 * energy, locked talent…) are flagged invalid and skipped.
 */
export function simulate(plan: PlanItem[], rc: ResolvedConfig, opts: SimOptions = {}): SimResult {
  const minLength = opts.minLength ?? 120;
  const tail = opts.tail ?? 30;
  const available = new Set(rc.available.map((a) => a.id));

  const order = plan
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.requestedAt - b.p.requestedAt || a.i - b.i)
    .map((x) => x.p);

  const energy: number[] = [rc.startEnergy];
  const comboPoints: number[] = [0];
  const stealth: boolean[] = [rc.startStealthed];
  const auras: AuraInstance[] = [];
  const casts: CastResult[] = [];

  let t = 0;
  let e = rc.startEnergy;
  let cp = 0;
  let stealthed = rc.startStealthed;
  let gcdFreeAt = 0;
  const cdReady: Record<string, number> = {};

  const specOf = (a: AuraInstance) => rc.abilities[a.sourceAbility]?.auras?.find((s) => s.id === a.auraId);
  const regenMultAt = (tick: number) => {
    let m = 1;
    for (const a of auras) {
      if (a.target !== 'self' || tick < a.start || tick >= a.end) continue;
      const spec = specOf(a);
      if (spec?.regenMultiplier) m *= spec.regenMultiplier;
    }
    return m;
  };

  const affects = (spec: AuraSpec, ab: Ability) =>
    spec.costAffects === 'finishers' ? !!ab.finisher : !!spec.costAffects?.includes(ab.id);
  /** Self buffs active at a tick that change this ability's cost (Eureka!, Boot Knife). */
  const costAuras = (ab: Ability, tick: number) =>
    auras.filter((a) => {
      if (a.target !== 'self' || tick < a.start || tick >= a.end) return false;
      const spec = specOf(a);
      return !!spec && (spec.costMultiplier !== undefined || spec.costDelta !== undefined) && affects(spec, ab);
    });
  /** A buff letting this ability skip its Stealth requirement (Ghostly Strike), if one is up. */
  const stealthBypass = (ab: Ability, tick: number) =>
    auras.find((a) => a.target === 'self' && tick >= a.start && tick < a.end && !!specOf(a)?.allowsWithoutStealth?.includes(ab.id));
  /** Energy cost at a tick after those buffs. Percentages round down. */
  const costAt = (ab: Ability, tick: number) => {
    let m = 1;
    let d = 0;
    for (const a of costAuras(ab, tick)) {
      const spec = specOf(a)!;
      m *= spec.costMultiplier ?? 1;
      d += spec.costDelta ?? 0;
    }
    return Math.max(0, (m === 1 ? ab.cost : Math.floor(ab.cost * m)) + d);
  };

  /** Premeditation: points that vanish unless added to or spent in time. */
  let cpExpiry: { at: number; aura: AuraInstance } | null = null;

  const step = () => {
    e = Math.min(rc.maxEnergy, e + rc.regenPerDs * regenMultAt(t));
    t += 1;
    if (cpExpiry && t >= cpExpiry.at) {
      cp = 0;
      cpExpiry = null;
    }
    energy[t] = e;
    comboPoints[t] = cp;
    stealth[t] = stealthed;
  };
  const advanceTo = (to: number) => {
    while (t < to) step();
  };

  for (const item of order) {
    const ab = rc.abilities[item.abilityId];
    const base = { uid: item.uid, abilityId: item.abilityId, requestedAt: item.requestedAt };
    const invalid = (reason: string, at: number): CastResult => ({
      ...base, at, delay: at - item.requestedAt, delayReasons: [], readyAt: at, energyAtReady: e, energyBefore: e, energyAfter: e, cpBefore: cp, cpAfter: cp, cpSpent: 0, invalid: reason,
    });

    if (!ab) {
      casts.push(invalid('Unknown ability', Math.max(t, item.requestedAt)));
      continue;
    }

    const reasons: DelayReason[] = [];
    let at = Math.max(item.requestedAt, t);
    if (t > item.requestedAt) reasons.push('order');
    if (ab.onGcd && gcdFreeAt > at) {
      at = gcdFreeAt;
      reasons.push('gcd');
    }
    if ((cdReady[ab.id] ?? 0) > at) {
      at = cdReady[ab.id];
      reasons.push('cooldown');
    }
    advanceTo(at);

    if (!available.has(ab.id)) {
      casts.push(invalid(ab.requiresRace ? `${ab.name} is a racial for another race` : `Requires the ${ab.name} talent`, at));
      continue;
    }
    if (ab.requiresStealth && !stealthed && !stealthBypass(ab, t)) { casts.push(invalid('Requires Stealth — you are not stealthed here', at)); continue; }
    if (ab.finisher && cp === 0) { casts.push(invalid('Finishing move needs at least 1 combo point', at)); continue; }
    if (ab.cost > rc.maxEnergy) { casts.push(invalid(`Costs ${ab.cost} energy but your maximum is ${rc.maxEnergy}`, at)); continue; }

    const readyAt = at;
    const energyAtReady = e;
    if (e + EPS < costAt(ab, t)) {
      const giveUp = t + MAX_WAIT_DS;
      while (e + EPS < costAt(ab, t) && t < giveUp) step();
      if (e + EPS < costAt(ab, t)) { casts.push(invalid('Never regenerates enough energy', t)); continue; }
      reasons.push('energy');
      at = t;
    }

    // waiting for energy can outlast the Ghostly Strike window
    let bypass: AuraInstance | undefined;
    if (ab.requiresStealth && !stealthed) {
      bypass = stealthBypass(ab, t);
      if (!bypass) { casts.push(invalid('Not stealthed — the Ghostly Strike window ran out while waiting for energy', t)); continue; }
    }

    // ── Cast ──
    const energyBefore = e;
    const cpBefore = cp;
    e -= costAt(ab, t);
    // buffs like Boot Knife ("your next finisher") are used up by this cast
    for (const a of costAuras(ab, t)) if (specOf(a)!.consumedOnUse) a.end = t;
    if (bypass) bypass.end = t;
    if (ab.energyGain) e = Math.min(rc.maxEnergy, e + ab.energyGain);
    // adding to or spending the points keeps them
    if (cpExpiry && (ab.finisher || ab.comboPoints)) {
      cpExpiry.aura.end = t;
      cpExpiry = null;
    }
    const cpSpent = ab.finisher ? cp : 0;
    if (ab.finisher) cp = 0;
    cp = Math.min(MAX_COMBO_POINTS, cp + (ab.comboPoints ?? 0));
    if (ab.entersStealth) stealthed = true;
    else if (ab.breaksStealth !== false) stealthed = false;

    for (const spec of ab.auras ?? []) {
      const dur = Math.round(auraDuration(spec, cpSpent) * 10);
      for (const a of auras) {
        if (a.auraId === spec.id && a.target === spec.target && a.end > at) a.end = at; // refresh
      }
      auras.push({
        key: `${item.uid}:${spec.id}`, auraId: spec.id, name: spec.name, target: spec.target, category: spec.category,
        start: at, end: at + dur, sourceUid: item.uid, sourceAbility: ab.id,
      });
    }

    if (ab.comboPointsExpire) {
      const aura: AuraInstance = {
        key: `${item.uid}:cp-expiry`, auraId: 'cp-expiry', name: `${ab.name} points`, target: 'target', category: 'other',
        start: t, end: t + Math.round(ab.comboPointsExpire * 10), sourceUid: item.uid, sourceAbility: ab.id,
      };
      auras.push(aura);
      cpExpiry = { at: aura.end, aura };
    }

    if (ab.resetsCooldowns) for (const k of Object.keys(cdReady)) delete cdReady[k];
    if (ab.onGcd) gcdFreeAt = at + rc.gcdDs;
    if (ab.cooldown > 0) cdReady[ab.id] = at + Math.round(ab.cooldown * 10);

    energy[t] = e;
    comboPoints[t] = cp;
    stealth[t] = stealthed;

    casts.push({
      ...base, at, delay: at - item.requestedAt, delayReasons: reasons, readyAt, energyAtReady,
      energyBefore, energyAfter: e, cpBefore, cpAfter: cp, cpSpent,
    });
  }

  const lastCast = casts.reduce((m, c) => Math.max(m, c.at), 0);
  const length = Math.max(minLength, lastCast + tail);
  advanceTo(length);

  return { casts, auras, energy, comboPoints, stealth, length, maxEnergy: rc.maxEnergy };
}

/** Where would this ability land if dropped at `requestedAt`? Used for the drag preview. */
export function previewDrop(plan: PlanItem[], rc: ResolvedConfig, abilityId: string, requestedAt: number, replaceUid?: string): CastResult | undefined {
  const uid = '__preview__';
  const next = plan.filter((p) => p.uid !== replaceUid).concat({ uid, abilityId, requestedAt });
  return simulate(next, rc).casts.find((c) => c.uid === uid);
}
