import type { Ability } from '../engine/types';
import generated from './abilities.generated.json';

/**
 * Hand-written MECHANICS for each ability (GCD, categories, which aura goes on whom,
 * stealth rules…). Numbers and text here are fallbacks only: they are overwritten
 * by WoW Forever data pulled from Wowhead (abilities.generated.json, made by
 * scripts/fetch-abilities.mjs) wherever that has them.
 */
const BASE: Ability[] = [
  // ── Openers ──────────────────────────────────────────────
  {
    id: 'cheap-shot', name: 'Cheap Shot', icon: 'ability_cheapshot', category: 'opener',
    cost: 60, cooldown: 0, onGcd: true, comboPoints: 2, requiresStealth: true,
    auras: [{ id: 'cheap-shot', name: 'Cheap Shot', target: 'target', category: 'stun', duration: 4, drCategory: 'stun' }],
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'Requires Stealth. Stuns the target for 4 sec. Awards 2 combo points.' },
    verified: false,
  },
  {
    id: 'ambush', name: 'Ambush', icon: 'ability_rogue_ambush', category: 'opener',
    cost: 60, cooldown: 0, onGcd: true, comboPoints: 1, requiresStealth: true,
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'Requires Stealth and a dagger. Ambush the target, causing heavy weapon damage. Must be behind the target. Awards 1 combo point.' },
    verified: false,
  },
  {
    id: 'garrote', name: 'Garrote', icon: 'ability_rogue_garrote', category: 'opener',
    cost: 50, cooldown: 0, onGcd: true, comboPoints: 1, requiresStealth: true,
    auras: [{ id: 'garrote', name: 'Garrote', target: 'target', category: 'bleed', duration: 18, tickEvery: 3 }],
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'Requires Stealth. Garrote the enemy, causing damage over 18 sec. Must be behind the target. Awards 1 combo point.' },
    verified: false,
  },
  {
    id: 'sap', name: 'Sap', icon: 'ability_sap', category: 'opener',
    cost: 65, cooldown: 0, onGcd: true, requiresStealth: true, breaksStealth: false,
    auras: [{ id: 'sap', name: 'Sap', target: 'target', category: 'incapacitate', duration: 45, breaksOnDamage: true, drCategory: 'incapacitate', note: 'Breaks on damage' }],
    tooltip: { range: '10 yd range', castTime: 'Instant', text: 'Requires Stealth. Incapacitates the target for up to 45 sec. Must be out of combat. Any damage caused will revive the target.' },
    plannerTip: 'Tip: leave Sap on for at least 10 seconds before opening. Earlier, the server heartbeat can break it at random.',
    verified: false,
  },
  {
    id: 'premeditation', name: 'Premeditation', icon: 'spell_shadow_possession', category: 'cooldown',
    cost: 0, cooldown: 60, onGcd: false, comboPoints: 2, comboPointsExpire: 20, requiresStealth: false, breaksStealth: false, requiresTalent: 'premeditation',
    tooltip: { range: '30 yd range', castTime: 'Instant', text: 'Requires Stealth. When used, adds 2 combo points to your target. You must add to or use those combo points within 10 sec or the combo points are lost.' },
    verified: false,
  },

  // ── Builders ─────────────────────────────────────────────
  {
    id: 'sinister-strike', name: 'Sinister Strike', icon: 'spell_shadow_ritualofsacrifice', category: 'builder',
    cost: 45, cooldown: 0, onGcd: true, comboPoints: 1,
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'An instant strike that causes extra damage. Awards 1 combo point.' },
    verified: false,
  },
  {
    id: 'backstab', name: 'Backstab', icon: 'ability_backstab', category: 'builder',
    cost: 60, cooldown: 0, onGcd: true, comboPoints: 1,
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'Backstab the target, causing heavy weapon damage. Must be behind the target. Requires a dagger. Awards 1 combo point.' },
    verified: false,
  },
  {
    id: 'hemorrhage', name: 'Hemorrhage', icon: 'spell_shadow_lifedrain', category: 'builder',
    cost: 35, cooldown: 0, onGcd: true, comboPoints: 1, requiresTalent: 'hemorrhage',
    auras: [{ id: 'hemorrhage', name: 'Hemorrhage', target: 'target', category: 'other', duration: 15 }],
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'An instant strike that damages the opponent and causes the target to hemorrhage, increasing physical damage taken. Lasts 30 charges or 15 sec. Awards 1 combo point.' },
    verified: false,
  },
  {
    id: 'ghostly-strike', name: 'Ghostly Strike', icon: 'spell_shadow_curse', category: 'builder',
    cost: 40, cooldown: 20, onGcd: true, comboPoints: 1, requiresTalent: 'ghostly-strike',
    auras: [
      { id: 'ghostly-strike', name: 'Ghostly Strike', target: 'self', category: 'buff', duration: 7 },
      { id: 'ghostly-opening', name: 'Ambush/Garrote ready', target: 'self', category: 'buff', duration: 7, allowsWithoutStealth: ['ambush', 'garrote'], note: 'Next Ambush or Garrote within 7 sec needs no Stealth' },
    ],
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'A strike that deals damage and increases your chance to dodge by 15% for 7 sec. Awards 1 combo point.' },
    verified: false,
  },
  {
    id: 'shank', name: 'Shank', icon: 'ability_theblackarrow', category: 'utility',
    cost: 5, cooldown: 10, onGcd: true, energyGain: 25,
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'Instantly strike with your off-hand weapon, dealing 50% weapon damage and generating 25 Energy. Shank cannot Miss.' },
    verified: false,
  },
  {
    id: 'gouge', name: 'Gouge', icon: 'ability_gouge', category: 'builder',
    cost: 45, cooldown: 10, onGcd: true, comboPoints: 1,
    auras: [{ id: 'gouge', name: 'Gouge', target: 'target', category: 'incapacitate', duration: 4, breaksOnDamage: true, drCategory: 'incapacitate', note: 'Breaks on damage' }],
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'Causes damage, incapacitating the opponent for 4 sec. Any damage caused will revive the target. Awards 1 combo point.' },
    verified: false,
  },

  {
    id: 'mutilate', name: 'Mutilate', icon: 'ability_rogue_shadowstrikes', category: 'builder',
    cost: 60, cooldown: 0, onGcd: true, comboPoints: 2, requiresTalent: 'mutilate',
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'Instantly attacks with both weapons. Awards 2 combo points.' },
    verified: false,
  },

  // ── Finishers ────────────────────────────────────────────
  {
    id: 'kidney-shot', name: 'Kidney Shot', icon: 'ability_rogue_kidneyshot', category: 'finisher',
    cost: 25, cooldown: 20, onGcd: true, finisher: true,
    auras: [{ id: 'kidney-shot', name: 'Kidney Shot', target: 'target', category: 'stun', duration: 2, perComboPoint: 1, drCategory: 'kidney-shot' }],
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'Finishing move that stuns the target. Lasts longer per combo point:\n1 point: 2 sec\n2 points: 3 sec\n3 points: 4 sec\n4 points: 5 sec\n5 points: 6 sec' },
    verified: false,
  },
  {
    id: 'eviscerate', name: 'Eviscerate', icon: 'ability_rogue_eviscerate', category: 'finisher',
    cost: 35, cooldown: 0, onGcd: true, finisher: true,
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'Finishing move that causes damage per combo point.' },
    verified: false,
  },
  {
    id: 'death-mark', name: 'Death Mark', icon: 'ability_creature_cursed_02', category: 'finisher',
    cost: 25, cooldown: 10, onGcd: true, finisher: true, requiresTalent: 'death-mark',
    auras: [{ id: 'death-mark', name: 'Death Mark', target: 'target', category: 'other', duration: 6, note: 'Stored damage is dealt when it ends' }],
    tooltip: { range: '20 yd range', castTime: 'Instant', text: 'Finishing move that marks the target, storing a portion of the damage dealt by your attacks per combo point (12% per point). Garrote and Rupture damage is stored at twice the rate. After 6 sec, the stored damage is dealt.' },
    verified: false,
  },
  {
    id: 'slice-and-dice', name: 'Slice and Dice', icon: 'ability_rogue_slicedice', category: 'finisher',
    cost: 25, cooldown: 0, onGcd: true, finisher: true, entersCombat: false,
    auras: [{ id: 'slice-and-dice', name: 'Slice and Dice', target: 'self', category: 'buff', duration: 9, perComboPoint: 3 }],
    tooltip: { range: 'Self', castTime: 'Instant', text: 'Finishing move that increases melee attack speed by 20%. Lasts longer per combo point:\n1 point: 9 sec\n2 points: 12 sec\n3 points: 15 sec\n4 points: 18 sec\n5 points: 21 sec' },
    verified: false,
  },
  {
    id: 'rupture', name: 'Rupture', icon: 'ability_rogue_rupture', category: 'finisher',
    cost: 25, cooldown: 0, onGcd: true, finisher: true,
    auras: [{ id: 'rupture', name: 'Rupture', target: 'target', category: 'bleed', duration: 8, perComboPoint: 2, tickEvery: 2 }],
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'Finishing move that causes damage over time. Lasts longer per combo point:\n1 point: 8 sec\n2 points: 10 sec\n3 points: 12 sec\n4 points: 14 sec\n5 points: 16 sec' },
    verified: false,
  },
  {
    id: 'expose-armor', name: 'Expose Armor', icon: 'ability_warrior_riposte', category: 'finisher',
    cost: 25, cooldown: 0, onGcd: true, finisher: true,
    auras: [{ id: 'expose-armor', name: 'Expose Armor', target: 'target', category: 'other', duration: 30 }],
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'Finishing move that exposes the target, reducing armor per combo point. Lasts 30 sec.' },
    verified: false,
  },

  // ── Utility ──────────────────────────────────────────────
  {
    id: 'kick', name: 'Kick', icon: 'ability_kick', category: 'utility',
    cost: 25, cooldown: 10, onGcd: true,
    tooltip: { range: 'Melee Range', castTime: 'Instant', text: 'A quick kick that interrupts spellcasting and prevents any spell in that school from being cast for 5 sec.' },
    verified: false,
  },
  {
    id: 'blind', name: 'Blind', icon: 'spell_shadow_mindsteal', category: 'cooldown',
    cost: 30, cooldown: 300, onGcd: true,
    auras: [{ id: 'blind', name: 'Blind', target: 'target', category: 'incapacitate', duration: 10, breaksOnDamage: true, drCategory: 'blind', note: 'Breaks on damage' }],
    tooltip: { range: '10 yd range', castTime: 'Instant', text: 'Blinds the target, causing it to wander disoriented for up to 10 sec. Any damage caused will remove the effect.' },
    verified: false,
  },
  {
    id: 'distract', name: 'Distract', icon: 'ability_rogue_distract', category: 'utility',
    cost: 30, cooldown: 30, onGcd: true, breaksStealth: false,
    tooltip: { range: '30 yd range', castTime: 'Instant', text: 'Throws a distraction, attracting the attention of all nearby enemies. Does not break stealth.' },
    verified: false,
  },
  {
    id: 'sprint', name: 'Sprint', icon: 'ability_rogue_sprint', category: 'utility',
    cost: 0, cooldown: 300, onGcd: true, breaksStealth: false,
    auras: [{ id: 'sprint', name: 'Sprint', target: 'self', category: 'buff', duration: 15 }],
    tooltip: { range: 'Self', castTime: 'Instant', text: 'Increases movement speed by 70% for 15 sec. Does not break stealth.' },
    verified: false,
  },
  {
    id: 'evasion', name: 'Evasion', icon: 'spell_shadow_shadowward', category: 'utility',
    cost: 0, cooldown: 300, onGcd: true, breaksStealth: false,
    auras: [{ id: 'evasion', name: 'Evasion', target: 'self', category: 'buff', duration: 15 }],
    tooltip: { range: 'Self', castTime: 'Instant', text: 'The rogue\'s dodge chance will increase by 50% for 15 sec.' },
    verified: false,
  },
  {
    id: 'stealth', name: 'Stealth', icon: 'ability_stealth', category: 'utility',
    cost: 0, cooldown: 10, onGcd: false, breaksStealth: false, entersStealth: true, requiresOutOfCombat: true,
    tooltip: { range: 'Self', castTime: 'Instant', text: 'Allows the rogue to sneak around, but reduces your speed by 30%. Lasts until cancelled.' },
    verified: false,
  },
  {
    id: 'vanish', name: 'Vanish', icon: 'ability_vanish', category: 'cooldown',
    cost: 0, cooldown: 300, onGcd: false, breaksStealth: false, entersStealth: true, leavesCombat: true,
    tooltip: { range: 'Self', castTime: 'Instant', text: 'Allows the rogue to vanish from sight, entering an improved stealth mode for 10 sec. Also breaks movement impairing effects.' },
    verified: false,
  },

  // ── Cooldowns (mostly off the GCD) ───────────────────────
  {
    id: 'cold-blood', name: 'Cold Blood', icon: 'spell_ice_lament', category: 'cooldown',
    cost: 0, cooldown: 180, onGcd: false, breaksStealth: false, requiresTalent: 'cold-blood',
    auras: [{ id: 'cold-blood', name: 'Cold Blood', target: 'self', category: 'buff', duration: 30, consumedBy: ['sinister-strike', 'backstab', 'ambush', 'eviscerate', 'mutilate'], note: 'Used up by your next Sinister Strike, Backstab, Ambush, Eviscerate or Mutilate' }],
    tooltip: { castTime: 'Instant', text: 'When activated, increases the critical strike chance of your next offensive ability by 100%.' },
    verified: false,
  },
  {
    id: 'adrenaline-rush', name: 'Adrenaline Rush', icon: 'spell_shadow_shadowworddominate', category: 'cooldown',
    cost: 0, cooldown: 300, onGcd: true, breaksStealth: false, requiresTalent: 'adrenaline-rush',
    auras: [{ id: 'adrenaline-rush', name: 'Adrenaline Rush', target: 'self', category: 'buff', duration: 15, regenMultiplier: 2 }],
    tooltip: { range: 'Self', castTime: 'Instant', text: 'Increases your Energy regeneration rate by 100% for 15 sec.' },
    verified: false,
  },
  {
    id: 'blade-flurry', name: 'Blade Flurry', icon: 'ability_warrior_punishingblow', category: 'cooldown',
    cost: 25, cooldown: 120, onGcd: true, breaksStealth: false, requiresTalent: 'blade-flurry',
    auras: [{ id: 'blade-flurry', name: 'Blade Flurry', target: 'self', category: 'buff', duration: 15 }],
    tooltip: { range: 'Self', castTime: 'Instant', text: 'Increases your attack speed by 20%. In addition, attacks strike an additional nearby opponent. Lasts 15 sec.' },
    verified: false,
  },
  {
    id: 'preparation', name: 'Preparation', icon: 'spell_shadow_antishadow', category: 'cooldown',
    cost: 0, cooldown: 600, onGcd: false, breaksStealth: false, requiresTalent: 'preparation', resetsCooldowns: true,
    tooltip: { castTime: 'Instant', text: 'When activated, this ability immediately finishes the cooldown on your other Rogue abilities.' },
    verified: false,
  },
  // ── Consumables ──────────────────────────────────────────
  {
    id: 'thistle-tea', name: 'Thistle Tea', icon: 'inv_drink_milk_05', category: 'consumable',
    cost: 0, cooldown: 300, onGcd: false, breaksStealth: false, entersCombat: false, energyGain: 100,
    tooltip: { range: 'Self', castTime: 'Instant', text: 'Use: Instantly restores 100 energy. (5 Min Cooldown)' },
    verified: false,
  },

  // ── Racials (only usable by that race; all instant and off the GCD) ──
  {
    id: 'blood-fury', name: 'Blood Fury', icon: 'racial_orc_berserkerstrength', category: 'racial', requiresRace: 'orc',
    cost: 0, cooldown: 120, onGcd: false, breaksStealth: false,
    auras: [{ id: 'blood-fury', name: 'Blood Fury', target: 'self', category: 'buff', duration: 15 }],
    tooltip: { castTime: 'Instant', text: 'Increases Attack Power and Spell Power by 10% for 15 sec.' },
    verified: false,
  },
  {
    id: 'berserking', name: 'Berserking', icon: 'racial_troll_berserk', category: 'racial', requiresRace: 'troll',
    cost: 0, cooldown: 180, onGcd: false, breaksStealth: false,
    auras: [{ id: 'berserking', name: 'Berserking', target: 'self', category: 'buff', duration: 15 }],
    tooltip: { castTime: 'Instant', text: 'Increases your spellcasting and attack speed by 10% for 15 sec.' },
    verified: false,
  },
  {
    id: 'eureka', name: 'Eureka!', icon: 'inv_gnometoy', category: 'racial', requiresRace: 'gnome',
    cost: 0, cooldown: 120, onGcd: false, breaksStealth: false,
    auras: [{
      id: 'eureka', name: 'Eureka!', target: 'self', category: 'buff', duration: 8, costMultiplier: 0.9,
      costAffects: ['ambush', 'sinister-strike', 'backstab', 'hemorrhage', 'ghostly-strike', 'mutilate', 'gouge', 'eviscerate'],
      note: 'Energy cost −10% (rounded down) on non-periodic damaging abilities',
    }],
    tooltip: { castTime: 'Instant', text: 'Your non-periodic damaging abilities have their Energy cost reduced by 10% and deal 10% more damage for 8 sec.' },
    verified: false,
  },
  {
    id: 'elunes-light', name: "Elune's Light", icon: 'spell_nature_moonglow', category: 'racial', requiresRace: 'night-elf',
    cost: 0, cooldown: 180, onGcd: false, breaksStealth: false,
    auras: [{ id: 'elunes-light', name: "Elune's Light", target: 'self', category: 'buff', duration: 15 }],
    tooltip: { castTime: 'Instant', text: 'Increases your critical strike chance with all spells and attacks by 10% for 15 sec.' },
    verified: false,
  },
];

