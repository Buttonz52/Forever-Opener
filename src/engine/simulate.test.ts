import { describe, expect, it } from 'vitest';
import { simulate } from './simulate';
import { DEFAULT_CONFIG, resolveConfig, type PlayerConfig } from './config';
import type { PlanItem } from './types';

/** Poised is off here so the other rules can be tested on their own; it has its own tests below. */
const cfg = (over: Partial<PlayerConfig> = {}) => ({ ...resolveConfig({ ...DEFAULT_CONFIG, ...over }), poised: false });
const real = (over: Partial<PlayerConfig> = {}) => resolveConfig({ ...DEFAULT_CONFIG, ...over });
/** Same config with 10× regen, to take energy out of a test. */
const fast = (over: Partial<PlayerConfig> = {}) => {
  const r = cfg(over);
  return { ...r, regenPerDs: r.regenPerDs * 10 };
};
let n = 0;
const p = (abilityId: string, seconds: number): PlanItem => ({ uid: `u${n++}`, abilityId, requestedAt: Math.round(seconds * 10) });
const at = (r: ReturnType<typeof simulate>, i: number) => r.casts[i].at / 10;

describe('energy', () => {
  it('regenerates 1 energy per 0.1 s up to the cap', () => {
    const r = simulate([p('cheap-shot', 0)], cfg());
    expect(r.energy[0]).toBe(40); // 100 - 60
    expect(r.energy[10]).toBe(50);
    expect(r.energy[60]).toBe(100);
    expect(r.energy[100]).toBe(100);
  });

  it('gnome has 105 max energy', () => {
    expect(cfg({ race: 'gnome' }).maxEnergy).toBe(105);
    expect(cfg({ race: 'gnome', talents: { vigor: 2 } }).maxEnergy).toBe(115); // flat: 100 + 5 + 10
  });

  it('delays a cast until there is enough energy', () => {
    // Gnome: CS at 0 (105→45), SnD needs no CP issue... use builders
    const r = simulate([p('cheap-shot', 0), p('sinister-strike', 1), p('sinister-strike', 2)], cfg({ race: 'gnome' }));
    expect(at(r, 0)).toBe(0);
    expect(at(r, 1)).toBe(1); // 45+10 = 55 ≥ 45 → 10 left
    expect(at(r, 2)).toBe(4.5); // 10 + 10*t ≥ 45 → t = 3.5 s after 1.0
    expect(r.casts[2].delayReasons).toContain('energy');
    expect(r.casts[2].delay).toBe(25);
  });

  it('applies talent cost reductions', () => {
    const rc = cfg({ talents: { 'efficient-strikes': 2 } });
    expect(rc.abilities['sinister-strike'].cost).toBe(40);
    expect(rc.abilities.hemorrhage.cost).toBe(30);
  });

  it('doubles regen during Adrenaline Rush', () => {
    const r = simulate([p('cheap-shot', 0), p('adrenaline-rush', 1)], cfg({ talents: { 'adrenaline-rush': 1 } }));
    // 40 at 0, 50 at 1.0, then +2 per tick
    expect(r.energy[10]).toBe(50);
    expect(r.energy[20]).toBe(70);
  });
});

describe('global cooldown and ordering', () => {
  it('pushes two GCD abilities dropped at the same time 1 s apart', () => {
    const r = simulate([p('sinister-strike', 0), p('sinister-strike', 0)], cfg({ startStealthed: false }));
    expect(at(r, 0)).toBe(0);
    expect(at(r, 1)).toBe(1);
    expect(r.casts[1].delayReasons).toContain('gcd');
  });

  it('lets off-GCD abilities share a moment with a GCD ability', () => {
    const r = simulate([p('premeditation', 0), p('cheap-shot', 0)], cfg({ talents: { premeditation: 1 } }));
    expect(at(r, 0)).toBe(0);
    expect(at(r, 1)).toBe(0);
    expect(r.casts[1].cpAfter).toBe(4);
  });

  it('respects ability cooldowns', () => {
    const r = simulate([p('sinister-strike', 0), p('kidney-shot', 1), p('sinister-strike', 2), p('kidney-shot', 3)], fast({ startStealthed: false }));
    expect(at(r, 3)).toBe(21);
    expect(r.casts[3].delayReasons).toContain('cooldown');
  });
});

