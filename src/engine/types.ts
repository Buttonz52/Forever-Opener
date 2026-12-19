// Core data model. Times inside the engine are integer deciseconds (1 ds = 0.1 s)
// so that energy regen (1 energy per 0.1 s by default) stays exact.

export type AuraTarget = 'self' | 'target';
export type AuraCategory = 'stun' | 'incapacitate' | 'bleed' | 'snare' | 'buff' | 'stealth' | 'other';

export interface AuraSpec {
  id: string;
  name: string;
  target: AuraTarget;
  category: AuraCategory;
  /** Base duration in seconds (for finishers: the duration at 1 combo point unless durationByCp is set). */
  duration: number;
  /** Finishers: extra seconds per combo point beyond the first. */
  perComboPoint?: number;
  /** Finishers: explicit duration table indexed by combo points spent (index 0 = 1 CP). */
  durationByCp?: number[];
  /** Multiplies energy regen while active on self (e.g. Adrenaline Rush = 2). */
  regenMultiplier?: number;
  /** While active on self, multiplies the energy cost of affected abilities (Eureka! = 0.9). */
  costMultiplier?: number;
  /** While active on self, adds to the energy cost of affected abilities (Boot Knife = -10). */
  costDelta?: number;
  /** Which abilities the cost change applies to: a list of ability ids, or every finisher. */
  costAffects?: string[] | 'finishers';
  /** While active on self, these abilities don't need Stealth (Ghostly Strike → Ambush, Garrote). Used up by that cast. */
  allowsWithoutStealth?: string[];
  /** The aura ends as soon as an affected ability is cast (e.g. "your next finisher"). */
  consumedOnUse?: boolean;
  /** Self buff that ends when one of these abilities is cast (Cold Blood). */
  consumedBy?: string[];
  /** Ends early when the player leaves stealth etc. Purely informational for now. */
  note?: string;
  /** Bleeds: seconds between damage ticks, first tick one interval after it is applied. */
  tickEvery?: number;
  /** Sap, Gouge, Blind: any damage ends it. */
  breaksOnDamage?: boolean;
  /** Diminishing-returns category: repeats within 20 s of the last one ending last ½, then ¼, then not at all. */
  drCategory?: string;
}

export type AbilityCategory = 'opener' | 'builder' | 'finisher' | 'utility' | 'cooldown' | 'racial' | 'consumable';

export interface Ability {
  /** Advice from the planner, shown in the tooltip (e.g. Sap's 10-second rule). */
  plannerTip?: string;
  id: string;
  name: string;
  /** Wowhead/zamimg icon name, e.g. "ability_cheapshot". */
  icon: string;
  category: AbilityCategory;
  /** Energy cost. */
  cost: number;
  /** Cooldown in seconds (0 = none). */
  cooldown: number;
  /** Triggers (and is blocked by) the global cooldown. */
  onGcd: boolean;
  /** Its combo points are lost if not added to or spent within this many seconds (Premeditation). */
  comboPointsExpire?: number;
  /** Energy given back when cast (Shank). */
  energyGain?: number;
  /** Combo points awarded. */
  comboPoints?: number;
  /** Consumes all combo points, needs at least one. */
  finisher?: boolean;
  requiresStealth?: boolean;
  /** Defaults to true for anything that is not explicitly false. */
  breaksStealth?: boolean;
  entersStealth?: boolean;
  /** Combo points given back when used with 5 (Improved Expose Armor). */
  refundAtFive?: number;
  /** Takes you out of combat (Vanish). */
  leavesCombat?: boolean;
  /** Hits the target when cast, which breaks Sap, Gouge and Blind. */
  dealsDamage?: boolean;
  /** Can only be used out of combat (Stealth). */
  requiresOutOfCombat?: boolean;
  /** Override whether casting this puts you in combat. Default: anything not Self-range that breaks stealth. */
  entersCombat?: boolean;
  /** Finishes the cooldown of every other ability (Preparation). */
  resetsCooldowns?: boolean;
  /** Racial: only available to this race id. */
  requiresRace?: string;
  /** Only available if this talent has at least one point. */
  requiresTalent?: string;
  auras?: AuraSpec[];
  tooltip: { range?: string; castTime?: string; text: string };
  spellId?: number;
  /** false until imported/checked against real Forever data. */
  verified: boolean;
}