interface Generated {
  spellId: number;
  name: string;
  icon: string;
  cost: number;
  cooldown: number;
  range?: string;
  castTime?: string;
  description: string;
  requiresStealth: boolean;
  comboPoints?: number;
  durationByCp?: number[];
  duration?: number;
}

/** Overlay Wowhead numbers and text on the hand-written mechanics. */
function withGenerated(a: Ability, g: Generated | undefined): Ability {
  if (!g) return a;
  const auras = a.auras?.map((aura, i) => {
    if (i > 0) return aura;
    if (g.durationByCp) return { ...aura, duration: g.durationByCp[0], perComboPoint: undefined, durationByCp: g.durationByCp };
    if (g.duration !== undefined) return { ...aura, duration: g.duration };
    return aura;
  });
  return {
    ...a,
    name: g.name,
    icon: g.icon,
    cost: g.cost,
    cooldown: g.cooldown,
    comboPoints: a.finisher ? undefined : (g.comboPoints ?? a.comboPoints),
    requiresStealth: a.requiresStealth ?? g.requiresStealth,
    auras,
    spellId: g.spellId,
    tooltip: { range: g.range ?? a.tooltip.range, castTime: g.castTime ?? a.tooltip.castTime, text: g.description },
    verified: true,
  };
}

const GEN = generated as Record<string, Generated>;
/** Abilities that hit the target when cast (Garrote and Rupture only hurt on their ticks). */
const DAMAGING = new Set(['ambush', 'sinister-strike', 'backstab', 'hemorrhage', 'ghostly-strike', 'shank', 'gouge', 'mutilate', 'eviscerate', 'kick']);
export const ABILITIES: Ability[] = BASE.map((a) => withGenerated(DAMAGING.has(a.id) ? { ...a, dealsDamage: true } : a, GEN[a.id]));

export const wowheadUrl = (a: Ability) => (a.spellId ? `https://www.wowhead.com/forever/spell=${a.spellId}` : undefined);

export const ABILITY_BY_ID: Record<string, Ability> = Object.fromEntries(ABILITIES.map((a) => [a.id, a]));

/** Icons are downloaded from Wowhead into public/icons by scripts/fetch-icons.mjs and served with the app. */
export const iconUrl = (icon: string) => `${import.meta.env.BASE_URL}icons/${icon}.jpg`;
