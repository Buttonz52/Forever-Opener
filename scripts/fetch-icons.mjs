#!/usr/bin/env node
// Downloads every ability and talent icon named in src/data/abilities.generated.json and
// src/data/talentTrees.generated.json from
// Wowhead's icon CDN into public/icons/<icon>.jpg, so the app serves its own copies.
// Usage: NODE_USE_ENV_PROXY=1 node scripts/fetch-icons.mjs   (behind an HTTPS proxy)
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const data = JSON.parse(await readFile(new URL('src/data/abilities.generated.json', root), 'utf8'));
const talents = JSON.parse(await readFile(new URL('src/data/talentTrees.generated.json', root), 'utf8'));
const icons = [...new Set([...Object.values(data).map((a) => a.icon), ...Object.values(talents.trees).flat().map((t) => t.icon)])].sort();
const dir = new URL('public/icons/', root);
await mkdir(dir, { recursive: true });

let got = 0;
for (const icon of icons) {
  const file = new URL(`${icon}.jpg`, dir);
  if (!process.argv.includes('--force')) {
    try { await access(file); continue; } catch { /* not downloaded yet */ }
  }
  const r = await fetch(`https://wow.zamimg.com/images/wow/icons/large/${icon}.jpg`);
  if (!r.ok) { console.warn(`! ${icon}: HTTP ${r.status}`); continue; }
  await writeFile(file, Buffer.from(await r.arrayBuffer()));
  got++;
}
console.log(`${icons.length} icons, ${got} downloaded`);
