import { TREE_ORDER, TREES } from '../data/talentTrees';

export interface ImportResult {
  talents: Record<string, number>;
  points: [number, number, number];
  warnings: string[];
}

/**
 * Parses a talent build in Wowhead's (Classic-style) format:
 *   https://www.wowhead.com/<…>/talent-calc/rogue/00532310155104-02305001-5023020100501051
 * or just the trailing code. One digit per talent in tree order, trees separated
 * by "-", trailing zeros may be omitted (and so may whole trailing trees).
 *
 * The Forever calculator's exact format is not confirmed yet — this handles the
 * classic format and fails loudly on anything else.
 */
export function parseTalentImport(input: string): ImportResult {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('Paste a talent calculator link or code.');

  let code = trimmed;
  const m = trimmed.match(/talent-calc\/rogue\/([0-9-]+)/i);
  if (m) code = m[1];
  else if (/^https?:/i.test(trimmed)) throw new Error('That link has no rogue talent code in it (expected …/talent-calc/rogue/<digits>).');

  if (!/^[0-9]*(-[0-9]*){0,2}$/.test(code)) throw new Error(`Unrecognised talent code "${code}". Expected digits separated by "-".`);

  const parts = code.split('-');
  const talents: Record<string, number> = {};
  const points: [number, number, number] = [0, 0, 0];
  const warnings: string[] = [];

  TREES.forEach((tree, ti) => {
    const digits = parts[ti] ?? '';
    const order = TREE_ORDER[tree];
    if (digits.length > order.length) warnings.push(`${tree}: code has ${digits.length} talents but the tree has ${order.length} — the tree data may be out of date.`);
    order.forEach((slot, i) => {
      const rank = Number(digits[i] ?? 0);
      if (rank > slot.maxRank) warnings.push(`${slot.name}: rank ${rank} exceeds max ${slot.maxRank}, capped.`);
      const r = Math.min(rank, slot.maxRank);
      if (r > 0) talents[slot.id] = r;
      points[ti] += r;
    });
  });

  const total = points[0] + points[1] + points[2];
  if (total > 51) warnings.push(`Build spends ${total} points (max 51 at level 60).`);
  return { talents, points, warnings };
}

/** The inverse, for share links / copying back into a calculator. */
export function exportTalentCode(talents: Record<string, number>): string {
  return TREES.map((tree) => TREE_ORDER[tree].map((s) => String(talents[s.id] ?? 0)).join('').replace(/0+$/, ''))
    .join('-')
    .replace(/-+$/, '');
}