describe('validation', () => {
  it('rejects stealth openers after stealth is broken', () => {
    const r = simulate([p('sinister-strike', 0), p('cheap-shot', 1)], cfg());
    expect(r.casts[1].invalid).toMatch(/Stealth/);
  });

  it('rejects finishers with no combo points', () => {
    const r = simulate([p('eviscerate', 0)], cfg());
    expect(r.casts[0].invalid).toMatch(/combo point/);
  });

  it('rejects talent abilities without the talent', () => {
    const r = simulate([p('hemorrhage', 0)], cfg());
    expect(r.casts[0].invalid).toMatch(/talent/);
  });
});

describe('auras', () => {
  it('scales finisher durations by combo points and talents', () => {
    const r = simulate([p('cheap-shot', 0), p('sinister-strike', 1), p('kidney-shot', 2)], fast());
    const ks = r.auras.find((a) => a.auraId === 'kidney-shot')!;
    expect((ks.end - ks.start) / 10).toBe(4); // 3 CP → 4 s
    const r2 = simulate([p('cheap-shot', 0), p('slice-and-dice', 1)], cfg({ talents: { 'improved-slice-and-dice': 3 } }));
    const snd = r2.auras.find((a) => a.auraId === 'slice-and-dice')!;
    expect((snd.end - snd.start) / 10).toBe(17.4); // 2 CP: 12 s × 1.45
  });

  it('refreshes an aura that is reapplied', () => {
    const r = simulate([p('cheap-shot', 0), p('rupture', 1), p('sinister-strike', 2), p('rupture', 3)], fast());
    const ruptures = r.auras.filter((a) => a.auraId === 'rupture');
    expect(ruptures[0].end).toBe(ruptures[1].start);
  });
});

describe('delay reporting', () => {
  it('separates being pushed by earlier casts from waiting for energy', () => {
    // Human, 100 energy: CS 0 (→40), SS req 1 (50→5), KS req 2 → GCD ok at 2.0 with 15 energy, waits to 3.0
    const r = simulate([p('cheap-shot', 0), p('sinister-strike', 1), p('kidney-shot', 1.5)], cfg());
    const ks = r.casts[2];
    expect(ks.readyAt).toBe(20); // GCD after SS
    expect(Math.floor(ks.energyAtReady)).toBe(15);
    expect(ks.at).toBe(30);
    expect(ks.delayReasons).toEqual(['gcd', 'energy']);
  });
});

describe('racials', () => {
  it('are only usable by their race', () => {
    expect(cfg({ race: 'orc' }).available.some((a) => a.id === 'blood-fury')).toBe(true);
    expect(cfg({ race: 'human' }).available.some((a) => a.id === 'blood-fury')).toBe(false);
    const r = simulate([p('blood-fury', 0)], cfg({ race: 'human' }));
    expect(r.casts[0].invalid).toMatch(/another race/);
  });

  it('are off the GCD and keep stealth', () => {
    const r = simulate([p('blood-fury', 0), p('cheap-shot', 0)], cfg({ race: 'orc' }));
    expect(at(r, 1)).toBe(0);
    expect(r.casts[1].invalid).toBeUndefined();
  });

  it('Eureka! cuts damaging ability costs by 10% (rounded down) for 8 s', () => {
    const c = fast({ race: 'gnome' });
    const r = simulate([p('eureka', 0), p('ambush', 0), p('kick', 1), p('sinister-strike', 9)], c);
    const cost = (i: number) => r.casts[i].energyBefore - r.casts[i].energyAfter;
    expect(cost(1)).toBe(Math.floor(c.abilities.ambush.cost * 0.9));
    expect(cost(2)).toBe(c.abilities.kick.cost); // no damage → full cost
    expect(cost(3)).toBe(c.abilities['sinister-strike'].cost); // after 8 s → full cost
  });

});

describe('shank', () => {
  it('costs 5, gives back 25 energy and has a 10 s cooldown', () => {
    const r = simulate([p('cheap-shot', 0), p('shank', 1), p('shank', 2)], cfg());
    expect(r.casts[1].energyBefore).toBe(50); // 40 + 10
    expect(r.casts[1].energyAfter).toBe(70); // 50 - 5 + 25
    expect(at(r, 2)).toBe(11);
    expect(r.casts[2].delayReasons).toContain('cooldown');
  });

  it('Flash of Steel 5/5: +15 energy and 8 s cooldown', () => {
    const r = simulate([p('cheap-shot', 0), p('shank', 1), p('shank', 2)], cfg({ talents: { 'flash-of-steel': 5 } }));
    expect(r.casts[1].energyAfter).toBe(85);
    expect(at(r, 2)).toBe(9);
    expect(cfg({ talents: { 'flash-of-steel': 2 } }).abilities.shank.energyGain).toBe(31);
  });

  it('Boot Knife: 2 combo points and the next finisher costs 10 less, once', () => {
    const r = simulate([p('cheap-shot', 0), p('shank', 1), p('eviscerate', 2), p('sinister-strike', 3), p('eviscerate', 4)], fast({ talents: { 'boot-knife': 5 } }));
    expect(r.casts[1].cpAfter).toBe(4); // 2 from Cheap Shot + 2
    const cost = (i: number) => r.casts[i].energyBefore - r.casts[i].energyAfter;
    expect(cost(2)).toBe(25); // 35 - 10
    expect(cost(4)).toBe(35); // buff used up
  });
});

