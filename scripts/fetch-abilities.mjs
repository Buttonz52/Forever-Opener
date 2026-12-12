#!/usr/bin/env node
// Run with NODE_USE_ENV_PROXY=1 behind an HTTPS proxy.
// Pulls WoW Forever rogue ability data from Wowhead's tooltip API and writes
// src/data/abilities.generated.json. Usage: node scripts/fetch-abilities.mjs
import { writeFile } from 'node:fs/promises';

// app ability id → Wowhead spell ID (max rank we know of). The script also probes
// a few following IDs in case Forever adds higher ranks.
export const SPELLS = {
  'cheap-shot': 1833, ambush: 11269, garrote: 11290, sap: 11297, premeditation: 14183,
  'sinister-strike': 11294, backstab: 25300, hemorrhage: 16511, 'ghostly-strike': 14278, gouge: 11286,
  'kidney-shot': 8643, eviscerate: 31016, 'slice-and-dice': 6774, rupture: 11275, 'expose-armor': 11198,
  kick: 1769, blind: 2094, sprint: 11305, evasion: 5277, vanish: 1857,
  mutilate: 1329, shank: 1329549, shiv: 5938, feint: 1966, distract: 1725,
  'cold-blood': 14177, 'adrenaline-rush': 13750, 'blade-flurry': 13877, preparation: 14185,
  // racials (Forever rogue versions where they exist)
  'blood-fury': 20572, berserking: 20554, eureka: 1259812, 'escape-artist': 20589, 'elunes-light': 1259799,
  shadowmeld: 20580, stoneform: 20594, perception: 20600, 'will-of-the-forsaken': 7744,
};

const UA = 'opener-forge data script';
const env = process.env.WH_ENV ?? 'forever';

async function tooltip(id) {
  const r = await fetch(`https://nether.wowhead.com/${env}/tooltip/spell/${id}`, { headers: { 'User-Agent': UA } });
  if (!r.ok) return null;
  const j = await r.json();
  return j?.name ? j : null;
}

const strip = (html) =>
  html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();

function cpTable(text) {
  const t = [];
  for (const line of text.split('\n')) {
    const m = line.match(/^(\d) points?\s*:(.*)$/i);
    if (!m) continue;
    const rest = m[2];
    const over = rest.match(/over\s*\[?\(?\s*([\d.]+)/i);
    const secs = rest.match(/\(?\s*([\d.]+)(?:\s*\*\s*([\d.]+)\s*\))?\s*sec/i);
    if (over) t[Number(m[1]) - 1] = Number(over[1]);
    else if (secs) t[Number(m[1]) - 1] = Number(secs[1]) * (secs[2] ? Number(secs[2]) : 1);
  }
  return t.filter((x) => x !== undefined).length === 5 ? t : undefined;
}

export function parseTooltip(t) {
  const html = t.tooltip;
  const text = strip(html);
  const num = (re) => {
    const m = text.match(re);
    return m ? Number(m[1]) : undefined;
  };
  const cd = text.match(/([\d.]+) (sec|min) cooldown/i);
  // description = the gold text block
  const descM = html.match(/<div class="q">([\s\S]*?)<\/div>/);
  return {
    name: t.name,
    icon: t.icon,
    rank: num(/Rank (\d+)/),
    cost: num(/(\d+) Energy/) ?? 0,
    range: (text.match(/(Melee Range|\d+ yd range)/i) ?? [])[1],
    castTime: /Instant/.test(text) ? 'Instant' : undefined,
    cooldown: cd ? Number(cd[1]) * (cd[2].toLowerCase() === 'min' ? 60 : 1) : 0,
    // talent-dependent notes like "[ Boot Knife : … ]" are dropped; talents add them back
    description: (descM ? strip(descM[1]) : text).replace(/\s*\[ ?[A-Z][\w' ]+ : [^\]]{15,}\]\s*/g, ' ').replace(/ +/g, ' ').trim(),
    requiresStealth: /Requires Stealth/i.test(text),
    keepsStealth: /Does not break Stealth/i.test(text),
    finisher: /Combo Points/.test(text.split('\n')[0]) || /Finishing move/i.test(text),
    comboPoints: num(/(?:Awards|Adds) (\d+) combo points?/i),
    /** seconds by combo points spent, from "N points: X seconds" rows */
    durationByCp: cpTable(text),
    /** first "for N sec" / "Lasts N sec" in the description */
    duration: num(/(?:for|Lasts|over)(?: up to)? ([\d.]+) sec/i),
    raw: text,
  };
}

const out = {};
for (const [key, id] of Object.entries(SPELLS)) {
  let best = { id, t: await tooltip(id) };
  if (!best.t) { console.warn(`! ${key}: spell ${id} not found in ${env}`); continue; }
  out[key] = { spellId: best.id, ...parseTooltip(best.t) };
  const o = out[key];
  console.log(`${key.padEnd(16)} ${String(best.id).padEnd(6)} ${o.name.padEnd(16)} cost ${String(o.cost).padEnd(3)} cd ${String(o.cooldown).padEnd(4)} cp ${o.comboPoints ?? '-'} dur ${o.durationByCp ? o.durationByCp.join('/') : o.duration ?? '-'}`);
}
await writeFile(new URL('../src/data/abilities.generated.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log(`wrote ${Object.keys(out).length} abilities`);
