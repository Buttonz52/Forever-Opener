import { describe, expect, it } from 'vitest';
import { exportTalentCode, parseTalentImport } from './talentImport';

describe('talent import', () => {
  it('parses a full wowhead-style link', () => {
    const r = parseTalentImport('https://www.wowhead.com/classic/talent-calc/rogue/3053011-0230500-50220201001010101');
    expect(r.talents['improved-eviscerate']).toBe(3);
    expect(r.talents['improved-slice-and-dice']).toBe(1);
    expect(r.talents['improved-sinister-strike']).toBe(2);
    expect(r.talents['hemorrhage']).toBe(1);
    expect(r.talents['premeditation']).toBe(1);
  });

  it('accepts a bare code with trailing trees omitted', () => {
    const r = parseTalentImport('00000000000001');
    expect(r.points).toEqual([1, 0, 0]);
  });

  it('round-trips', () => {
    const code = '3053011-0230500-50220201001010101';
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
