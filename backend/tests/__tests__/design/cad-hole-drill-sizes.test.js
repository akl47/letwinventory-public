// REQ 1105 — Hole Wizard drill-size table (backend mirror of holeSpecs.ts).
const { holeSpec, DRILL_TABLE } = require('../../../services/holeSpecs');

const IN = 25.4;

describe('holeSpecs drill sizes (REQ 1105)', () => {
  it('has 64 fractional, 80 number and 26 letter drills', () => {
    const keys = Object.keys(DRILL_TABLE);
    expect(keys.filter(k => k.startsWith('F'))).toHaveLength(64);
    expect(keys.filter(k => k.startsWith('D'))).toHaveLength(80);
    expect(keys.filter(k => k.startsWith('L_'))).toHaveLength(26);
  });

  it('matches the frontend diameters', () => {
    expect(holeSpec('imperial', 'F1_4').clearanceDrillDiameter).toBeCloseTo(0.25 * IN, 4);
    expect(holeSpec('imperial', 'F33_64').clearanceDrillDiameter).toBeCloseTo(33 / 64 * IN, 4);
    expect(holeSpec('imperial', 'D29').clearanceDrillDiameter).toBeCloseTo(0.1360 * IN, 4);
    expect(holeSpec('imperial', 'L_Z').clearanceDrillDiameter).toBeCloseTo(0.413 * IN, 4);
  });

  it('metric takes a free Ø in mm from the size key', () => {
    expect(holeSpec('metric', '3.3').clearanceDrillDiameter).toBe(3.3);
    expect(() => holeSpec('metric', '0')).toThrow(/Unknown hole size/);
    expect(() => holeSpec('metric', 'abc')).toThrow(/Unknown hole size/);
  });

  it('rejects a key from another standard', () => {
    expect(() => holeSpec('imperial', 'M3')).toThrow(/Unknown hole size/);
  });
});
