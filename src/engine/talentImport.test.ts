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

  it('rejects junk', () => {
    expect(() => parseTalentImport('hello')).toThrow();
    expect(() => parseTalentImport('https://example.com/foo')).toThrow();
  });
});
