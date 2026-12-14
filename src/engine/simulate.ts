import type { Ability, AuraInstance, AuraSpec, CastResult, DelayReason, PlanItem, SimResult } from './types';
import { auraDuration, type ResolvedConfig } from './config';

const EPS = 1e-9;
/** Give up waiting for energy after this many deciseconds (60 s). */
const MAX_WAIT_DS = 600;
export const MAX_COMBO_POINTS = 5;
/** You drop out of combat 5–6 s after your last action against the target; we use 6 s to be safe. */
export const COMBAT_DROP_DS = 60;
/** Diminishing returns reset this long after the last effect in the category ends. */
export const DR_RESET_DS = 200;
/** Duration multiplier per DR step: full, half, quarter, immune. */
export const DR_MULT = [1, 0.5, 0.25, 0];
/** Stealth's cooldown starts when stealth breaks. */
const STEALTH_ID = 'stealth';

/** Does casting this put you (and keep you) in combat? */
export const entersCombat = (ab: Ability) =>
  ab.entersCombat ?? (ab.tooltip.range !== 'Self' && ab.breaksStealth !== false && !ab.entersStealth);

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
  /** Every hostile action and every Vanish, with its place in the cast sequence (casts happen in time order). */
  const hostile: { at: number; order: number }[] = [];
  const dropped: { at: number; order: number }[] = [];
  /** Each aura's spec, looked up once when the aura is created. */
  const specs = new Map<AuraInstance, AuraSpec | undefined>();
  /** Self auras that change energy regen (Adrenaline Rush). */
  const regenAuras: AuraInstance[] = [];
  /** Set when anything that applyBreaks reads has changed since it last ran. */
  let breaksDirty = false;
  /** Damage on the target: casts that hit, by cast order (bleed ticks are added at the end). */
  const hits: { at: number; order: number; by: string }[] = [];
  const auraOrder = new Map<AuraInstance, number>();

  /**
   * In combat: within 6 s of a hostile action, unless you Vanished since.
   * Ticking bleeds do not keep you in combat.
   */
  /**
   * Bleed ticks (first one a full interval after it lands), then damage breaks Sap, Gouge and Blind.
   * Safe to run again as more casts happen: it only ever shortens effects.
   */
  const applyBreaks = () => {
    const all = [...hits];
    for (const a of auras) {
      const every = specOf(a)?.tickEvery;
      if (!every) continue;
      const step = Math.round(every * 10);
      a.ticks = [];
      for (let k = a.start + step; k <= a.end; k += step) a.ticks.push(k);
      for (const k of a.ticks) all.push({ at: k, order: Infinity, by: `${a.name} tick` });
    }
    all.sort((x, y) => x.at - y.at || x.order - y.order);
    for (const a of auras) {
      if (!specOf(a)?.breaksOnDamage) continue;
      const mine = auraOrder.get(a) ?? 0;
      const hit = all.find((h) => h.at < a.end && (h.at > a.start || (h.at === a.start && h.order > mine)));
      if (hit) {
        a.end = hit.at;
        a.brokenBy = hit.by;
      }
    }
  };
  /** DR step for an effect in this category landing at `tick`, from the earlier ones. */
  const drStep = (cat: string, tick: number) => {
    // earlier effects may have been cut short by damage, which starts their reset sooner
    if (breaksDirty) {
      applyBreaks();
      breaksDirty = false;
    }
    let step = -1;
    let lastEnd = -Infinity;
    for (const a of auras) {
      if (a.target !== 'target' || specOf(a)?.drCategory !== cat) continue;
      step = a.start >= lastEnd + DR_RESET_DS ? 0 : Math.min(3, step + 1);
      lastEnd = Math.max(lastEnd, a.end);
    }
    return tick >= lastEnd + DR_RESET_DS ? 0 : Math.min(3, step + 1);
  };

  /** Hostile actions still keeping you in combat at `tick`: not yet expired, and no Vanish cast after them. */
  const combatSources = (tick: number) =>
    hostile.filter((h) => tick >= h.at && tick < h.at + COMBAT_DROP_DS && !dropped.some((v) => v.order > h.order && v.at <= tick));
  const inCombatAt = (tick: number) => combatSources(tick).length > 0;

  const specOf = (a: AuraInstance) => specs.get(a);
  const regenMultAt = (tick: number) => {
    let m = 1;
    for (const a of regenAuras) if (tick >= a.start && tick < a.end) m *= specOf(a)!.regenMultiplier!;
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
    return Math.max(0, (m === 1 ? ab.cost : Math.floor(ab.cost * m)) + d - (poisedFor(ab, tick) ? rc.poisedDiscount : 0));
  };
  /** Poised applies to an ability that costs energy, cast out of combat at max energy. */
  function poisedFor(ab: Ability, tick: number) {
    return rc.poised !== false && ab.cost > 0 && e >= rc.maxEnergy - EPS && !inCombatAt(tick);
  }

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
    if (ab.requiresOutOfCombat && inCombatAt(t)) {
      const left = (Math.max(...combatSources(t).map((h) => h.at + COMBAT_DROP_DS)) - t) / 10;
      casts.push(invalid(`Can't use ${ab.name} in combat — you leave combat about ${left.toFixed(1)}s later`, at));
      continue;
    }
    if (ab.requiresOutOfCombat && ab.entersStealth && stealthed) { casts.push(invalid('Already stealthed', at)); continue; }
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
    breaksDirty = true; // this cast can add damage or change when effects end
    const energyBefore = e;
    const cpBefore = cp;
    const poised = poisedFor(ab, t);
    e -= costAt(ab, t);
    // buffs like Boot Knife ("your next finisher") are used up by this cast
    for (const a of costAuras(ab, t)) if (specOf(a)!.consumedOnUse) a.end = t;
    // Seal Fate 3/3: Cold Blood guarantees the crit, and a crit on a builder adds a point
    const guaranteedCrit = auras.some((a) => a.target === 'self' && t >= a.start && t < a.end && specOf(a)?.consumedBy?.includes(ab.id));
    const sealFatePoint = rc.coldBloodBonusComboPoint && guaranteedCrit && !ab.finisher && (ab.comboPoints ?? 0) > 0 ? 1 : 0;
    // buffs like Cold Blood are used up by the next ability they affect
    for (const a of auras) if (a.target === 'self' && t >= a.start && t < a.end && specOf(a)?.consumedBy?.includes(ab.id)) a.end = t;
    if (bypass) bypass.end = t;
    if (ab.energyGain) e = Math.min(rc.maxEnergy, e + ab.energyGain);
    // adding to or spending the points keeps them
    if (cpExpiry && (ab.finisher || ab.comboPoints)) {
      cpExpiry.aura.end = t;
      cpExpiry = null;
    }
    const cpSpent = ab.finisher ? cp : 0;
    if (ab.finisher) cp = 0;
    cp = Math.min(MAX_COMBO_POINTS, cp + (ab.comboPoints ?? 0) + sealFatePoint);
    // Relentless Strikes 5/5 is only certain (20% per point) when all 5 points are spent
    if (ab.finisher && cpSpent === MAX_COMBO_POINTS && rc.finisherEnergyAtFive) e = Math.min(rc.maxEnergy, e + rc.finisherEnergyAtFive);
    if (ab.refundAtFive && cpSpent === MAX_COMBO_POINTS) cp = Math.min(MAX_COMBO_POINTS, cp + ab.refundAtFive);
    const wasStealthed = stealthed;
    if (ab.entersStealth) stealthed = true;
    else if (ab.breaksStealth !== false) stealthed = false;
    if (wasStealthed && !stealthed) cdReady[STEALTH_ID] = Math.max(cdReady[STEALTH_ID] ?? 0, t + Math.round((rc.abilities[STEALTH_ID]?.cooldown ?? 10) * 10));
    if (entersCombat(ab)) hostile.push({ at: t, order: casts.length });
    if (ab.leavesCombat) dropped.push({ at: t, order: casts.length });
    if (ab.dealsDamage) hits.push({ at: t, order: casts.length, by: ab.name });

    for (const spec of ab.auras ?? []) {
      const dr = spec.target === 'target' && spec.drCategory ? drStep(spec.drCategory, at) : undefined;
      const dur = Math.round(auraDuration(spec, cpSpent) * 10 * DR_MULT[dr ?? 0]);
      for (const a of auras) {
        // refresh: the old one ends here (remembering when it would have run out) and the new one starts in full
        if (a.auraId === spec.id && a.target === spec.target && a.end > at) {
          a.fullEnd = a.end;
          a.end = at;
        }
      }
      const inst: AuraInstance = {
        key: `${item.uid}:${spec.id}`, auraId: spec.id, name: spec.name, target: spec.target, category: spec.category,
        start: at, end: at + dur, sourceUid: item.uid, sourceAbility: ab.id, ...(dr ? { dr } : {}),
      };
      auras.push(inst);
      specs.set(inst, spec);
      if (spec.target === 'self' && spec.regenMultiplier) regenAuras.push(inst);
      auraOrder.set(inst, casts.length);
      breaksDirty = true;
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
    if (ab.cooldown > 0 && ab.id !== STEALTH_ID) cdReady[ab.id] = at + Math.round(ab.cooldown * 10);

    energy[t] = e;
    comboPoints[t] = cp;
    stealth[t] = stealthed;

    casts.push({
      ...base, at, delay: at - item.requestedAt, delayReasons: reasons, readyAt, energyAtReady,
      energyBefore, energyAfter: e, cpBefore, cpAfter: cp, cpSpent, ...(poised ? { poised } : {}),
    });
  }

  const lastCast = casts.reduce((m, c) => Math.max(m, c.at), 0);
  const length = Math.max(minLength, lastCast + tail);
  advanceTo(length);

  applyBreaks();

  const combat: boolean[] = [];
  const poisedUp: boolean[] = [];
  for (let i = 0; i <= length; i++) {
    combat[i] = inCombatAt(i);
    poisedUp[i] = !combat[i] && energy[i] >= rc.maxEnergy - EPS;
  }
  return { casts, auras, energy, comboPoints, stealth, combat, poised: poisedUp, poisedDiscount: rc.poisedDiscount, length, maxEnergy: rc.maxEnergy };
}

/** Where would this ability land if dropped at `requestedAt`? Used for the drag preview. */
export function previewDrop(plan: PlanItem[], rc: ResolvedConfig, abilityId: string, requestedAt: number, replaceUid?: string): CastResult | undefined {
  const uid = '__preview__';
  const next = plan.filter((p) => p.uid !== replaceUid).concat({ uid, abilityId, requestedAt });
  return simulate(next, rc).casts.find((c) => c.uid === uid);
}
