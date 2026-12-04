import { sleepScore, tier } from './scores';
import { dayKey, type Night } from './timeline';

export type TrendColor = 'green' | 'blue' | 'yellow';

export interface SleepTrendDay {
  key: string;
  score?: number;
  duration?: number;
  inBed: boolean;
}

export function weeklySleepTrend(nights: Night[], selectedKey: string): SleepTrendDay[] {
  const [year, month, day] = selectedKey.split('-').map(Number);
  const byKey = new Map(nights.map((night, index) => [night.key, { night, index }]));
  return Array.from({ length: 7 }, (_, i) => {
    const key = dayKey(new Date(year, month - 1, day - 6 + i, 12).getTime() / 1000);
    const entry = byKey.get(key);
    if (!entry) return { key, inBed: false };
    const { night, index } = entry;
    return {
      key,
      score: sleepScore(nights.slice(0, index + 1))?.score,
      duration: night.stageStats?.sleepMin ?? (night.sleepHours === undefined ? undefined : night.sleepHours * 60),
      inBed: !night.stageStats && night.sleepHours !== undefined,
    };
  });
}

export function scoreTrendColor(score: number): TrendColor {
  const band = tier(score);
  return band === 'good' ? 'green' : band === 'fair' ? 'blue' : 'yellow';
}

export function durationTrendColor(minutes: number): TrendColor {
  return minutes >= 480 ? 'green' : minutes >= 420 ? 'blue' : 'yellow';
}
