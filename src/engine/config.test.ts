import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, cleanConfig, resolveConfig, type PlayerConfig } from './config';
import { upsert, withoutTalents } from '../state';

const max = (over: Partial<PlayerConfig>) => resolveConfig({ ...DEFAULT_CONFIG, ...over }).maxEnergy;

describe('max energy', () => {
  it('is 100 base, fixed regen of 1 per 0.1 s', () => {
    const r = resolveConfig(DEFAULT_CONFIG);
    expect(r.maxEnergy).toBe(100);
    expect(r.regenPerDs).toBe(1);
  });
  it('is raised by Gnome and Vigor', () => {
    expect(max({ race: 'gnome' })).toBe(105);
    expect(max({ talents: { vigor: 1 } })).toBe(105);
    expect(max({ talents: { vigor: 2 } })).toBe(110);
    expect(max({ race: 'gnome', talents: { vigor: 2 } })).toBe(115);
  });
});

describe('saved config', () => {
  it('drops settings from older versions (base energy, regen, custom modifiers)', () => {
    const old = { ...DEFAULT_CONFIG, baseMaxEnergy: 150, regenPerSecond: 50, customModifiers: [{ id: 'g', label: 'Gear', enabled: true, modifier: { type: 'maxEnergy', delta: 10 } }] } as unknown as PlayerConfig;
    const c = cleanConfig(old);
    expect(c).toEqual(DEFAULT_CONFIG);
    expect(resolveConfig(c).maxEnergy).toBe(100);
  });
  it('saves settings without talents', () => {
    expect('talents' in withoutTalents({ ...DEFAULT_CONFIG, talents: { vigor: 1 } })).toBe(false);
  });
  it('upsert replaces by name and keeps order', () => {
    const l = upsert(upsert([{ name: 'a', v: 1 }], { name: 'b', v: 2 }), { name: 'a', v: 3 });
    expect(l).toEqual([{ name: 'a', v: 3 }, { name: 'b', v: 2 }]);
  });
});

describe('global cooldown', () => {
  it('is a fixed 1 s and old saved GCD settings are dropped', () => {
    const old = { ...DEFAULT_CONFIG, gcd: 1.5 } as unknown as PlayerConfig;
    expect('gcd' in cleanConfig(old)).toBe(false);
    expect(resolveConfig(cleanConfig(old)).gcdDs).toBe(10);
  });
});
