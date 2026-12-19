import { describe, expect, it } from 'vitest';
import { simulate } from './simulate';
import { DEFAULT_CONFIG, resolveConfig } from './config';
import { EXAMPLE_TALENTS } from '../data/exampleOpeners';
import { insertCast } from './edit';
import type { PlanItem } from './types';

const rc = resolveConfig({ ...DEFAULT_CONFIG, talents: EXAMPLE_TALENTS });
const item = (uid: string, abilityId: string, s: number): PlanItem => ({ uid, abilityId, requestedAt: s * 10 });
const times = (plan: PlanItem[]) => Object.fromEntries(simulate(plan, rc).casts.map((c) => [c.uid, c.at / 10]));

describe('insertCast', () => {
  const plan = [item('cs', 'cheap-shot', 0), item('h1', 'hemorrhage', 1), item('h2', 'hemorrhage', 2), item('ks', 'kidney-shot', 6)];

  it('a GCD ability dropped on a cast takes its place and pushes it (and overlapping ones) 1 s later', () => {
    const next = insertCast(plan, simulate(plan, rc), rc, item('ss', 'sinister-strike', 1.4));
    const t = times(next);
    expect(t.ss).toBe(1);
    expect(t.h1).toBe(2);
    expect(t.h2).toBe(3);
    expect(t.ks).toBe(6); // there was a gap, so Kidney Shot stays put
  });

  it('dropping in an empty spot just adds it', () => {
    const next = insertCast(plan, simulate(plan, rc), rc, item('ss', 'sinister-strike', 4));
    expect(next.find((x) => x.uid === 'h1')!.requestedAt).toBe(10);
    expect(times(next).ss).toBe(4);
  });

  it('off-GCD abilities never replace anything', () => {
    const next = insertCast(plan, simulate(plan, rc), rc, item('tt', 'thistle-tea', 1));
    expect(next.filter((x) => x.uid !== 'tt')).toEqual(plan);
  });

  it('moving an existing GCD cast onto another takes its place and pushes that one later', () => {
    // drag Kidney Shot (4 s… after 6 s) onto the first Hemorrhage
    const next = insertCast(plan, simulate(plan, rc), rc, { ...plan[3], requestedAt: 12 });
    const t = times(next);
    expect(t.ks).toBe(1);
    expect(t.h1).toBe(2);
    expect(t.h2).toBe(3);
    expect(next.filter((x) => x.uid === 'ks')).toHaveLength(1);
  });
});
