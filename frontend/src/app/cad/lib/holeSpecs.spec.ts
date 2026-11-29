import { describe, it, expect } from 'vitest';
import {
  ANSI_SIZE_KEYS, ISO_SIZE_KEYS, DRILL_SIZE_KEYS,
  defaultSizeFor, holeSpec, sizeOptions, isDrillStandard,
} from './holeSpecs';

describe('holeSpecs — REQ 664', () => {
  it('ISO table covers M2 through M12', () => {
    expect(ISO_SIZE_KEYS).toHaveLength(9);
    expect(ISO_SIZE_KEYS).toEqual(['M2', 'M2_5', 'M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12']);
  });

  it('ANSI table covers #4 through 1/2"', () => {
    expect(ANSI_SIZE_KEYS).toHaveLength(9);
    expect(ANSI_SIZE_KEYS).toEqual(['N4', 'N6', 'N8', 'N10', 'I1_4', 'I5_16', 'I3_8', 'I7_16', 'I1_2']);
  });

  it('every ISO entry has tap-drill < clearance-drill < counterbore Ø', () => {
    for (const key of ISO_SIZE_KEYS) {
      const s = holeSpec('iso', key);
      expect(s.tapDrillDiameter).toBeGreaterThan(0);
      expect(s.clearanceDrillDiameter).toBeGreaterThan(s.tapDrillDiameter);
      expect(s.counterboreDiameter).toBeGreaterThan(s.clearanceDrillDiameter);
    }
  });

  it('every ANSI entry has tap-drill < clearance-drill < counterbore Ø', () => {
    for (const key of ANSI_SIZE_KEYS) {
      const s = holeSpec('ansi', key);
      expect(s.tapDrillDiameter).toBeGreaterThan(0);
      expect(s.clearanceDrillDiameter).toBeGreaterThan(s.tapDrillDiameter);
      expect(s.counterboreDiameter).toBeGreaterThan(s.clearanceDrillDiameter);
    }
  });

  it('ISO countersink angle is 90°; ANSI is 82°', () => {
    for (const key of ISO_SIZE_KEYS) expect(holeSpec('iso', key).countersinkAngleDeg).toBe(90);
    for (const key of ANSI_SIZE_KEYS) expect(holeSpec('ansi', key).countersinkAngleDeg).toBe(82);
  });

  it('thread pitch and major Ø are positive everywhere', () => {
    for (const key of ISO_SIZE_KEYS) {
      const s = holeSpec('iso', key);
      expect(s.threadPitch).toBeGreaterThan(0);
      expect(s.threadMajorDiameter).toBeGreaterThan(s.tapDrillDiameter);
    }
    for (const key of ANSI_SIZE_KEYS) {
      const s = holeSpec('ansi', key);
      expect(s.threadPitch).toBeGreaterThan(0);
      expect(s.threadMajorDiameter).toBeGreaterThan(s.tapDrillDiameter);
    }
  });

  it('throws on unknown size key', () => {
    expect(() => holeSpec('iso', 'NOPE' as any)).toThrow(/Unknown hole size/);
    expect(() => holeSpec('ansi', 'M3' as any)).toThrow(/Unknown hole size/);
  });

  it('sizeOptions returns labeled entries in display order', () => {
    const iso = sizeOptions('iso');
    expect(iso.map(o => o.label)).toEqual(['M2', 'M2.5', 'M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12']);
    const ansi = sizeOptions('ansi');
    expect(ansi[0].label).toBe('#4');
    expect(ansi.at(-1)?.label).toBe('1/2');
  });

  it('defaultSizeFor picks a valid mid-range key', () => {
    expect(holeSpec('iso', defaultSizeFor('iso'))).toBeDefined();
    expect(holeSpec('ansi', defaultSizeFor('ansi'))).toBeDefined();
  });
});

