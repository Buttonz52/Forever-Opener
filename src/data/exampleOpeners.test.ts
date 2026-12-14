import { describe, expect, it } from 'vitest';
import { simulate } from '../engine/simulate';
import { DEFAULT_CONFIG, resolveConfig } from '../engine/config';
import { EXAMPLE_OPENERS, EXAMPLE_TALENTS } from './exampleOpeners';

describe('example openers', () => {
  const rc = resolveConfig({ ...DEFAULT_CONFIG, talents: EXAMPLE_TALENTS });
  for (const o of EXAMPLE_OPENERS) {
    it(`${o.name} has no invalid casts with the example build`, () => {
      const r = simulate(o.plan, rc);
      expect(r.casts.filter((c) => c.invalid).map((c) => `${c.abilityId}: ${c.invalid}`)).toEqual([]);
    });
  }
});
