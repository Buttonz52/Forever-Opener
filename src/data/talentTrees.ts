import generated from './talentTrees.generated.json';
import type { TreeId } from './talents';

export interface TreeSlot {
  id: string;
  name: string;
  maxRank: number;
  row: number;
  col: number;
  icon: string;
  spellId: number;
  /** Points needed in this tree before the talent can be taken. */
  requiredPoints: number;
  /** Another talent that must be at this rank first. */
  requires: { id: string; rank: number }[];
  /** Description at each rank (index 0 = rank 1). */
  descriptions: string[];
}

/**
 * The WoW Forever rogue trees, from the data behind Wowhead's Forever talent calculator
 * (scripts/fetch-talents.mjs). Each tree lists its talents row by row, left to right:
 * the order calculator links use, one digit per talent.
 */
export const TREE_ORDER = generated.trees as Record<TreeId, TreeSlot[]>;

/** The calculator's current tree version; its links start with this. */
export const HASH_VERSION: string = generated.hashVersion;

export const TREES: TreeId[] = ['assassination', 'combat', 'subtlety'];

export const SLOT_BY_ID: Record<string, TreeSlot & { tree: TreeId }> = Object.fromEntries(
  TREES.flatMap((tree) => TREE_ORDER[tree].map((s) => [s.id, { ...s, tree }])),
);

export const wowheadTalentLink = (code: string) => `https://www.wowhead.com/forever/talent-calc/rogue/${HASH_VERSION}${code}`;