describe('cooldowns', () => {
  it('a second Kidney Shot waits for the cooldown', () => {
    const r = simulate([p('cheap-shot', 0), p('kidney-shot', 1), p('sinister-strike', 2), p('kidney-shot', 3)], fast());
    const cd = cfg().abilities['kidney-shot'].cooldown;
    expect(at(r, 3)).toBe(1 + cd);
    expect(r.casts[3].delayReasons).toContain('cooldown');
  });
});

describe('boot knife window', () => {
  it('the finisher discount expires after 10 s', () => {
    const r = simulate([p('cheap-shot', 0), p('shank', 1), p('eviscerate', 11.5)], fast({ talents: { 'boot-knife': 1 } }));
    expect(r.casts[2].energyBefore - r.casts[2].energyAfter).toBe(35);
  });
});

describe('death mark', () => {
  it('needs the talent, is a 25-energy finisher with a 6 s mark and 10 s cooldown', () => {
    expect(simulate([p('cheap-shot', 0), p('death-mark', 1)], cfg()).casts[1].invalid).toMatch(/talent/);
    const r = simulate([p('cheap-shot', 0), p('death-mark', 1), p('sinister-strike', 2), p('death-mark', 3)], fast({ talents: { 'death-mark': 1 } }));
    expect(r.casts[1].energyBefore - r.casts[1].energyAfter).toBe(25);
    expect(r.casts[1].cpAfter).toBe(0);
    expect(r.auras.find((a) => a.auraId === 'death-mark')!.end).toBe(r.casts[1].at + 60);
    expect(at(r, 3)).toBe(11);
  });
});

describe('ghostly strike', () => {
  const gs = { talents: { 'ghostly-strike': 1 } };
  it('lets the next Ambush or Garrote within 7 s skip Stealth, once', () => {
    const r = simulate([p('cheap-shot', 0), p('ghostly-strike', 1), p('ambush', 2), p('garrote', 3)], fast(gs));
    expect(r.casts[2].invalid).toBeUndefined();
    expect(r.casts[3].invalid).toMatch(/Stealth/); // used up by Ambush
  });

  it('expires after 7 s', () => {
    const r = simulate([p('cheap-shot', 0), p('ghostly-strike', 1), p('garrote', 8.5)], fast(gs));
    expect(r.casts[2].invalid).toMatch(/Stealth/);
  });

  it('is lost if you are still waiting for energy when it runs out', () => {
    // CS → GS at 1 s (10 left) → SS waits to 3.5 s (0 left) → Ambush (60) not affordable until 9.5 s; window ends at 8 s
    const r = simulate([p('cheap-shot', 0), p('ghostly-strike', 1), p('sinister-strike', 2), p('ambush', 3)], cfg(gs));
    expect(r.casts[3].invalid).toMatch(/window ran out/);
  });
});

describe('vanish', () => {
  it('puts you back in stealth for a second opener', () => {
    const r = simulate([p('cheap-shot', 0), p('sinister-strike', 1), p('vanish', 2), p('cheap-shot', 3)], fast());
    expect(r.stealth[r.casts[2].at]).toBe(true);
    expect(r.casts[3].invalid).toBeUndefined();
    const again = simulate([p('cheap-shot', 0), p('sinister-strike', 1), p('cheap-shot', 3)], fast());
    expect(again.casts[2].invalid).toMatch(/Stealth/);
  });
});

describe('vanish off the GCD', () => {
  it('lets you open from stealth in the same moment', () => {
    const r = simulate([p('cheap-shot', 0), p('sinister-strike', 1), p('vanish', 2), p('cheap-shot', 2)], fast());
    expect(at(r, 2)).toBe(2);
    expect(at(r, 3)).toBe(2);
    expect(r.casts[3].invalid).toBeUndefined();
  });
});

describe('preparation off the GCD', () => {
  it('resets Vanish so you can Vanish twice in a row', () => {
    const t = { talents: { preparation: 1 } };
    const r = simulate([p('cheap-shot', 0), p('vanish', 1.5), p('preparation', 1.5), p('vanish', 1.5)], fast(t));
    expect(at(r, 2)).toBe(1.5);
    expect(at(r, 3)).toBe(1.5);
    expect(r.casts[3].delayReasons).not.toContain('cooldown');
  });
});

