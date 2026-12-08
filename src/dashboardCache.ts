import type { RingRecord, SyncState } from './db';
import type { Summary } from './timeline';

const KEY = 'open-ring:dashboard-v1';

export interface CachedRing {
  serial: string;
  deviceName?: string;
  keyBackedUp?: boolean;
}

export interface DashboardCache {
  summary: Summary;
  sync: SyncState;
  ring: CachedRing;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const optionalNumber = (value: unknown) => value === undefined || (typeof value === 'number' && Number.isFinite(value));

function validNight(value: unknown): boolean {
  if (!isRecord(value) || typeof value.key !== 'string' || typeof value.hrvSamples !== 'number') return false;
  if (value.hrSeries !== undefined || value.hrvSeries !== undefined) return false;
  for (const key of ['bedtimeStart', 'bedtimeEnd', 'sleepHours', 'lowestHr', 'avgHrv', 'avgSleepHr', 'breathRate', 'skinTemp', 'spo2']) {
    if (!optionalNumber(value[key])) return false;
  }
  if (value.stages !== undefined && (!isRecord(value.stages) ||
      typeof value.stages.start !== 'number' || !Array.isArray(value.stages.epochs) || value.stages.epochs.length !== 0 ||
      (value.stages.source !== 'ring' && value.stages.source !== 'estimated'))) return false;
  if (value.stageStats !== undefined) {
    if (!isRecord(value.stageStats)) return false;
    for (const key of ['deepMin', 'lightMin', 'remMin', 'awakeMin', 'sleepMin', 'latencyMin', 'efficiency', 'wakeAfterOnset']) {
      if (typeof value.stageStats[key] !== 'number' || !Number.isFinite(value.stageStats[key])) return false;
    }
  }
  return true;
}

function validDashboard(value: unknown): value is DashboardCache {
  return isRecord(value) && isRecord(value.summary) && isRecord(value.sync) &&
      Array.isArray(value.summary.nights) && value.summary.nights.every(validNight) &&
      Array.isArray(value.summary.days) && value.summary.days.every((day: unknown) =>
        isRecord(day) && typeof day.key === 'string' && typeof day.hrSamples === 'number' &&
        optionalNumber(day.medianHr) && optionalNumber(day.avgMet)) &&
      Array.isArray(value.summary.hrSeries) && value.summary.hrSeries.length === 0 &&
      Array.isArray(value.summary.metSeries) && value.summary.metSeries.length === 0 &&
      (value.summary.battery === undefined || (isRecord(value.summary.battery) &&
        typeof value.summary.battery.pct === 'number' && typeof value.summary.battery.unix === 'number')) &&
      typeof value.summary.undated === 'number' && typeof value.summary.anchored === 'boolean' &&
      typeof value.sync.serial === 'string' && typeof value.sync.cursor === 'number' &&
      optionalNumber(value.sync.lastSyncUnix) && optionalNumber(value.sync.newestTs) &&
      validRing(value.ring);
}

function validRing(value: unknown): boolean {
  if (!isRecord(value) || typeof value.serial !== 'string') return false;
  if (value.deviceName !== undefined && typeof value.deviceName !== 'string') return false;
  if (value.keyBackedUp !== undefined && typeof value.keyBackedUp !== 'boolean') return false;
  return true;
}

export function readDashboardCache(storage: StorageLike): DashboardCache | null {
  const raw = storage.getItem(KEY);
  if (!raw) return null;
  const value: unknown = JSON.parse(raw);
  if (!validDashboard(value)) {
    throw new Error('Invalid saved dashboard');
  }
  return value;
}

export function writeDashboardCache(storage: StorageLike, summary: Summary, sync: SyncState, ring: RingRecord): void {
  const compact: Summary = {
    ...summary,
    nights: summary.nights.map(({ hrSeries: _hr, hrvSeries: _hrv, stages, ...night }) => ({
      ...night,
      ...(stages ? { stages: { ...stages, epochs: [] } } : {}),
    })),
    hrSeries: [],
    metSeries: [],
  };
  const cachedRing: CachedRing = {
    serial: ring.serial,
    ...(ring.deviceName !== undefined ? { deviceName: ring.deviceName } : {}),
    ...(ring.keyBackedUp !== undefined ? { keyBackedUp: ring.keyBackedUp } : {}),
  };
  try {
    storage.setItem(KEY, JSON.stringify({ summary: compact, sync, ring: cachedRing }));
  } catch (e) {
    try {
      storage.removeItem(KEY);
    } catch (clearError) {
      throw new AggregateError([e, clearError], 'Failed to save or clear the saved dashboard');
    }
    throw e;
  }
}

export function clearDashboardCache(storage: StorageLike): void {
  storage.removeItem(KEY);
}
