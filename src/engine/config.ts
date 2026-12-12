import type { Ability, AuraSpec, Modifier } from './types';
import { ABILITIES } from '../data/abilities';
import { TALENT_BY_ID } from '../data/talents';
import { RACE_BY_ID } from '../data/races';

/** Everything outside the timeline itself that changes the maths. */
/** Fixed for every rogue: 100 base max energy, 1 energy every 0.1 s. */
export const BASE_MAX_ENERGY = 100;
export const REGEN_PER_SECOND = 10;

export interface PlayerConfig {
  race: string;
  /** Global cooldown in seconds. */
  gcd: number;
  /** 'max' or a fixed number. */
  startingEnergy: 'max' | number;
  startStealthed: boolean;
  /** talentId → rank */
  talents: Record<string, number>;
  /** Free-form extra modifiers (gear, set bonuses, consumables…). */
  customModifiers: CustomModifier[];
}

export interface CustomModifier {
  id: string;
  label: string;
  enabled: boolean;
  modifier: Modifier;
}

export const DEFAULT_CONFIG: PlayerConfig = {
  race: 'human',
  gcd: 1,
  startingEnergy: 'max',
  startStealthed: true,
  talents: {},
  customModifiers: [],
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
}

/** Settings saved on the Advanced page: everything except talents. */
export type AdvancedSettings = Omit<PlayerConfig, 'talents'>;

/** Keep only known keys (drops settings from older versions, e.g. baseMaxEnergy). */
export function cleanConfig(c: Partial<PlayerConfig> | undefined): PlayerConfig {
  const d = DEFAULT_CONFIG;
  return {
    race: c?.race ?? d.race,
    gcd: c?.gcd ?? d.gcd,
    startingEnergy: c?.startingEnergy ?? d.startingEnergy,
    startStealthed: c?.startStealthed ?? d.startStealthed,
    talents: c?.talents ?? d.talents,
    customModifiers: (c?.customModifiers ?? d.customModifiers).filter((m) => m.modifier.type !== 'regenMultiplier'),
  };
}

export function collectModifiers(cfg: PlayerConfig): Modifier[] {
  const mods: Modifier[] = [];
  mods.push(...(RACE_BY_ID[cfg.race]?.modifiers ?? []));
  for (const [id, rank] of Object.entries(cfg.talents)) {
    const t = TALENT_BY_ID[id];
    if (t && rank > 0) mods.push(...t.modifiers(Math.min(rank, t.maxRank)));
  }
  for (const c of cfg.customModifiers) if (c.enabled) mods.push(c.modifier);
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
    for (const m of mods) {
      if (m.type === 'cost' && m.ability === a.id) cost += m.delta;
      if (m.type === 'cooldown' && m.ability === a.id) cooldown += m.delta;
      if (m.type === 'comboPoints' && m.ability === a.id) cp += m.delta;
    }
    abilities[a.id] = {
      ...a,
      cost: Math.max(0, cost),
      cooldown: Math.max(0, cooldown),
      comboPoints: cp || undefined,
      auras: a.auras?.map((x) => applyAura(x, mods)),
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
  const isAvailable = (a: Ability) => !a.requiresTalent || unlocked.has(a.id);

  return {
    abilities,
    available: all.filter(isAvailable),
    locked: all.filter((a) => !isAvailable(a)),
    maxEnergy,
    regenPerDs: (REGEN_PER_SECOND * regenMult) / 10,
    gcdDs: Math.round(cfg.gcd * 10),
    startEnergy: cfg.startingEnergy === 'max' ? maxEnergy : Math.min(maxEnergy, cfg.startingEnergy),
    startStealthed: cfg.startStealthed,
    modifiers: mods,
  };
}

/** Duration in seconds of an aura given the combo points spent (0 for non-finishers). */
export function auraDuration(a: AuraSpec, cpSpent: number): number {
  if (a.durationByCp && cpSpent > 0) return a.durationByCp[Math.min(cpSpent, a.durationByCp.length) - 1];
  if (a.perComboPoint !== undefined && cpSpent > 0) return a.duration + (cpSpent - 1) * a.perComboPoint;
  return a.duration;
}