describe('adrenaline rush', () => {
  it('doubles regen only while active (15 s)', () => {
    const t = { talents: { 'adrenaline-rush': 1 }, race: 'human' };
    // start at 0 energy so the cap never hides the slope
    const r = simulate([p('adrenaline-rush', 0)], cfg({ ...t, startingEnergy: 0 }), { minLength: 400 });
    expect(r.energy[10]).toBe(20); // 20 per second while active
    expect(r.energy[50]).toBe(100); // capped at max
    const slow = simulate([p('adrenaline-rush', 0), p('sinister-strike', 14), p('sinister-strike', 15), p('sinister-strike', 16)], fast({ ...t, startStealthed: false }));
    expect(slow.casts.every((c) => !c.invalid)).toBe(true);
    // spend at 14 s, then compare the half-second before and after the buff ends at 15 s
    const r2 = simulate([p('adrenaline-rush', 0), p('sinister-strike', 14)], cfg({ ...t, startStealthed: false }), { minLength: 400 });
    expect(r2.energy[150] - r2.energy[145]).toBe(10); // 20 per second
    expect(r2.energy[155] - r2.energy[150]).toBe(5); // back to 10 per second
  });
});

describe('premeditation', () => {
  const t = { talents: { premeditation: 1 } };
  it('adds 2 combo points to the target right away', () => {
    const r = simulate([p('premeditation', 0)], cfg(t));
    expect(r.casts[0].cpAfter).toBe(2);
    expect(r.comboPoints[1]).toBe(2);
  });

  it('loses the points after 20 s if they are not used', () => {
    const r = simulate([p('premeditation', 0)], cfg(t), { minLength: 300 });
    expect(r.comboPoints[199]).toBe(2);
    expect(r.comboPoints[200]).toBe(0);
  });

  it('keeps them once you add to them', () => {
    const r = simulate([p('premeditation', 0), p('cheap-shot', 5)], cfg(t), { minLength: 300 });
    expect(r.comboPoints[250]).toBe(4);
    expect(r.auras.find((a) => a.auraId === 'cp-expiry')!.end).toBe(50);
  });
});

describe('combat, Stealth and Poised', () => {
  it('Poised takes 10 energy off the first ability when out of combat at max energy', () => {
    const r = simulate([p('cheap-shot', 0), p('sinister-strike', 1)], real());
    expect(r.casts[0].poised).toBe(true);
    expect(r.casts[0].energyAfter).toBe(50); // 100 - (60 - 10)
    expect(r.casts[1].poised).toBeUndefined(); // in combat now
  });

  it('Poised needs max energy', () => {
    const r = simulate([p('cheap-shot', 0)], real({ startingEnergy: 90 }));
    expect(r.casts[0].poised).toBeUndefined();
    expect(r.casts[0].energyAfter).toBe(30);
  });

  it('free abilities do not use up Poised', () => {
    const r = simulate([p('vanish', 0), p('cheap-shot', 0)], real({ startStealthed: false }));
    expect(r.casts[1].poised).toBe(true);
  });

  it('you leave combat 6 s after your last hostile action', () => {
    const r = simulate([p('cheap-shot', 0), p('blind', 1)], real());
    expect(r.combat[0]).toBe(true);
    expect(r.combat[69]).toBe(true);
    expect(r.combat[70]).toBe(false); // Blind at 1 s + 6 s
  });

  it('Stealth fails in combat and works once combat drops', () => {
    // Blind at 5 s keeps you in combat until 11 s
    const early = simulate([p('cheap-shot', 0), p('blind', 5), p('stealth', 10)], real());
    expect(early.casts[2].invalid).toMatch(/in combat/);
    // Blind at 1 s: out of combat at 7 s, Stealth off cooldown at 10 s
    const r = simulate([p('cheap-shot', 0), p('blind', 1), p('stealth', 10), p('cheap-shot', 10)], real());
    expect(r.casts[2].invalid).toBeUndefined();
    expect(r.casts[3].invalid).toBeUndefined();
    expect(r.casts[3].at).toBe(100);
  });

  it('Poised comes back after restealthing at full energy', () => {
    // Blind at 1 s; out of combat at 7 s; energy is full by then
    const r = simulate([p('cheap-shot', 0), p('blind', 1), p('stealth', 10), p('ambush', 10)], real());
    expect(r.poised[85]).toBe(true);
    expect(r.casts[3].poised).toBe(true);
  });

  it('ticking bleeds do not keep you in combat', () => {
    const r = simulate([p('garrote', 0)], real(), { minLength: 300 });
    expect(r.combat[59]).toBe(true);
    expect(r.combat[60]).toBe(false); // Garrote still ticking until 18 s
  });

  it('Vanish takes you out of combat, so Poised can come back', () => {
    const r = simulate([p('cheap-shot', 0), p('vanish', 1)], real());
    expect(r.combat[9]).toBe(true);
    expect(r.combat[10]).toBe(false);
    expect(r.poised[60]).toBe(true); // full again at 6 s
    const s2 = simulate([p('cheap-shot', 0), p('vanish', 1), p('cheap-shot', 7)], real());
    expect(s2.casts[2].poised).toBe(true);
  });

  it("Stealth's 10 s cooldown starts when stealth breaks", () => {
    const s = simulate([p('cheap-shot', 0), p('stealth', 7)], real({ startingEnergy: 100 }));
    expect(s.casts[1].at).toBe(100); // broke stealth at 0, so not before 10 s
    expect(s.casts[1].delayReasons).toContain('cooldown');
  });

  it('Sap, Distract and self buffs do not put you in combat', () => {
    const r = simulate([p('sap', 0), p('distract', 1), p('sprint', 2), p('cheap-shot', 3)], real());
    expect(r.combat[25]).toBe(false);
    expect(r.casts[3].poised).toBeUndefined(); // spent energy on Sap/Distract, not at max
  });
});

