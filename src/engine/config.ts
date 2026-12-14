import type { Ability, AuraSpec, Modifier } from './types';
/** Poised: out of combat at max energy, your next ability costs this much less. */
export const POISED_BASE = 10;
import { ABILITIES } from '../data/abilities';
import { TALENT_BY_ID } from '../data/talents';
import { RACE_BY_ID } from '../data/races';

/** Fixed for every rogue: 100 base max energy, 1 energy every 0.1 s. */
export const BASE_MAX_ENERGY = 100;
export const REGEN_PER_SECOND = 10;
/** Rogue global cooldown, fixed. */
export const GCD_SECONDS = 1;

/** Everything outside the timeline itself that changes the maths. */
export interface PlayerConfig {
  race: string;
  /** 'max' or a fixed number. */
  startingEnergy: 'max' | number;
  startStealthed: boolean;
  /** talentId → rank */
  talents: Record<string, number>;
}

export const DEFAULT_CONFIG: PlayerConfig = {
  race: 'human',
  startingEnergy: 'max',
  startStealthed: true,
  talents: {},
};

export interface ResolvedConfig {
  abilities: Record<string, Ability>;
  /** Abilities usable with this config (talent-gated ones removed). */
  available: Ability[];
  locked: Ability[];
  maxEnergy: number;
  regenPerDs: number;
  gcdDs: number;
  startEnergy: number;
  startStealthed: boolean;
  modifiers: Modifier[];
  /** The Poised passive (every rogue has it; tests switch it off to isolate other rules). */
  poised?: boolean;
  /** Energy Poised takes off (10, more with Composure). */
  poisedDiscount: number;
  /** Energy a 5-point finisher restores (Relentless Strikes 5/5), else 0. */
  finisherEnergyAtFive: number;
  /** Seal Fate 3/3: Cold Blood on a builder adds a combo point. */
  coldBloodBonusComboPoint: boolean;
}

/** Settings saved on the Advanced page: everything except talents. */
export type AdvancedSettings = Omit<PlayerConfig, 'talents'>;

/** Keep only known keys (drops settings from older versions: baseMaxEnergy, gcd, customModifiers…). */
export function cleanConfig(c: Partial<PlayerConfig> | undefined): PlayerConfig {
  const d = DEFAULT_CONFIG;
  return {
    race: c?.race ?? d.race,
    startingEnergy: c?.startingEnergy ?? d.startingEnergy,
    startStealthed: c?.startStealthed ?? d.startStealthed,
    talents: c?.talents ?? d.talents,
  };
}

export function collectModifiers(cfg: PlayerConfig): Modifier[] {
  const mods: Modifier[] = [];
  mods.push(...(RACE_BY_ID[cfg.race]?.modifiers ?? []));
  for (const [id, rank] of Object.entries(cfg.talents)) {
    const t = TALENT_BY_ID[id];
    if (t && rank > 0) mods.push(...t.modifiers(Math.min(rank, t.maxRank)));
  }
  return mods;
}

function applyAura(a: AuraSpec, mods: Modifier[]): AuraSpec {
  let delta = 0;
  let mult = 1;
  for (const m of mods) {
    if (m.type === 'auraDuration' && m.aura === a.id) {
      delta += m.delta ?? 0;
      mult *= m.multiplier ?? 1;
    }
  }
  if (delta === 0 && mult === 1) return a;
  const scale = (d: number) => Math.round((d * mult + delta) * 10) / 10;
  if (a.durationByCp || a.perComboPoint !== undefined) {
    // Finisher: bake the per-CP table so multipliers apply to every row.
    const table = [1, 2, 3, 4, 5].map((cp) => auraDuration(a, cp));
    return { ...a, duration: scale(a.duration), durationByCp: table.map(scale) };
  }
  return { ...a, duration: scale(a.duration) };
}