/** A change to abilities or the player, produced by talents, race or custom config. */
export type Modifier =
  | { type: 'cost'; ability: string; delta: number }
  | { type: 'cooldown'; ability: string; delta: number }
  | { type: 'costMultiplier'; ability: string; value: number }
  | { type: 'cooldownMultiplier'; ability: string; value: number }
  /** Combo points given back when this finisher is used with 5 (Improved Expose Armor). */
  | { type: 'refundAtFive'; ability: string; delta: number }
  /** Extra energy off Poised (Composure). */
  | { type: 'poisedDiscount'; delta: number }
  /** Relentless Strikes 5/5: a finisher spending 5 combo points always restores this much energy. */
  | { type: 'finisherEnergyAtFive'; delta: number }
  /** Seal Fate 3/3: a guaranteed crit (Cold Blood) on a combo point builder adds 1 more point. */
  | { type: 'coldBloodBonusComboPoint' }
  | { type: 'comboPoints'; ability: string; delta: number }
  | { type: 'auraDuration'; aura: string; delta?: number; multiplier?: number }
  | { type: 'maxEnergy'; delta: number }
  | { type: 'maxEnergyMultiplier'; value: number }
  | { type: 'regenMultiplier'; value: number }
  | { type: 'energyGain'; ability: string; delta: number }
  | { type: 'addAura'; ability: string; aura: AuraSpec }
  | { type: 'unlock'; ability: string };

export interface PlanItem {
  uid: string;
  abilityId: string;
  /** Where the user dropped it, in deciseconds. The engine may push it later. */
  requestedAt: number;
}

export type DelayReason = 'gcd' | 'energy' | 'cooldown' | 'order';

export interface CastResult {
  uid: string;
  abilityId: string;
  requestedAt: number;
  /** Actual cast time in deciseconds. */
  at: number;
  delay: number;
  delayReasons: DelayReason[];
  /** Earliest time allowed by order, GCD and cooldown (before waiting for energy). */
  readyAt: number;
  /** Energy available at readyAt. */
  energyAtReady: number;
  energyBefore: number;
  energyAfter: number;
  cpBefore: number;
  cpAfter: number;
  cpSpent: number;
  /** Poised took 10 energy off this cast (out of combat at max energy). */
  poised?: boolean;
  /** Set when the cast is impossible (not stealthed, no combo points, never enough energy…). Invalid casts are skipped. */
  invalid?: string;
}

export interface AuraInstance {
  key: string;
  auraId: string;
  name: string;
  target: AuraTarget;
  category: AuraCategory;
  start: number;
  end: number;
  sourceUid: string;
  sourceAbility: string;
  /** Bleed tick times (deciseconds). */
  ticks?: number[];
  /** What ended a breaks-on-damage effect early. */
  brokenBy?: string;
  /** Set when a reapplication cut this one short: when it would otherwise have run out. */
  fullEnd?: number;
  /** Diminishing returns step when applied: 0 full, 1 half, 2 quarter, 3 immune. */
  dr?: number;
}

export interface SimResult {
  casts: CastResult[];
  auras: AuraInstance[];
  /** energy[t] for every decisecond t in [0, length]. */
  energy: number[];
  /** combo points at each decisecond. */
  comboPoints: number[];
  /** stealthed at each decisecond. */
  stealth: boolean[];
  /** in combat at each decisecond. */
  combat: boolean[];
  /** Poised is up (out of combat, max energy) at each decisecond. */
  poised: boolean[];
  /** Energy Poised takes off (10, more with Composure). */
  poisedDiscount: number;
  length: number;
  maxEnergy: number;
}
