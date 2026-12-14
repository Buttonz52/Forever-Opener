#!/usr/bin/env node
// Pulls the WoW Forever rogue talent trees from the data file behind Wowhead's
// Forever talent calculator and writes src/data/talentTrees.generated.json:
// tree layout (row/column, in the order the calculator's links use), max ranks,
// prerequisites, icons and the description at every rank.
// Usage: NODE_USE_ENV_PROXY=1 node scripts/fetch-talents.mjs   (behind an HTTPS proxy)
import { writeFile } from 'node:fs/promises';

// Wowhead's internal name for WoW Forever's talent data is "classicplus" (dataEnv 16).
const URL_ = 'https://nether.wowhead.com/data/talents-classic?dataEnv=16&locale=0';
// Calculator links list the trees in this order.
const TREES = { assassination: 182, combat: 181, subtlety: 183 };

const res = await fetch(URL_, { headers: { 'User-Agent': 'forever-opener-data-script' } });
if (!res.ok) throw new Error(`HTTP ${res.status}`);
const text = await res.text();
const marker = 'WH.setPageData("wow.talentCalcClassic.classicplus.data",';
const start = text.indexOf(marker);
if (start < 0) throw new Error('Unexpected data file: no classicplus talent data');
// The JSON object runs to the matching closing brace.
let depth = 0, i = start + marker.length, inStr = false, esc = false, from = -1;
for (; i < text.length; i++) {
  const c = text[i];
  if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
  if (c === '"') inStr = true;
  else if (c === '{') { if (depth++ === 0) from = i; }
  else if (c === '}' && --depth === 0) break;
}
const data = JSON.parse(text.slice(from, i + 1));

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const clean = (s) => s
  .replace(/<!--singular:[^>]*-->([^<]*)<!--singular-->/g, '$1')
  .replace(/<!--[^>]*-->/g, '')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ')
  .replace(/[ \t]+/g, ' ')
  .replace(/ *\n */g, '\n')
  .trim();

const byWowheadId = {};
for (const tid of Object.values(TREES)) for (const t of Object.values(data.talents[tid])) byWowheadId[t.id] = slug(t.name);

const out = { source: URL_, hashVersion: data.hashVersion, trees: {} };
for (const [tree, tid] of Object.entries(TREES)) {
  out.trees[tree] = Object.values(data.talents[tid])
    .sort((a, b) => a.row - b.row || a.col - b.col)
    .map((t) => ({
      id: slug(t.name),
      name: t.name,
      maxRank: t.ranks.length,
      row: t.row,
      col: t.col,
      icon: t.icon,
      spellId: t.ranks[t.ranks.length - 1],
      requiredPoints: t.requiredPoints ?? 0,
      requires: (t.requires ?? []).map((r) => ({ id: byWowheadId[r.id], rank: r.qty })),
      descriptions: t.ranks.map((_, k) => clean(t.descriptions[String(k + 1)] ?? '')),
    }));
  console.log(`${tree}: ${out.trees[tree].length} talents`);
}
await writeFile(new URL('../src/data/talentTrees.generated.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`hash version ${out.hashVersion}`);

// Tree background art, as on Wowhead's calculator.
const { mkdir } = await import('node:fs/promises');
const bgDir = new URL('../public/talent-bg/', import.meta.url);
await mkdir(bgDir, { recursive: true });
for (const tid of Object.values(TREES)) {
  const r = await fetch(`https://wow.zamimg.com/images/wow/talents/backgrounds/classicplus/${tid}.jpg`);
  if (r.ok) await writeFile(new URL(`${tid}.jpg`, bgDir), Buffer.from(await r.arrayBuffer()));
  else console.warn(`! background ${tid}: HTTP ${r.status}`);
}