describe('bleed ticks and breakable crowd control', () => {
  const aura = (r: ReturnType<typeof simulate>, id: string) => r.auras.find((a) => a.auraId === id)!;

  it('Garrote ticks every 3 s and Rupture every 2 s, not on application', () => {
    const r = simulate([p('garrote', 0)], fast(), { minLength: 300 });
    expect(aura(r, 'garrote').ticks).toEqual([30, 60, 90, 120, 150, 180]);
    const ru = simulate([p('premeditation', 0), p('cheap-shot', 0), p('rupture', 1)], fast({ talents: { premeditation: 1 } }), { minLength: 300 });
    const rup = aura(ru, 'rupture');
    expect(rup.ticks![0]).toBe(rup.start + 20);
    expect(rup.ticks!.every((k, i, a) => i === 0 || k - a[i - 1] === 20)).toBe(true);
  });

  it('a Garrote tick breaks Blind', () => {
    const r = simulate([p('garrote', 0), p('blind', 1)], fast(), { minLength: 300 });
    const b = aura(r, 'blind');
    expect(b.end).toBe(30);
    expect(b.brokenBy).toBe('Garrote tick');
  });

  it('a damaging strike breaks Gouge and Blind; Gouge does not break itself', () => {
    const r = simulate([p('cheap-shot', 0), p('gouge', 1), p('sinister-strike', 3)], fast());
    expect(aura(r, 'gouge').end).toBe(30);
    expect(aura(r, 'gouge').brokenBy).toBe('Sinister Strike');
    const g = simulate([p('cheap-shot', 0), p('gouge', 1)], fast());
    expect(aura(g, 'gouge').end).toBe(50);
  });

  it('Kidney Shot and Cheap Shot do not break Blind', () => {
    const r = simulate([p('cheap-shot', 0), p('blind', 1), p('kidney-shot', 2)], fast());
    expect(aura(r, 'blind').brokenBy).toBeUndefined();
    expect(aura(r, 'blind').end).toBe(110);
  });
});

