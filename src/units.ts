export type TempUnit = 'C' | 'F';

export const TEMP_UNIT_KEY = 'oura-pwa:temp-unit';

export function convertTemp(celsius: number, unit: TempUnit): number {
  return unit === 'F' ? celsius * 9 / 5 + 32 : celsius;
}

export function convertTempDelta(celsius: number, unit: TempUnit): number {
  return unit === 'F' ? celsius * 9 / 5 : celsius;
}

export function tempUnitLabel(unit: TempUnit): string {
  return unit === 'F' ? '°F' : '°C';
}

type StorageLike = { getItem(k: string): string | null; setItem(k: string, v: string): void };

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadTempUnitResult(storage: StorageLike | null = defaultStorage()): { unit: TempUnit; error: string | null } {
  try {
    if (!storage) return { unit: 'C', error: 'Storage unavailable' };
    const v = storage.getItem(TEMP_UNIT_KEY);
    return { unit: v === 'F' ? 'F' : 'C', error: null };
  } catch (e) {
    return { unit: 'C', error: e instanceof Error ? e.message : 'Storage unavailable' };
  }
}

export function loadTempUnit(storage: StorageLike | null = defaultStorage()): TempUnit {
  return loadTempUnitResult(storage).unit;
}

/** Returns an error message when persistence fails, or null on success. */
export function saveTempUnit(unit: TempUnit, storage: StorageLike | null = defaultStorage()): string | null {
  try {
    if (!storage) return 'Storage unavailable';
    storage.setItem(TEMP_UNIT_KEY, unit);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : 'Storage unavailable';
  }
}

export function formatTempValue(celsius: number, unit: TempUnit, digits: number): string {
  return convertTemp(celsius, unit).toFixed(digits);
}

export function formatTempDeltaValue(deltaCelsius: number, unit: TempUnit, digits: number): string {
  const sign = deltaCelsius >= 0 ? '+' : '−';
  return `${sign}${Math.abs(convertTempDelta(deltaCelsius, unit)).toFixed(digits)}`;
}
