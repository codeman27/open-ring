import { describe, expect, it } from 'vitest';
import { linePath, movingAverage } from './charts';
import { exerciseHrWindowSeconds } from './exercise';

describe('heart-rate moving averages', () => {
  it('averages nearby readings without moving their timestamps or mutating the input', () => {
    const points = [{ x: 0, y: 80 }, { x: 29, y: 120 }, { x: 30, y: 100 }, { x: 59, y: 160 }, { x: 90, y: 150 }];
    const input = [...points].reverse();
    expect(movingAverage(input, 30)).toEqual([
      { x: 0, y: 80 }, { x: 29, y: 110 }, { x: 30, y: 110 }, { x: 59, y: 160 }, { x: 90, y: 150 },
    ]);
    expect(input).toEqual([...points].reverse());
  });

  it('preserves a line for an 11-minute walk whose readings fall in one averaging window', () => {
    const averaged = movingAverage([{ x: 1, y: 80 }, { x: 2, y: 160 }], exerciseHrWindowSeconds(11 * 60));
    expect(averaged).toEqual([{ x: 1, y: 120 }, { x: 2, y: 120 }]);
    expect(linePath(averaged.map(({ x, y }) => [x, y]), 'monotone')).toContain(' C');
  });

  it('keeps brief spikes more localized during a long workout', () => {
    const points = [100, 100, 160, 100, 100].map((y, i) => ({ x: i * 30, y }));
    const averaged = movingAverage(points, exerciseHrWindowSeconds(60 * 60));
    expect(averaged.map((p) => p.y)).toEqual([100, 120, 120, 120, 100]);
    expect(averaged.map((p) => p.x)).toEqual(points.map((p) => p.x));
  });

  it('does not invent readings or average across gaps beyond the window', () => {
    expect(movingAverage([{ x: 0, y: 100 }, { x: 60, y: 120 }], 30))
      .toEqual([{ x: 0, y: 100 }, { x: 60, y: 120 }]);
    expect(movingAverage([], 30)).toEqual([]);
  });

  it('includes both window boundaries and merges readings at the same timestamp', () => {
    expect(movingAverage([{ x: 0, y: 80 }, { x: 15, y: 100 }, { x: 15, y: 120 }, { x: 30, y: 140 }], 30))
      .toEqual([{ x: 0, y: 100 }, { x: 15, y: 110 }, { x: 30, y: 120 }]);
    expect(movingAverage([{ x: 0, y: 80 }, { x: 0, y: 160 }], 30))
      .toEqual([{ x: 0, y: 120 }]);
  });
});

describe('shape-preserving smooth heart-rate line', () => {
  it('keeps cubic controls ordered and bounded even with very uneven spacing', () => {
    const points: [number, number][] = [[0, 80], [100, 90], [101, 40], [102, 85], [320, 60]];
    const path = linePath(points, 'monotone');
    expect(path.match(/M/g)).toHaveLength(1);
    const curves = [...path.matchAll(/C([^C]+)/g)];
    expect(curves).toHaveLength(points.length - 1);
    for (const [i, curve] of curves.entries()) {
      const [x1, y1, x2, y2, x, y] = curve[1].trim().split(/[ ,]+/).map(Number);
      const [startX, startY] = points[i];
      const [endX, endY] = points[i + 1];
      expect([x, y]).toEqual([endX, endY]);
      expect(x1).toBeGreaterThanOrEqual(startX);
      expect(x2).toBeGreaterThanOrEqual(x1);
      expect(x2).toBeLessThanOrEqual(endX);
      for (const controlY of [y1, y2]) {
        expect(controlY).toBeGreaterThanOrEqual(Math.min(startY, endY));
        expect(controlY).toBeLessThanOrEqual(Math.max(startY, endY));
      }
    }
  });

  it('draws a continuous flat curve for equal averages separated by a gap', () => {
    expect(linePath([[0, 100], [90, 100]], 'monotone'))
      .toBe('M0.0,100.0 C30.0,100.0 60.0,100.0 90.0,100.0');
  });
});

describe('unsmoothed heart-rate line', () => {
  it('connects unevenly spaced readings directly without looping control points', () => {
    expect(linePath([[0, 80], [100, 90], [101, 40], [102, 85], [320, 60]], false))
      .toBe('M0.0,80.0 L100.0,90.0 L101.0,40.0 L102.0,85.0 L320.0,60.0');
  });

  it('preserves readings at repeated timestamps without inventing excursions', () => {
    expect(linePath([[0, 80], [0, 90], [320, 60]], false))
      .toBe('M0.0,80.0 L0.0,90.0 L320.0,60.0');
  });
});