describe('diminishing returns', () => {
  const list = (r: ReturnType<typeof simulate>, id: string) => r.auras.filter((a) => a.auraId === id);
  const len = (a: { start: number; end: number }) => (a.end - a.start) / 10;

  it('Cheap Shot: 4 s, then 2 s, then 1 s, then immune', () => {
    // Stealth taken out so Cheap Shot can be repeated freely
    const rc = fast();
    rc.abilities = { ...rc.abilities, 'cheap-shot': { ...rc.abilities['cheap-shot'], requiresStealth: false } };
    const r = simulate([p('cheap-shot', 0), p('cheap-shot', 5), p('cheap-shot', 8), p('cheap-shot', 10)], rc);
    const cs = list(r, 'cheap-shot');
    expect(cs.map(len)).toEqual([4, 2, 1, 0]);
    expect(cs.map((a) => a.dr ?? 0)).toEqual([0, 1, 2, 3]);
  });

  it('the DR resets 20 s after the last one ends', () => {
    const rc = fast({ talents: { preparation: 1 } });
    // Cheap Shot 0–4 s; second at 23.9 s is still diminished, at 24 s it is full again
    const early = simulate([p('cheap-shot', 0), p('vanish', 23.9), p('cheap-shot', 23.9)], rc);
    expect(len(list(early, 'cheap-shot')[1])).toBe(2);
    const later = simulate([p('cheap-shot', 0), p('preparation', 1), p('vanish', 24), p('cheap-shot', 24)], rc);
    expect(len(list(later, 'cheap-shot')[1])).toBe(4);
  });

  it('Cheap Shot and Kidney Shot do not share DR; Kidney Shot does with itself', () => {
    const r = simulate([p('cheap-shot', 0), p('kidney-shot', 1), p('sinister-strike', 2), p('preparation', 3), p('kidney-shot', 4)],
      fast({ talents: { preparation: 1 } }));
    const ks = list(r, 'kidney-shot');
    expect(ks[0].dr).toBeUndefined(); // full, despite Cheap Shot
    expect(ks[1].dr).toBe(1);
  });

  it('Gouge and Sap share the incapacitate DR', () => {
    const r = simulate([p('sap', 0), p('cheap-shot', 1), p('gouge', 6)], fast());
    const g = list(r, 'gouge')[0];
    expect(g.dr).toBe(1);
    expect(len(g)).toBe(2);
  });

  it('Blind only diminishes Blind', () => {
    const r = simulate([p('cheap-shot', 0), p('gouge', 1), p('blind', 6), p('preparation', 7), p('blind', 8)], fast({ talents: { preparation: 1 } }));
    const b = list(r, 'blind');
    expect(b[0].dr).toBeUndefined(); // Gouge does not diminish Blind
    expect(b[1].dr).toBe(1);
  });

  it('a broken effect starts its 20 s reset when it breaks', () => {
    // Gouge at 1 s broken by Sinister Strike at 2 s; Gouge again at 22 s is full
    const r = simulate([p('cheap-shot', 0), p('gouge', 1), p('sinister-strike', 2), p('preparation', 3), p('gouge', 22)], fast({ talents: { preparation: 1 } }));
    const g = list(r, 'gouge');
    expect(g[0].end).toBe(20);
    expect(g[1].dr).toBeUndefined();
  });
});

describe('Forever talents', () => {
  it('Boot Knife only counts at 5/5', () => {
    expect(cfg({ talents: { 'boot-knife': 4 } }).abilities.shank.comboPoints).toBeUndefined();
    expect(cfg({ talents: { 'boot-knife': 5 } }).abilities.shank.comboPoints).toBe(2);
  });

  it('Composure adds 5 per point to Poised', () => {
    const r = simulate([p('cheap-shot', 0)], real({ talents: { composure: 2 } }));
    expect(r.casts[0].energyAfter).toBe(60); // 100 - (60 - 20)
  });

  it('Dirty Deeds and Dirty Tricks cut opener costs', () => {
    const rc = cfg({ talents: { 'dirty-deeds': 2, 'dirty-tricks': 2 } });
    expect(rc.abilities['cheap-shot'].cost).toBe(40);
    expect(rc.abilities.garrote.cost).toBe(30);
    expect(rc.abilities.sap.cost).toBe(32); // 65 × 50%, rounded down
    expect(rc.abilities.blind.cost).toBe(15);
  });

  it('cooldown talents: Endurance, Elusiveness, Camouflage', () => {
    const rc = cfg({ talents: { endurance: 2, elusiveness: 2, camouflage: 3 } });
    expect(rc.abilities.sprint.cooldown).toBe(Math.round(cfg().abilities.sprint.cooldown * 0.4 * 10) / 10);
    expect(rc.abilities.vanish.cooldown).toBe(cfg().abilities.vanish.cooldown - 90);
    expect(rc.abilities.stealth.cooldown).toBe(4);
  });

  it("Camouflage shortens Stealth's cooldown after it breaks", () => {
    const r = simulate([p('cheap-shot', 0), p('stealth', 6)], real({ talents: { camouflage: 3 } }));
    expect(r.casts[1].at).toBe(60); // out of combat at 6 s, cooldown over at 4 s
  });

  it('Initiative 3/3 adds a combo point to Cheap Shot', () => {
    expect(simulate([p('cheap-shot', 0)], cfg({ talents: { initiative: 3 } })).casts[0].cpAfter).toBe(3);
    expect(simulate([p('cheap-shot', 0)], cfg({ talents: { initiative: 2 } })).casts[0].cpAfter).toBe(2);
  });

  it('Improved Expose Armor refunds combo points at 5', () => {
    const r = simulate([p('premeditation', 0), p('cheap-shot', 0), p('sinister-strike', 1), p('expose-armor', 2)],
      fast({ talents: { premeditation: 1, 'improved-expose-armor': 2 } }));
    expect(r.casts[3].cpSpent).toBe(5);
    expect(r.casts[3].cpAfter).toBe(2);
  });

  it('Blood Splatter lengthens Garrote and Rupture', () => {
    const rc = cfg({ talents: { 'blood-splatter': 1 } });
    expect(rc.abilities.garrote.auras![0].duration).toBe(cfg().abilities.garrote.auras![0].duration + 9);
  });
});

