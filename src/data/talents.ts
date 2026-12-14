import type { Modifier } from '../engine/types';
import generated from './talentTrees.generated.json';

export type TreeId = 'assassination' | 'combat' | 'subtlety';

export interface Talent {
  id: string;
  name: string;
  tree: TreeId;
  maxRank: number;
  /** Modifiers granted at a given rank (1..maxRank). Talents that only matter for damage return []. */
  modifiers: (rank: number) => Modifier[];
  /** Wowhead's text for that rank. */
  description: (rank: number) => string;
  /** What the planner does with it, when that differs from the text (chance-based effects…). */
  plannerNote?: string;
  verified: boolean;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * What each talent does to the timeline. Talent names, ranks and text come from WoW Forever's
 * data (talentTrees.generated.json); only talents that change energy, cooldowns, combo points,
 * durations or unlock an ability are listed. Chance-based effects (Ruthlessness, Relentless
 * Strikes, Seal Fate…) can't be planned around, so they only count at 100%.
 */
const EFFECTS: Record<string, { modifiers: (n: number) => Modifier[]; note?: string }> = {
  // Assassination
  'improved-gouge': { modifiers: (n) => [{ type: 'auraDuration', aura: 'gouge', delta: r1(n * 0.5) }] },
  'improved-expose-armor': {
    modifiers: (n) => [{ type: 'cost', ability: 'expose-armor', delta: -5 * n }, { type: 'refundAtFive', ability: 'expose-armor', delta: n }],
  },
  'improved-slice-and-dice': { modifiers: (n) => [{ type: 'auraDuration', aura: 'slice-and-dice', multiplier: 1 + 0.15 * n }] },
  vigor: { modifiers: (n) => [{ type: 'maxEnergy', delta: 5 * n }] },
  'blood-splatter': { modifiers: () => [{ type: 'auraDuration', aura: 'rupture', delta: 6 }, { type: 'auraDuration', aura: 'garrote', delta: 9 }] },
  'cold-blood': { modifiers: () => [{ type: 'unlock', ability: 'cold-blood' }] },
  'relentless-strikes': {
    modifiers: (n) => (n < 5 ? [] : [{ type: 'finisherEnergyAtFive', delta: 25 }]),
    note: 'Only counted at 5/5 on a 5-combo-point finisher (20% per point = 100%). Otherwise it is a chance, so it is ignored.',
  },
  'seal-fate': {
    modifiers: (n) => (n < 3 ? [] : [{ type: 'coldBloodBonusComboPoint' }]),
    note: 'Only counted at 3/3, on a builder used with Cold Blood (a guaranteed crit). Other crits are left to chance and ignored.',
  },
  venom: { modifiers: () => [{ type: 'addAura', ability: 'shank', aura: { id: 'venom', name: 'Venom', target: 'self', category: 'buff', duration: 6 } }] },
  mutilate: { modifiers: () => [{ type: 'unlock', ability: 'mutilate' }] },
  // Combat
  'efficient-strikes': {
    modifiers: (n) => [{ type: 'cost', ability: 'sinister-strike', delta: n === 1 ? -3 : -5 }, { type: 'cost', ability: 'hemorrhage', delta: n === 1 ? -3 : -5 }],
  },
  endurance: {
    modifiers: (n) => [{ type: 'cooldownMultiplier', ability: 'sprint', value: 1 - 0.3 * n }, { type: 'cooldownMultiplier', ability: 'evasion', value: 1 - 0.3 * n }],
  },
  composure: { modifiers: (n) => [{ type: 'poisedDiscount', delta: 5 * n }] },
  'flawless-execution': { modifiers: () => [{ type: 'cost', ability: 'eviscerate', delta: -15 }] },
  'blade-flurry': { modifiers: () => [{ type: 'unlock', ability: 'blade-flurry' }] },
  'flash-of-steel': { modifiers: (n) => [{ type: 'energyGain', ability: 'shank', delta: 3 * n }, { type: 'cooldown', ability: 'shank', delta: -r1(0.4 * n) }] },
  'adrenaline-rush': { modifiers: () => [{ type: 'unlock', ability: 'adrenaline-rush' }] },
  // Subtlety
  'dirty-deeds': { modifiers: (n) => [{ type: 'cost', ability: 'cheap-shot', delta: -10 * n }, { type: 'cost', ability: 'garrote', delta: -10 * n }] },
  camouflage: { modifiers: (n) => [{ type: 'cooldown', ability: 'stealth', delta: -2 * n }] },
  'dirty-tricks': {
    modifiers: (n) => [{ type: 'costMultiplier', ability: 'sap', value: 1 - 0.25 * n }, { type: 'costMultiplier', ability: 'blind', value: 1 - 0.25 * n }],
  },
  initiative: {
    modifiers: (n) => (n < 3 ? [] : ['ambush', 'garrote', 'cheap-shot'].map((ability) => ({ type: 'comboPoints' as const, ability, delta: 1 }))),
    note: 'The extra combo point is only counted at 3/3, when it is guaranteed.',
  },
  premeditation: { modifiers: () => [{ type: 'unlock', ability: 'premeditation' }] },
  elusiveness: { modifiers: (n) => [{ type: 'cooldown', ability: 'vanish', delta: -45 * n }, { type: 'cooldown', ability: 'blind', delta: -45 * n }] },
  'ghostly-strike': { modifiers: () => [{ type: 'unlock', ability: 'ghostly-strike' }] },
  preparation: { modifiers: () => [{ type: 'unlock', ability: 'preparation' }] },
  hemorrhage: { modifiers: () => [{ type: 'unlock', ability: 'hemorrhage' }] },
  'boot-knife': {
    modifiers: (n) => [
      // the finisher discount applies at any rank
      { type: 'addAura', ability: 'shank', aura: { id: 'boot-knife', name: 'Boot Knife', target: 'self', category: 'buff', duration: 10, costDelta: -10, costAffects: 'finishers', consumedOnUse: true, note: 'Next finisher within 10 sec' } },
      // the 2 combo points are a 20% chance per rank, so only counted at 5/5
      ...(n < 5 ? [] : [{ type: 'comboPoints' as const, ability: 'shank', delta: 2 }]),
    ],
    note: 'The next-finisher discount applies at any rank; the 2 combo points only at 5/5, when they are guaranteed.',
  },
  'death-mark': { modifiers: () => [{ type: 'unlock', ability: 'death-mark' }] },
};

type GenTalent = { id: string; name: string; maxRank: number; descriptions: string[] };
const GEN = generated.trees as Record<TreeId, GenTalent[]>;

export const TALENTS: Talent[] = (Object.keys(GEN) as TreeId[]).flatMap((tree) =>
  GEN[tree].map((t) => ({
    id: t.id,
    name: t.name,
    tree,
    maxRank: t.maxRank,
    modifiers: EFFECTS[t.id]?.modifiers ?? (() => []),
    description: (n: number) => t.descriptions[Math.min(t.maxRank, Math.max(1, n)) - 1] ?? '',
    plannerNote: EFFECTS[t.id]?.note,
    verified: true,
  })),
);

/** Talents the planner models (have any effect at max rank). */
export const affectsTimeline = (t: Talent) => t.modifiers(t.maxRank).length > 0;

export const TALENT_BY_ID: Record<string, Talent> = Object.fromEntries(TALENTS.map((t) => [t.id, t]));

export const TREE_NAMES: Record<TreeId, string> = {
  assassination: 'Assassination',
  combat: 'Combat',
  subtlety: 'Subtlety',
};