describe('holeSpecs — imperial drill sizes (REQ 1105)', () => {
  const IN = 25.4;
  const keys = DRILL_SIZE_KEYS;
  it('lists 64 fractional, 80 number and 26 letter drills', () => {
    expect(keys.filter(k => k.startsWith('F'))).toHaveLength(64);
    expect(keys.filter(k => k.startsWith('D'))).toHaveLength(80);
    expect(keys.filter(k => k.startsWith('L_'))).toHaveLength(26);
  });
  it('reduces fractional labels and converts inches to mm', () => {
    expect(holeSpec('imperial', 'F1_64').label).toBe('1/64"');
    expect(holeSpec('imperial', 'F1_4').label).toBe('1/4"');
    expect(holeSpec('imperial', 'F1_4').clearanceDrillDiameter).toBeCloseTo(0.25 * IN, 4);
    expect(holeSpec('imperial', 'F33_64').clearanceDrillDiameter).toBeCloseTo(33 / 64 * IN, 4);
    expect(holeSpec('imperial', 'F1_1').label).toBe('1"');
  });
  it('carries standard number and letter diameters', () => {
    expect(holeSpec('imperial', 'D29').label).toBe('#29');
    expect(holeSpec('imperial', 'D29').clearanceDrillDiameter).toBeCloseTo(0.1360 * IN, 4);
    expect(holeSpec('imperial', 'D80').clearanceDrillDiameter).toBeCloseTo(0.0135 * IN, 4);
    expect(holeSpec('imperial', 'D1').clearanceDrillDiameter).toBeCloseTo(0.2280 * IN, 4);
    expect(holeSpec('imperial', 'L_A').clearanceDrillDiameter).toBeCloseTo(0.234 * IN, 4);
    expect(holeSpec('imperial', 'L_Z').label).toBe('Z');
    expect(holeSpec('imperial', 'L_Z').clearanceDrillDiameter).toBeCloseTo(0.413 * IN, 4);
  });
  it('lists fraction, number and letter drills in one list by decimal size', () => {
    const opts = sizeOptions('imperial');
    expect(opts).toHaveLength(170);
    const ds = opts.map(o => holeSpec('imperial', o.key).clearanceDrillDiameter);
    for (let i = 1; i < ds.length; i++) expect(ds[i]).toBeGreaterThanOrEqual(ds[i - 1]);
    const keys = opts.map(o => o.key);
    expect(keys[0]).toBe('D80');
    expect(keys.slice(keys.indexOf('D2'), keys.indexOf('D2') + 4)).toEqual(['D2', 'D1', 'L_A', 'F15_64']);
    expect(keys.indexOf('F1_4')).toBe(keys.indexOf('L_E') - 1);  // tie: fraction first
    expect(keys[keys.length - 1]).toBe('F1_1');
  });
  it('defaults to a valid drill key', () => {
    expect(holeSpec('imperial', defaultSizeFor('imperial'))).toBeDefined();
  });
});

describe('holeSpecs — metric simple drill (REQ 1105)', () => {
  it('uses the size key as the Ø in mm', () => {
    const s = holeSpec('metric', '3.3');
    expect(s.clearanceDrillDiameter).toBe(3.3);
    expect(s.label).toBe('Ø3.3 mm');
  });
  it('rejects empty, zero, negative and non-numeric sizes', () => {
    for (const k of ['', '0', '-2', 'abc']) expect(() => holeSpec('metric', k as any)).toThrow(/Unknown hole size/);
  });
  it('has no dropdown options and a valid default', () => {
    expect(sizeOptions('metric')).toEqual([]);
    expect(holeSpec('metric', defaultSizeFor('metric')).clearanceDrillDiameter).toBe(3);
  });
  it('flags only imperial/metric as drill-only standards', () => {
    expect(isDrillStandard('imperial')).toBe(true);
    expect(isDrillStandard('metric')).toBe(true);
    expect(isDrillStandard('iso')).toBe(false);
    expect(isDrillStandard('ansi')).toBe(false);
  });
});
