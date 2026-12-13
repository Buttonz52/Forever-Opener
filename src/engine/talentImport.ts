import { HASH_VERSION, TREE_ORDER, TREES } from '../data/talentTrees';

export interface ImportResult {
  talents: Record<string, number>;
  points: [number, number, number];
  warnings: string[];
  /** Extra parts of a Wowhead Forever link we keep but don't interpret yet. */
  meta: { prefix?: string; options?: string; extra?: string };
}

/**
 * Parses a Wowhead talent calculator link or code.
 *
 * WoW Forever links look like
 *   https://www.wowhead.com/forever/talent-calc/rogue/vgakgd00532021201-32-00523303132100115_t0_r95/2CDFejKhhnMrseheT0CDEGJhm1BA
 *   └ letters prefix ┘└──── one digit per talent, trees split by "-" ────┘└ options ┘ └ extra segment ┘
 * Classic-style links/codes (digits only) work too. Trailing zeros, and whole trailing trees, may be omitted.
 */
export function parseTalentImport(input: string): ImportResult {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('Paste a talent calculator link or code.');

  const re = /^()([0-9]+(?:-[0-9]*){0,2}|-[0-9-]*)((?:_[a-z0-9]+)*)(?:\/([A-Za-z0-9]+))?\/?$/i;
  let rest = trimmed;
  const link = trimmed.match(/talent-calc\/rogue\/(.+?)(?:[?#].*)?$/i);
  if (link) rest = link[1];
  else if (/^https?:/i.test(trimmed)) throw new Error('That link is not a rogue talent calculator link (expected …/talent-calc/rogue/<code>).');

  // Wowhead puts a version tag in front ("vgakgd"). All its letters belong to it, and if there are fewer
  // letters than the current tag is long, the tag carries on through digits so a future tag like "vgakg2"
  // isn't read as talent ranks.
  let prefix: string | undefined;
  const letters = rest.match(/^[a-z]+/i)?.[0] ?? '';
  if (letters) {
    prefix = letters.length >= HASH_VERSION.length ? letters : rest.match(new RegExp(`^[a-z0-9]{1,${HASH_VERSION.length}}`, 'i'))![0];
    rest = rest.slice(prefix.length);
  }
  const m = rest.match(re);
  if (!m) throw new Error(`Unrecognised talent code "${rest}". Expected digits separated by "-".`);
  const code = m[2];
  const meta = { prefix, options: m[3] || undefined, extra: m[4] || undefined };

  const parts = code.split('-');
  const talents: Record<string, number> = {};
  const points: [number, number, number] = [0, 0, 0];
  const warnings: string[] = [];
  if (meta.prefix && meta.prefix !== HASH_VERSION)
    warnings.push(`This link is from a different version of the talent calculator ("${meta.prefix}", current "${HASH_VERSION}"), so some talents may land in the wrong place. Re-open it on Wowhead and export again.`);

  TREES.forEach((tree, ti) => {
    const digits = parts[ti] ?? '';
    const order = TREE_ORDER[tree];
    if (digits.length > order.length) warnings.push(`${tree}: code has ${digits.length} talents but the tree has ${order.length}. Run scripts/fetch-talents.mjs to update the tree data.`);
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
  return { talents, points, warnings, meta };
}

/** The inverse, for share links / copying back into a calculator. */
export function exportTalentCode(talents: Record<string, number>): string {
  return TREES.map((tree) => TREE_ORDER[tree].map((s) => String(talents[s.id] ?? 0)).join('').replace(/0+$/, ''))
    .join('-')
    .replace(/-+$/, '');
}
