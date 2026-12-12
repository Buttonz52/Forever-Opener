import type { TreeId } from './talents';

export interface TreeSlot {
  id: string;
  name: string;
  maxRank: number;
}

/**
 * PLACEHOLDER: talent order per tree as used by Wowhead's Classic talent calculator export
 * (one digit per talent, reading order: row by row, left to right).
 * Must be checked against the WoW Forever calculator — Forever trees differ from Classic.
 */
export const TREE_ORDER: Record<TreeId, TreeSlot[]> = {
  assassination: [
    { id: 'improved-eviscerate', name: 'Improved Eviscerate', maxRank: 3 },
    { id: 'remorseless-attacks', name: 'Remorseless Attacks', maxRank: 2 },
    { id: 'malice', name: 'Malice', maxRank: 5 },
    { id: 'ruthlessness', name: 'Ruthlessness', maxRank: 3 },
    { id: 'murder', name: 'Murder', maxRank: 2 },
    { id: 'improved-slice-and-dice', name: 'Improved Slice and Dice', maxRank: 3 },
    { id: 'relentless-strikes', name: 'Relentless Strikes', maxRank: 1 },
    { id: 'improved-expose-armor', name: 'Improved Expose Armor', maxRank: 2 },
    { id: 'lethality', name: 'Lethality', maxRank: 5 },
    { id: 'vile-poisons', name: 'Vile Poisons', maxRank: 5 },
    { id: 'improved-poisons', name: 'Improved Poisons', maxRank: 5 },
    { id: 'cold-blood', name: 'Cold Blood', maxRank: 1 },
    { id: 'improved-kidney-shot', name: 'Improved Kidney Shot', maxRank: 3 },
    { id: 'seal-fate', name: 'Seal Fate', maxRank: 5 },
    { id: 'vigor', name: 'Vigor', maxRank: 2 },
    { id: 'mutilate', name: 'Mutilate (position unknown)', maxRank: 1 },
    { id: 'venom', name: 'Venom (position unknown)', maxRank: 1 },
  ],
  combat: [
    { id: 'improved-gouge', name: 'Improved Gouge', maxRank: 3 },
    { id: 'improved-sinister-strike', name: 'Improved Sinister Strike', maxRank: 2 },
    { id: 'lightning-reflexes', name: 'Lightning Reflexes', maxRank: 5 },
    { id: 'improved-backstab', name: 'Improved Backstab', maxRank: 3 },
    { id: 'deflection', name: 'Deflection', maxRank: 5 },
    { id: 'precision', name: 'Precision', maxRank: 5 },
    { id: 'endurance', name: 'Endurance', maxRank: 2 },
    { id: 'riposte', name: 'Riposte', maxRank: 1 },
    { id: 'improved-sprint', name: 'Improved Sprint', maxRank: 2 },
    { id: 'improved-kick', name: 'Improved Kick', maxRank: 2 },
    { id: 'dagger-specialization', name: 'Dagger Specialization', maxRank: 5 },
    { id: 'dual-wield-specialization', name: 'Dual Wield Specialization', maxRank: 5 },
    { id: 'mace-specialization', name: 'Mace Specialization', maxRank: 5 },
    { id: 'blade-flurry', name: 'Blade Flurry', maxRank: 1 },
    { id: 'sword-specialization', name: 'Sword Specialization', maxRank: 5 },
    { id: 'fist-weapon-specialization', name: 'Fist Weapon Specialization', maxRank: 5 },
    { id: 'weapon-expertise', name: 'Weapon Expertise', maxRank: 2 },
    { id: 'aggression', name: 'Aggression', maxRank: 3 },
    { id: 'adrenaline-rush', name: 'Adrenaline Rush', maxRank: 1 },
    { id: 'flash-of-steel', name: 'Flash of Steel (position unknown)', maxRank: 1 },
  ],
  subtlety: [
    { id: 'master-of-deception', name: 'Master of Deception', maxRank: 5 },
    { id: 'opportunity', name: 'Opportunity', maxRank: 5 },
    { id: 'sleight-of-hand', name: 'Sleight of Hand', maxRank: 2 },
    { id: 'elusiveness', name: 'Elusiveness', maxRank: 2 },
    { id: 'camouflage', name: 'Camouflage', maxRank: 5 },
    { id: 'initiative', name: 'Initiative', maxRank: 3 },
    { id: 'ghostly-strike', name: 'Ghostly Strike', maxRank: 1 },
    { id: 'improved-ambush', name: 'Improved Ambush', maxRank: 3 },
    { id: 'setup', name: 'Setup', maxRank: 3 },
    { id: 'improved-sap', name: 'Improved Sap', maxRank: 3 },
    { id: 'serrated-blades', name: 'Serrated Blades', maxRank: 3 },
    { id: 'heightened-senses', name: 'Heightened Senses', maxRank: 2 },
    { id: 'preparation', name: 'Preparation', maxRank: 1 },
    { id: 'death-mark', name: 'Death Mark (row 7, after Preparation)', maxRank: 1 },
    { id: 'dirty-deeds', name: 'Dirty Deeds', maxRank: 2 },
    { id: 'hemorrhage', name: 'Hemorrhage', maxRank: 1 },
    { id: 'deadliness', name: 'Deadliness', maxRank: 5 },
    { id: 'premeditation', name: 'Premeditation', maxRank: 1 },
    { id: 'boot-knife', name: 'Boot Knife (position unknown)', maxRank: 1 },
  ],
};

export const TREES: TreeId[] = ['assassination', 'combat', 'subtlety'];