describe('Premeditation', () => {
  it('does not need stealth in Forever', () => {
    const r = simulate([p('sinister-strike', 0), p('premeditation', 1)], fast({ talents: { premeditation: 1 } }));
    expect(r.casts[1].invalid).toBeUndefined();
    expect(r.casts[1].cpAfter).toBe(3);
  });
});

describe('Cold Blood', () => {
  it('ends when the next ability it affects is used', () => {
    const r = simulate([p('cheap-shot', 0), p('cold-blood', 1), p('kidney-shot', 1), p('sinister-strike', 3)], fast({ talents: { 'cold-blood': 1 } }));
    const cb = r.auras.find((a) => a.auraId === 'cold-blood')!;
    expect(cb.end).toBe(30); // Kidney Shot doesn't use it; Sinister Strike at 3 s does
  });
});

describe('combat and Vanish in the same instant', () => {
  it('an attack placed right after a Vanish still puts you in combat', () => {
    const r = simulate([p('sinister-strike', 0), p('vanish', 2), p('cheap-shot', 2)], fast());
    expect(r.casts[2].at).toBe(20);
    expect(r.combat[20]).toBe(true);
    expect(r.combat[25]).toBe(true);
    expect(r.combat[80]).toBe(false); // 6 s after the Cheap Shot
  });

  it('Vanish alone takes you out of combat', () => {
    const r = simulate([p('sinister-strike', 0), p('vanish', 2)], fast());
    expect(r.combat[19]).toBe(true);
    expect(r.combat[20]).toBe(false);
  });
});

describe('reapplying an effect', () => {
  it('Hemorrhage reapplied restarts at its full 15 s, and the earlier one remembers its own end', () => {
    const t = real({ talents: { hemorrhage: 1 } });
    const r = simulate([p('hemorrhage', 0), p('hemorrhage', 1)], { ...t, regenPerDs: t.regenPerDs * 10 });
    const hemo = r.auras.filter((a) => a.auraId === 'hemorrhage');
    expect(hemo).toHaveLength(2);
    expect(hemo[0].end).toBe(10);
    expect(hemo[0].fullEnd).toBe(150);
    expect(hemo[1].start).toBe(10);
    expect(hemo[1].end).toBe(160);
  });
});

describe('reapplying bleeds', () => {
  it('Garrote reapplied restarts at its full 18 s; the earlier one remembers its own end', () => {
    const r = simulate([p('garrote', 0), p('vanish', 1), p('garrote', 1)], fast());
    expect(r.casts.every((c) => !c.invalid)).toBe(true);
    const g = r.auras.filter((a) => a.auraId === 'garrote');
    expect(g).toHaveLength(2);
    expect(g[0]).toMatchObject({ start: 0, end: 10, fullEnd: 180 });
    expect(g[1]).toMatchObject({ start: 10, end: 190 });
    expect(g[1].fullEnd).toBeUndefined();
    // ticks every 3 s from the new application, none on application
    expect(g[1].ticks).toEqual([40, 70, 100, 130, 160, 190]);
  });

  it('Rupture reapplied restarts at its full duration for the new combo points', () => {
    const r = simulate([p('sinister-strike', 0), p('rupture', 1), p('sinister-strike', 2), p('sinister-strike', 3), p('rupture', 4)], fast());
    expect(r.casts.every((c) => !c.invalid)).toBe(true);
    const ru = r.auras.filter((a) => a.auraId === 'rupture');
    expect(ru).toHaveLength(2);
    const first = ru[0].fullEnd! - ru[0].start;
    const second = ru[1].end - ru[1].start;
    expect(ru[0]).toMatchObject({ start: 10, end: 40 });
    expect(first).toBe(80); // 1 combo point
    expect(second).toBe(100); // 2 combo points
    expect(ru[1].ticks![0]).toBe(60); // first tick 2 s after the reapplication
  });
});

