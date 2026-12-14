import type { Opener } from '../state';

/** The talent build these examples were made for: 16/5/30 Subtlety (Hemorrhage, Premeditation, Ghostly Strike,
 *  Preparation, Cold Blood, Boot Knife 5/5, Initiative 3/3), from the example Wowhead link. */
export const EXAMPLE_TALENTS: Record<string, number> = {"malice": 5, "ruthlessness": 3, "improved-expose-armor": 2, "vigor": 2, "blood-splatter": 1, "lethality": 2, "cold-blood": 1, "coup-de-grace": 3, "efficient-strikes": 2, "opportunity": 5, "dirty-deeds": 2, "camouflage": 3, "improved-ambush": 3, "initiative": 3, "premeditation": 1, "serrated-blades": 3, "elusiveness": 2, "ghostly-strike": 1, "preparation": 1, "hemorrhage": 1, "boot-knife": 5};

export interface ExampleOpener extends Opener { about: string }

export const EXAMPLE_OPENERS: ExampleOpener[] = [
  {
    name: "Cheap Shot stun lock",
    about: "The basic 10-second stun chain: Cheap Shot, two Hemorrhages to 5 points, Kidney Shot the moment Cheap Shot ends.",
    plan: [{ uid: 'ex0-0', abilityId: 'cheap-shot', requestedAt: 0 }, { uid: 'ex0-1', abilityId: 'hemorrhage', requestedAt: 10 }, { uid: 'ex0-2', abilityId: 'hemorrhage', requestedAt: 20 }, { uid: 'ex0-3', abilityId: 'kidney-shot', requestedAt: 40 }],
  },
  {
    name: "Premeditation into Kidney",
    about: "Premeditation + Cheap Shot gives 5 points at once. Pool energy, then Kidney Shot as Cheap Shot ends, and build again with full energy.",
    plan: [{ uid: 'ex1-0', abilityId: 'premeditation', requestedAt: 0 }, { uid: 'ex1-1', abilityId: 'cheap-shot', requestedAt: 0 }, { uid: 'ex1-2', abilityId: 'kidney-shot', requestedAt: 40 }, { uid: 'ex1-3', abilityId: 'hemorrhage', requestedAt: 50 }, { uid: 'ex1-4', abilityId: 'hemorrhage', requestedAt: 60 }],
  },
  {
    name: "Garrote into Kidney",
    about: "Open with the Garrote bleed instead of a stun, build to 5 and Kidney Shot. The target is free for the first 4 seconds.",
    plan: [{ uid: 'ex2-0', abilityId: 'garrote', requestedAt: 0 }, { uid: 'ex2-1', abilityId: 'hemorrhage', requestedAt: 10 }, { uid: 'ex2-2', abilityId: 'hemorrhage', requestedAt: 20 }, { uid: 'ex2-3', abilityId: 'hemorrhage', requestedAt: 30 }, { uid: 'ex2-4', abilityId: 'kidney-shot', requestedAt: 40 }],
  },
  {
    name: "Ambush burst",
    about: "Premeditation and Cold Blood, then a guaranteed-crit Ambush, one Hemorrhage and a 5-point Eviscerate. All damage, no stun.",
    plan: [{ uid: 'ex3-0', abilityId: 'premeditation', requestedAt: 0 }, { uid: 'ex3-1', abilityId: 'cold-blood', requestedAt: 0 }, { uid: 'ex3-2', abilityId: 'ambush', requestedAt: 0 }, { uid: 'ex3-3', abilityId: 'hemorrhage', requestedAt: 10 }, { uid: 'ex3-4', abilityId: 'eviscerate', requestedAt: 20 }],
  },
  {
    name: "Sap, pool, Cheap Shot",
    about: "Sap first (it doesn't start combat), leave it for 10 s so the heartbeat can't break it, then open at full energy with Poised into the normal stun chain.",
    plan: [{ uid: 'ex4-0', abilityId: 'sap', requestedAt: 0 }, { uid: 'ex4-1', abilityId: 'cheap-shot', requestedAt: 100 }, { uid: 'ex4-2', abilityId: 'hemorrhage', requestedAt: 110 }, { uid: 'ex4-3', abilityId: 'hemorrhage', requestedAt: 120 }, { uid: 'ex4-4', abilityId: 'kidney-shot', requestedAt: 140 }],
  },
  {
    name: "Shank Boot Knife Kidney",
    about: "Boot Knife 5/5 Shank gives 2 points, 20 energy back and a 10-energy-cheaper Kidney Shot.",
    plan: [{ uid: 'ex5-0', abilityId: 'cheap-shot', requestedAt: 0 }, { uid: 'ex5-1', abilityId: 'shank', requestedAt: 10 }, { uid: 'ex5-2', abilityId: 'kidney-shot', requestedAt: 40 }, { uid: 'ex5-3', abilityId: 'hemorrhage', requestedAt: 50 }],
  },
  {
    name: "Ghostly Strike into Ambush",
    about: "Cheap Shot, then Ghostly Strike opens a 7-second window to Ambush out of stealth. Kidney Shot waits half a second for energy.",
    plan: [{ uid: 'ex6-0', abilityId: 'cheap-shot', requestedAt: 0 }, { uid: 'ex6-1', abilityId: 'ghostly-strike', requestedAt: 10 }, { uid: 'ex6-2', abilityId: 'ambush', requestedAt: 20 }, { uid: 'ex6-3', abilityId: 'kidney-shot', requestedAt: 40 }],
  },
  {
    name: "Vanish double stun",
    about: "Full stun chain, then Vanish as Kidney Shot ends for a second Cheap Shot. It lasts only 2 seconds (\u00bd diminishing returns).",
    plan: [{ uid: 'ex7-0', abilityId: 'cheap-shot', requestedAt: 0 }, { uid: 'ex7-1', abilityId: 'hemorrhage', requestedAt: 10 }, { uid: 'ex7-2', abilityId: 'hemorrhage', requestedAt: 20 }, { uid: 'ex7-3', abilityId: 'kidney-shot', requestedAt: 40 }, { uid: 'ex7-4', abilityId: 'vanish', requestedAt: 100 }, { uid: 'ex7-5', abilityId: 'cheap-shot', requestedAt: 100 }, { uid: 'ex7-6', abilityId: 'hemorrhage', requestedAt: 110 }, { uid: 'ex7-7', abilityId: 'hemorrhage', requestedAt: 120 }],
  },
  {
    name: "Blind, restealth, Sap reset",
    about: "Stun chain, Blind as Kidney Shot ends, restealth when combat drops, Sap before Blind runs out, leave Sap for 10 s, then a full-length Cheap Shot (stun diminishing returns have reset by then).",
    plan: [{ uid: 'ex8-0', abilityId: 'cheap-shot', requestedAt: 0 }, { uid: 'ex8-1', abilityId: 'hemorrhage', requestedAt: 10 }, { uid: 'ex8-2', abilityId: 'hemorrhage', requestedAt: 20 }, { uid: 'ex8-3', abilityId: 'kidney-shot', requestedAt: 40 }, { uid: 'ex8-4', abilityId: 'blind', requestedAt: 100 }, { uid: 'ex8-5', abilityId: 'stealth', requestedAt: 160 }, { uid: 'ex8-6', abilityId: 'sap', requestedAt: 195 }, { uid: 'ex8-7', abilityId: 'cheap-shot', requestedAt: 295 }, { uid: 'ex8-8', abilityId: 'hemorrhage', requestedAt: 305 }, { uid: 'ex8-9', abilityId: 'hemorrhage', requestedAt: 315 }],
  },
];
