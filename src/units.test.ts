import { describe, expect, it } from 'vitest';
import { convertTemp, convertTempDelta, formatTempDeltaValue, formatTempValue, loadTempUnit, loadTempUnitResult, saveTempUnit, tempUnitLabel, TEMP_UNIT_KEY } from './units';

describe('convertTemp', () => {
  it('returns Celsius unchanged', () => {
    expect(convertTemp(36.5, 'C')).toBe(36.5);
  });
  it('converts Celsius to Fahrenheit', () => {
    expect(convertTemp(36.5, 'F')).toBeCloseTo(97.7, 5);
    expect(convertTemp(0, 'F')).toBe(32);
  });
});

describe('convertTempDelta', () => {
  it('returns Celsius unchanged', () => {
    expect(convertTempDelta(0.5, 'C')).toBe(0.5);
  });
  it('converts differences by 9/5 (no offset)', () => {
    expect(convertTempDelta(0.5, 'F')).toBeCloseTo(0.9, 5);
    expect(convertTempDelta(1, 'F')).toBeCloseTo(1.8, 5);
  });
});

describe('tempUnitLabel', () => {
  it('labels units', () => {
    expect(tempUnitLabel('C')).toBe('°C');
    expect(tempUnitLabel('F')).toBe('°F');
  });
});

describe('persistence', () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it('defaults to Celsius', () => {
    expect(loadTempUnit(mem())).toBe('C');
  });
  it('round-trips F', () => {
    const s = mem();
    saveTempUnit('F', s);
    expect(s.getItem(TEMP_UNIT_KEY)).toBe('F');
    expect(loadTempUnit(s)).toBe('F');
  });
  it('ignores invalid stored values', () => {
    const s = mem();
    s.setItem(TEMP_UNIT_KEY, 'K');
    expect(loadTempUnit(s)).toBe('C');
  });
});

describe('saveTempUnit failure', () => {
  it('returns an error message when storage throws', () => {
    const s = { getItem: () => null, setItem: () => { throw new Error('quota exceeded'); } };
    expect(saveTempUnit('F', s)).toBe('quota exceeded');
  });
  it('returns an error message when storage is unavailable', () => {
    expect(saveTempUnit('F', null)).toBe('Storage unavailable');
  });
  it('returns null on success', () => {
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(saveTempUnit('F', s)).toBeNull();
  });
});

describe('display helpers', () => {
  it('formats absolute Fahrenheit values', () => {
    expect(formatTempValue(36.5, 'F', 1)).toBe('97.7');
    expect(formatTempValue(36.5, 'C', 1)).toBe('36.5');
  });
  it('formats signed Fahrenheit deltas', () => {
    expect(formatTempDeltaValue(0.5, 'F', 1)).toBe('+0.9');
    expect(formatTempDeltaValue(-0.5, 'F', 1)).toBe('−0.9');
    expect(formatTempDeltaValue(0.5, 'C', 1)).toBe('+0.5');
  });
});

describe('loadTempUnitResult', () => {
  it('distinguishes missing/invalid value from storage failure', () => {
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(loadTempUnitResult(s)).toEqual({ unit: 'C', error: null });
    m.set(TEMP_UNIT_KEY, 'K');
    expect(loadTempUnitResult(s)).toEqual({ unit: 'C', error: null });
    const throwing = { getItem: () => { throw new Error('denied'); }, setItem: () => {} };
    expect(loadTempUnitResult(throwing)).toEqual({ unit: 'C', error: 'denied' });
    expect(loadTempUnitResult(null)).toEqual({ unit: 'C', error: 'Storage unavailable' });
  });
});
