import { describe, expect, it } from 'vitest';
import { exportTalentCode, parseTalentImport } from './talentImport';

describe('talent import', () => {
  it('maps a WoW Forever link onto the Forever trees', () => {
    const r = parseTalentImport('https://www.wowhead.com/forever/talent-calc/rogue/vgakgd00532021201-32-00523303132100115_t0_r95/2CDFejKhhnMrseheT0CDEGJhm1BA');
    expect(r.points).toEqual([16, 5, 30]);
    expect(r.warnings).toEqual([]);
    expect(r.talents).toMatchObject({
      malice: 5, ruthlessness: 3, 'improved-expose-armor': 2, vigor: 2, 'blood-splatter': 1, lethality: 2, 'cold-blood': 1,
      'coup-de-grace': 3, 'efficient-strikes': 2,
      opportunity: 5, 'dirty-deeds': 2, camouflage: 3, 'improved-ambush': 3, initiative: 3, premeditation: 1, 'serrated-blades': 3,
      elusiveness: 2, 'ghostly-strike': 1, preparation: 1, hemorrhage: 1, 'boot-knife': 5,
    });
    expect(r.talents['death-mark']).toBeUndefined();
  });

  it('warns about a link from another tree version', () => {
    const r = parseTalentImport('https://www.wowhead.com/forever/talent-calc/rogue/vabcdef0053');
    expect(r.warnings.join(' ')).toMatch(/different version/);
  });

  it('reads a version tag that contains digits as a tag, not as ranks', () => {
    const r = parseTalentImport('https://www.wowhead.com/forever/talent-calc/rogue/vgakg20053');
    expect(r.meta.prefix).toBe('vgakg2');
    expect(r.warnings.join(' ')).toMatch(/different version/);
    expect(r.points[0]).toBe(8);
  });

  it('accepts a bare code with trailing trees omitted', () => {
    const r = parseTalentImport('0000000000001');
    expect(r.points).toEqual([1, 0, 0]);
  });

  it('round-trips', () => {
    const code = '00532021201-32-00523303132100115';
    expect(exportTalentCode(parseTalentImport(code).talents)).toBe(code.replace(/0+(?=-|$)/g, ''));
  });

  it('parses a WoW Forever wowhead export link (digits and point totals)', () => {
    const url = 'https://www.wowhead.com/forever/talent-calc/rogue/vgakgd00532021201-32-00523303132100115_t0_r95/2CDFejKhhnMrseheT0CDEGJhm1BA';
    const r = parseTalentImport(url);
    // Totals are independent of tree layout: 0+0+5+3+2+0+2+1+2+0+1 / 3+2 / 30
    expect(r.points.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(51);
    expect(r.meta).toEqual({ prefix: 'vgakgd', options: '_t0_r95', extra: '2CDFejKhhnMrseheT0CDEGJhm1BA' });
  });

  it('rejects junk', () => {
    expect(() => parseTalentImport('hello')).toThrow();
    expect(() => parseTalentImport('https://example.com/foo')).toThrow();
  });
});
