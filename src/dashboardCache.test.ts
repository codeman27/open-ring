import { describe, expect, it } from 'vitest';
import { clearDashboardCache, readDashboardCache, writeDashboardCache } from './dashboardCache';
import { activityScore, readinessScore, sleepScore } from './scores';
import type { Summary } from './timeline';
import type { RingRecord } from './db';

function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

describe('dashboard cache', () => {
  it('preserves today scores while excluding detailed histories and removes the cache', () => {
    const store = storage();
    const summary: Summary = {
      nights: Array.from({ length: 4 }, (_, i) => ({
        key: `2026-12-0${i + 1}`,
        hrvSamples: 1,
        sleepHours: 7 + i / 4,
        avgHrv: 40 + i,
        stages: { start: 100, epochs: ['light'], source: 'estimated' },
        stageStats: { deepMin: 60, lightMin: 200, remMin: 90, awakeMin: 20, sleepMin: 350, latencyMin: 10, efficiency: 0.9, wakeAfterOnset: 0.1 },
        hrSeries: [{ unix: 1, bpm: 60 }],
        hrvSeries: [{ unix: 1, ms: 40 }],
      })),
      days: [{ key: '2026-12-04', hrSamples: 1, avgMet: 1.5 }],
      hrSeries: [{ unix: 1, bpm: 60 }],
      metSeries: [{ unix: 1, met: 1.5 }],
      undated: 0,
      anchored: true,
    };
    const sync = { serial: 'ring', cursor: 1, lastSyncUnix: 1 };
    const ring: RingRecord = { serial: 'ring-serial', keyHex: 'deadbeef', deviceName: 'Our Ring', pairedAt: 1, keyBackedUp: false };
    writeDashboardCache(store, summary, sync, ring);
    const saved = readDashboardCache(store)!;
    expect(saved.sync).toEqual(sync);
    expect(saved.ring).toEqual({ serial: 'ring-serial', deviceName: 'Our Ring', keyBackedUp: false });
    const raw = store.getItem('open-ring:dashboard-v1')!;
    expect(raw).not.toContain(ring.keyHex);
    expect(sleepScore(saved.summary.nights)).toEqual(sleepScore(summary.nights));
    expect(readinessScore(saved.summary.nights, saved.summary.days)).toEqual(readinessScore(summary.nights, summary.days));
    expect(activityScore(saved.summary.days, '2026-12-04')).toEqual(activityScore(summary.days, '2026-12-04'));
    expect(saved.summary.hrSeries).toEqual([]);
    expect(saved.summary.metSeries).toEqual([]);
    expect(saved.summary.nights[0].hrSeries).toBeUndefined();
    expect(saved.summary.nights[0].stages?.epochs).toEqual([]);
    clearDashboardCache(store);
    expect(readDashboardCache(store)).toBeNull();
  });

  it('reports malformed cached data and storage failures', () => {
    const store = storage();
    store.setItem('open-ring:dashboard-v1', '{}');
    expect(() => readDashboardCache(store)).toThrow('Invalid saved dashboard');
    expect(() => readDashboardCache({ ...store, getItem: () => { throw new Error('denied'); } })).toThrow('denied');
  });

  it('discards an old snapshot if writing a replacement fails', () => {
    const store = storage();
    store.setItem('open-ring:dashboard-v1', 'old');
    const denied = { ...store, setItem: () => { throw new Error('quota'); } };
    const empty: Summary = { nights: [], days: [], hrSeries: [], metSeries: [], undated: 0, anchored: false };
    expect(() => writeDashboardCache(denied, empty, { serial: 'ring', cursor: 0 }, { serial: 'ring', keyHex: 'ab', pairedAt: 0 })).toThrow('quota');
    expect(readDashboardCache(store)).toBeNull();
  });
});
