import { describe, expect, it } from 'vitest';
import { simulate } from '../engine/simulate';
import { DEFAULT_CONFIG, resolveConfig } from '../engine/config';
import { sapWarnings } from '../engine/warnings';
import { EXAMPLE_OPENER, EXAMPLE_TALENTS } from './exampleOpeners';

describe('example opener', () => {
  const rc = resolveConfig({ ...DEFAULT_CONFIG, talents: EXAMPLE_TALENTS });

  it('has no invalid casts with the example build', () => {
    const r = simulate(EXAMPLE_OPENER.plan, rc);
    expect(r.casts.filter((c) => c.invalid).map((c) => `${c.abilityId}: ${c.invalid}`)).toEqual([]);
  });

  it('warns when an attack follows Sap within 10 s', () => {
    const plan = [{ uid: 'a', abilityId: 'sap', requestedAt: 0 }, { uid: 'b', abilityId: 'cheap-shot', requestedAt: 60 }];
    const w = sapWarnings(simulate(plan, rc), rc);
    expect(w).toHaveLength(1);
    expect(w[0].text).toMatch(/Cheap Shot after only 6.0s/);
    const ok = [{ uid: 'a', abilityId: 'sap', requestedAt: 0 }, { uid: 'b', abilityId: 'cheap-shot', requestedAt: 100 }];
    expect(sapWarnings(simulate(ok, rc), rc)).toEqual([]);
  });
});