export function resolveConfig(cfg: PlayerConfig, base: Ability[] = ABILITIES): ResolvedConfig {
  const mods = collectModifiers(cfg);
  const unlocked = new Set(mods.filter((m) => m.type === 'unlock').map((m) => (m as { ability: string }).ability));

  const abilities: Record<string, Ability> = {};
  for (const a of base) {
    let cost = a.cost;
    let cooldown = a.cooldown;
    let cp = a.comboPoints ?? 0;
    let gain = a.energyGain ?? 0;
    let costMult = 1;
    let cdMult = 1;
    let refund = a.refundAtFive ?? 0;
    const extraAuras: AuraSpec[] = [];
    for (const m of mods) {
      if (m.type === 'energyGain' && m.ability === a.id) gain += m.delta;
      if (m.type === 'addAura' && m.ability === a.id) extraAuras.push(m.aura);
      if (m.type === 'cost' && m.ability === a.id) cost += m.delta;
      if (m.type === 'cooldown' && m.ability === a.id) cooldown += m.delta;
      if (m.type === 'comboPoints' && m.ability === a.id) cp += m.delta;
      if (m.type === 'costMultiplier' && m.ability === a.id) costMult *= m.value;
      if (m.type === 'cooldownMultiplier' && m.ability === a.id) cdMult *= m.value;
      if (m.type === 'refundAtFive' && m.ability === a.id) refund += m.delta;
    }
    // percentages round down, after flat changes
    cost = Math.floor(cost * costMult);
    cooldown = Math.round(cooldown * cdMult * 10) / 10;
    abilities[a.id] = {
      ...a,
      cost: Math.max(0, cost),
      cooldown: Math.max(0, cooldown),
      comboPoints: cp || undefined,
      energyGain: gain || undefined,
      refundAtFive: refund || undefined,
      auras: a.auras || extraAuras.length ? [...(a.auras ?? []), ...extraAuras].map((x) => applyAura(x, mods)) : undefined,
    };
  }

  let maxEnergy = BASE_MAX_ENERGY;
  let mult = 1;
  let regenMult = 1;
  for (const m of mods) {
    if (m.type === 'maxEnergy') maxEnergy += m.delta;
    if (m.type === 'maxEnergyMultiplier') mult *= m.value;
    if (m.type === 'regenMultiplier') regenMult *= m.value;
  }
  maxEnergy = Math.round(maxEnergy * mult);

  const all = Object.values(abilities);
  const isAvailable = (a: Ability) => (!a.requiresTalent || unlocked.has(a.id)) && (!a.requiresRace || a.requiresRace === cfg.race);

  return {
    abilities,
    available: all.filter(isAvailable),
    locked: all.filter((a) => !isAvailable(a)),
    maxEnergy,
    regenPerDs: (REGEN_PER_SECOND * regenMult) / 10,
    gcdDs: Math.round(GCD_SECONDS * 10),
    startEnergy: cfg.startingEnergy === 'max' ? maxEnergy : Math.min(maxEnergy, cfg.startingEnergy),
    startStealthed: cfg.startStealthed,
    modifiers: mods,
    poisedDiscount: POISED_BASE + mods.reduce((n, m) => n + (m.type === 'poisedDiscount' ? m.delta : 0), 0),
    finisherEnergyAtFive: mods.reduce((n, m) => n + (m.type === 'finisherEnergyAtFive' ? m.delta : 0), 0),
    coldBloodBonusComboPoint: mods.some((m) => m.type === 'coldBloodBonusComboPoint'),
  };
}

/** Duration in seconds of an aura given the combo points spent (0 for non-finishers). */
export function auraDuration(a: AuraSpec, cpSpent: number): number {
  if (a.durationByCp && cpSpent > 0) return a.durationByCp[Math.min(cpSpent, a.durationByCp.length) - 1];
  if (a.perComboPoint !== undefined && cpSpent > 0) return a.duration + (cpSpent - 1) * a.perComboPoint;
  return a.duration;
}
