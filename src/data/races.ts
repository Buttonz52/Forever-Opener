import type { Modifier } from '../engine/types';

export interface Race {
  id: string;
  name: string;
  faction: 'Alliance' | 'Horde';
  modifiers: Modifier[];
  note: string;
}

/** Only effects relevant to energy, cooldowns and durations are modelled. */
export const RACES: Race[] = [
  { id: 'human', name: 'Human', faction: 'Alliance', modifiers: [], note: 'Perception (stealth detection) — no energy effect.' },
  { id: 'dwarf', name: 'Dwarf', faction: 'Alliance', modifiers: [], note: 'Stoneform — no energy effect.' },
  { id: 'night-elf', name: 'Night Elf', faction: 'Alliance', modifiers: [], note: "Elune's Light (+10% crit, 15 s) and Shadowmeld (re-enter stealth) — no energy effect." },
  { id: 'gnome', name: 'Gnome', faction: 'Alliance', modifiers: [{ type: 'maxEnergy', delta: 5 }], note: 'Expansive Mind: +5 maximum energy (100 → 105), adds flat alongside Vigor. Eureka!: −10% energy cost on damaging abilities for 8 s.' },
  { id: 'orc', name: 'Orc', faction: 'Horde', modifiers: [], note: 'Blood Fury (+10% attack power, 15 s) — no energy effect.' },
  { id: 'undead', name: 'Undead', faction: 'Horde', modifiers: [], note: 'Will of the Forsaken — no energy effect.' },
  { id: 'troll', name: 'Troll', faction: 'Horde', modifiers: [], note: 'Berserking (+10% attack speed, 15 s) — no energy effect.' },
];

export const RACE_BY_ID: Record<string, Race> = Object.fromEntries(RACES.map((r) => [r.id, r]));