describe('chance-based talents count only when guaranteed', () => {
  const fastT = (talents: Record<string, number>) => {
    const r = real({ talents, startStealthed: false });
    return { ...r, regenPerDs: r.regenPerDs * 10, poised: false };
  };
  const five = (fin: string) => [p('sinister-strike', 0), p('sinister-strike', 1), p('sinister-strike', 2), p('sinister-strike', 3), p('sinister-strike', 4), p(fin, 5)];

  it('Relentless Strikes 5/5 restores 25 energy on a 5-point finisher', () => {
    const r = simulate(five('eviscerate'), fastT({ 'relentless-strikes': 5 }));
    const ev = r.casts[5];
    expect(ev.cpSpent).toBe(5);
    expect(ev.energyAfter).toBe(Math.min(r.maxEnergy, ev.energyBefore - 35 + 25));
  });
  it('Relentless Strikes 5/5 does nothing on a 4-point finisher, and 4/5 never counts', () => {
    const four = simulate([...five('eviscerate')].filter((_, i) => i !== 4), fastT({ 'relentless-strikes': 5 })).casts[4];
    expect(four.energyAfter).toBe(four.energyBefore - 35);
    const r4 = simulate(five('eviscerate'), fastT({ 'relentless-strikes': 4 })).casts[5];
    expect(r4.energyAfter).toBe(r4.energyBefore - 35);
  });
  it('Seal Fate 3/3 adds a point to a builder used with Cold Blood, not otherwise', () => {
    const t = { 'seal-fate': 3, 'cold-blood': 1 };
    const r = simulate([p('cold-blood', 0), p('sinister-strike', 0), p('sinister-strike', 1)], fastT(t));
    expect(r.casts[1].cpAfter).toBe(2); // 1 + Seal Fate
    expect(r.casts[2].cpAfter).toBe(3); // no Cold Blood → just 1
    const r2 = simulate([p('cold-blood', 0), p('sinister-strike', 0)], fastT({ 'seal-fate': 2, 'cold-blood': 1 }));
    expect(r2.casts[1].cpAfter).toBe(1);
  });
  it('Seal Fate does not add a point when Cold Blood goes on a finisher', () => {
    const r = simulate([p('sinister-strike', 0), p('cold-blood', 1), p('eviscerate', 1)], fastT({ 'seal-fate': 3, 'cold-blood': 1 }));
    expect(r.casts[2].cpAfter).toBe(0);
  });
  it('Boot Knife at 1/5 gives the finisher discount but no combo points', () => {
    const r = simulate([p('shank', 0), p('sinister-strike', 1), p('eviscerate', 2)], fastT({ 'boot-knife': 1 }));
    expect(r.casts[0].cpAfter).toBe(0);
    expect(r.casts[2].energyBefore - r.casts[2].energyAfter).toBe(25);
    expect(r.auras.some((a) => a.auraId === 'boot-knife')).toBe(true);
  });
  it('Boot Knife at 5/5 also gives 2 combo points', () => {
    const r = simulate([p('shank', 0)], fastT({ 'boot-knife': 5 }));
    expect(r.casts[0].cpAfter).toBe(2);
  });
  it('Initiative only adds its combo point at 3/3', () => {
    const t = (n: number) => ({ ...real({ talents: { initiative: n } }), poised: false });
    expect(simulate([p('cheap-shot', 0)], t(2)).casts[0].cpAfter).toBe(2);
    expect(simulate([p('cheap-shot', 0)], t(3)).casts[0].cpAfter).toBe(3);
  });
});

describe('Thistle Tea', () => {
  it('restores 100 energy instantly, off the global cooldown', () => {
    // Cheap Shot 100 → 40, Sinister Strike right away is impossible; Thistle Tea at 0 refills it
    const r = simulate([p('cheap-shot', 0), p('thistle-tea', 0), p('sinister-strike', 1)], cfg());
    expect(r.casts[1].energyBefore).toBe(40);
    expect(r.casts[1].energyAfter).toBe(100); // capped at max energy
    expect(at(r, 2)).toBe(1); // Sinister Strike isn't held up by a GCD or energy
    expect(r.casts[2].invalid).toBeUndefined();
  });

  it("doesn't break stealth or start combat, and has a 5-minute cooldown", () => {
    const r = simulate([p('sinister-strike', 0), p('thistle-tea', 0.5), p('thistle-tea', 1)], cfg({ startStealthed: false }));
    expect(at(r, 2)).toBe(300.5); // second one waits for the 5-minute cooldown
    const s = simulate([p('thistle-tea', 0), p('cheap-shot', 1)], cfg());
    expect(s.casts[1].invalid).toBeUndefined(); // still stealthed
    expect(s.combat[5]).toBe(false); // drinking it doesn't start combat
  });
});
