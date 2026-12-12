import type { Modifier } from '../engine/types';

export type TreeId = 'assassination' | 'combat' | 'subtlety';

export interface Talent {
  id: string;
  name: string;
  tree: TreeId;
  maxRank: number;
  /** Modifiers granted at a given rank (1..maxRank). Talents that only matter for damage return []. */
  modifiers: (rank: number) => Modifier[];
  description: (rank: number) => string;
  verified: boolean;
}

const r = (n: number, per: number) => Math.round(n * per * 100) / 100;

/**
 * PLACEHOLDER talents, based on WoW Classic. Only talents that change energy, cooldowns,
 * combo points or aura durations — or unlock an ability — are modelled.
 * To be replaced/extended from the Forever talent calculator once the export format is known.
 */
export const TALENTS: Talent[] = [
  // Assassination
  {
    id: 'improved-eviscerate', name: 'Improved Eviscerate', tree: 'assassination', maxRank: 3,
    modifiers: () => [], description: (n) => `Increases the damage done by Eviscerate by ${n * 5}%.`, verified: false,
  },
  {
    id: 'relentless-strikes', name: 'Relentless Strikes', tree: 'assassination', maxRank: 1,
    modifiers: () => [], description: () => 'Finishing moves have a 20% chance per combo point to restore 25 energy. (Random — not simulated.)', verified: false,
  },
  {
    id: 'improved-slice-and-dice', name: 'Improved Slice and Dice', tree: 'assassination', maxRank: 3,
    modifiers: (n) => [{ type: 'auraDuration', aura: 'slice-and-dice', multiplier: 1 + r(n, 0.15) }],
    description: (n) => `Increases the duration of Slice and Dice by ${n * 15}%.`, verified: false,
  },
  {
    id: 'cold-blood', name: 'Cold Blood', tree: 'assassination', maxRank: 1,
    modifiers: () => [{ type: 'unlock', ability: 'cold-blood' }], description: () => 'Unlocks Cold Blood.', verified: false,
  },
  {
    id: 'seal-fate', name: 'Seal Fate', tree: 'assassination', maxRank: 5,
    modifiers: () => [], description: (n) => `Critical strikes from combo-point abilities have a ${n * 20}% chance to add an extra combo point. (Random — not simulated.)`, verified: false,
  },
  {
    id: 'vigor', name: 'Vigor', tree: 'assassination', maxRank: 2,
    modifiers: (n) => [{ type: 'maxEnergy', delta: 5 * n }], description: (n) => `Increases your maximum Energy by ${5 * n}.`, verified: false,
  },

  {
    id: 'mutilate', name: 'Mutilate', tree: 'assassination', maxRank: 1,
    modifiers: () => [{ type: 'unlock', ability: 'mutilate' }], description: () => 'Unlocks Mutilate.', verified: false,
  },

  // Combat
  {
    id: 'improved-gouge', name: 'Improved Gouge', tree: 'combat', maxRank: 3,
    modifiers: (n) => [{ type: 'auraDuration', aura: 'gouge', delta: r(n, 0.5) }],
    description: (n) => `Increases the effect duration of your Gouge ability by ${r(n, 0.5)} sec.`, verified: false,
  },
  {
    id: 'improved-sinister-strike', name: 'Improved Sinister Strike', tree: 'combat', maxRank: 2,
    modifiers: (n) => [{ type: 'cost', ability: 'sinister-strike', delta: n === 1 ? -3 : -5 }],
    description: (n) => `Reduces the Energy cost of your Sinister Strike ability by ${n === 1 ? 3 : 5}.`, verified: false,
  },
  {
    id: 'improved-kick', name: 'Improved Kick', tree: 'combat', maxRank: 2,
    modifiers: () => [], description: (n) => `Gives your Kick a ${n * 50}% chance to silence the target for 2 sec.`, verified: false,
  },
  {
    id: 'improved-sprint', name: 'Improved Sprint', tree: 'combat', maxRank: 2,
    modifiers: () => [], description: (n) => `${n * 50}% chance to remove all movement impairing effects when you activate Sprint.`, verified: false,
  },
  {
    id: 'endurance', name: 'Endurance', tree: 'combat', maxRank: 2,
    modifiers: (n) => [
      { type: 'cooldown', ability: 'sprint', delta: -45 * n },
      { type: 'cooldown', ability: 'evasion', delta: -45 * n },
    ],
    description: (n) => `Reduces the cooldown of Sprint and Evasion by ${45 * n} sec.`, verified: false,
  },
  {
    id: 'blade-flurry', name: 'Blade Flurry', tree: 'combat', maxRank: 1,
    modifiers: () => [{ type: 'unlock', ability: 'blade-flurry' }], description: () => 'Unlocks Blade Flurry.', verified: false,
  },
  {
    id: 'adrenaline-rush', name: 'Adrenaline Rush', tree: 'combat', maxRank: 1,
    modifiers: () => [{ type: 'unlock', ability: 'adrenaline-rush' }], description: () => 'Unlocks Adrenaline Rush.', verified: false,
  },

  // Subtlety
  {
    id: 'elusiveness', name: 'Elusiveness', tree: 'subtlety', maxRank: 2,
    modifiers: (n) => [
      { type: 'cooldown', ability: 'vanish', delta: -45 * n },
      { type: 'cooldown', ability: 'blind', delta: -45 * n },
    ],
    description: (n) => `Reduces the cooldown of Vanish and Blind by ${45 * n} sec.`, verified: false,
  },
  {
    id: 'improved-ambush', name: 'Improved Ambush', tree: 'subtlety', maxRank: 3,
    modifiers: () => [], description: (n) => `Increases the critical strike chance of Ambush by ${n * 15}%.`, verified: false,
  },
  {
    id: 'improved-sap', name: 'Improved Sap', tree: 'subtlety', maxRank: 3,
    modifiers: () => [], description: (n) => `${n * 30}% chance to return to stealth mode after using Sap.`, verified: false,
  },
  {
    id: 'ghostly-strike', name: 'Ghostly Strike', tree: 'subtlety', maxRank: 1,
    modifiers: () => [{ type: 'unlock', ability: 'ghostly-strike' }], description: () => 'Unlocks Ghostly Strike.', verified: false,
  },
  {
    id: 'preparation', name: 'Preparation', tree: 'subtlety', maxRank: 1,
    modifiers: () => [{ type: 'unlock', ability: 'preparation' }], description: () => 'Unlocks Preparation.', verified: false,
  },
  {
    id: 'hemorrhage', name: 'Hemorrhage', tree: 'subtlety', maxRank: 1,
    modifiers: () => [{ type: 'unlock', ability: 'hemorrhage' }], description: () => 'Unlocks Hemorrhage.', verified: false,
  },
  {
    id: 'premeditation', name: 'Premeditation', tree: 'subtlety', maxRank: 1,
    modifiers: () => [{ type: 'unlock', ability: 'premeditation' }], description: () => 'Unlocks Premeditation.', verified: false,
  },
];

export const TALENT_BY_ID: Record<string, Talent> = Object.fromEntries(TALENTS.map((t) => [t.id, t]));

export const TREE_NAMES: Record<TreeId, string> = {
  assassination: 'Assassination',
  combat: 'Combat',
  subtlety: 'Subtlety',
};
