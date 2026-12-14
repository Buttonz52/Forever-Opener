import type { ResolvedConfig } from './config';
import { entersCombat } from './simulate';
import type { SimResult } from './types';

/** Sap should be left alone this long (deciseconds) before opening. */
export const SAP_SAFE_DS = 100;

const fmt = (ds: number) => `${(ds / 10).toFixed(1)}s`;

/** Sap needs 10 s before you open, or the server heartbeat can break it at random. */
export function sapWarnings(sim: SimResult, resolved: ResolvedConfig): { kind: 'late'; text: string }[] {
  return sim.auras
    .filter((a) => a.auraId === 'sap')
    .flatMap((a) => {
      const next = sim.casts.find((c) => !c.invalid && c.at > a.start && resolved.abilities[c.abilityId] && entersCombat(resolved.abilities[c.abilityId]));
      return next && next.at - a.start < SAP_SAFE_DS
        ? [{ kind: 'late' as const, text: `Sap at ${fmt(a.start)} is followed by ${resolved.abilities[next.abilityId].name} after only ${fmt(next.at - a.start)}. Leave Sap on for 10 s first — earlier, the server heartbeat can break it at random.` }]
        : [];
    });
}

