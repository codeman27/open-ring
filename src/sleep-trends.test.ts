import { describe, expect, it } from 'vitest';
import { durationTrendColor, scoreTrendColor, weeklySleepTrend } from './sleep-trends';
import { sleepScore } from './scores';
import type { Night } from './timeline';

const night = (key: string, fields: Partial<Night> = {}): Night => ({ key, hrvSamples: 0, ...fields });

describe('weeklySleepTrend', () => {
  it('uses seven calendar days ending on the selected night, leaving missing days empty', () => {
    const nights = [
      night('2025-12-30', { sleepHours: 7 }),
      night('2026-01-01', { sleepHours: 8 }),
      night('2026-01-03', { sleepHours: 9 }),
    ];
    const days = weeklySleepTrend(nights, '2026-01-01');
    expect(days.map((day) => day.key)).toEqual([
      '2025-12-26', '2025-12-27', '2025-12-28', '2025-12-29',
      '2025-12-30', '2025-12-31', '2026-01-01',
    ]);
    expect(days[5].score).toBeUndefined();
    expect(days[6].score).toBe(sleepScore(nights.slice(0, 2))?.score);
    expect(days[6].duration).toBe(480);
    expect(days[6].inBed).toBe(true);
  });

  it('uses actual sleep rather than time in bed when stages are available', () => {
    const stages = { sleepMin: 420, deepMin: 60, lightMin: 270, remMin: 90, awakeMin: 60, latencyMin: 10, efficiency: 0.875, wakeAfterOnset: 0.1 };
    const days = weeklySleepTrend([night('2026-01-01', { sleepHours: 8, stageStats: stages })], '2026-01-01');
    expect(days[6].duration).toBe(420);
    expect(days[6].inBed).toBe(false);
  });
});

describe('trend colors', () => {
  it('uses the app score tiers and the eight-hour duration goal', () => {
    expect([59, 60, 75].map(scoreTrendColor)).toEqual(['yellow', 'blue', 'green']);
    expect([419, 420, 480].map(durationTrendColor)).toEqual(['yellow', 'blue', 'green']);
  });
});
