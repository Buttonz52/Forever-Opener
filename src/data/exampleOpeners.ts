import type { Opener } from '../state';

/** The talent build these examples were made for: 16/5/30 Subtlety (Hemorrhage, Premeditation, Ghostly Strike,
 *  Preparation, Cold Blood, Boot Knife 5/5, Initiative 3/3), from the example Wowhead link. */
export const EXAMPLE_TALENTS: Record<string, number> = {"malice": 5, "ruthlessness": 3, "improved-expose-armor": 2, "vigor": 2, "blood-splatter": 1, "lethality": 2, "cold-blood": 1, "coup-de-grace": 3, "efficient-strikes": 2, "opportunity": 5, "dirty-deeds": 2, "camouflage": 3, "improved-ambush": 3, "initiative": 3, "premeditation": 1, "serrated-blades": 3, "elusiveness": 2, "ghostly-strike": 1, "preparation": 1, "hemorrhage": 1, "boot-knife": 5};

/** Shown on the timeline the first time the app opens, and kept in Saved openers (deletable like any save). */
export const EXAMPLE_OPENER: Opener = {
  name: 'Cheap Shot stun lock',
  plan: [{ uid: 'ex0-0', abilityId: 'cheap-shot', requestedAt: 0 }, { uid: 'ex0-1', abilityId: 'hemorrhage', requestedAt: 10 }, { uid: 'ex0-2', abilityId: 'hemorrhage', requestedAt: 20 }, { uid: 'ex0-3', abilityId: 'kidney-shot', requestedAt: 40 }],
};
