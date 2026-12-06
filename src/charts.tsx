import { useMemo } from 'preact/hooks';

let gradientSeq = 0;

/** Circular progress gauge with a soft gradient stroke. `value` is 0..1. */
export function Gauge({
  value,
  size = 168,
  stroke = 12,
  from,
  to,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  from: string;
  to: string;
  children?: preact.ComponentChildren;
}) {
  const id = useMemo(() => `g${++gradientSeq}`, []);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div class="gauge" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color={from} />
            <stop offset="100%" stop-color={to} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.07)" stroke-width={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          stroke-width={stroke}
          stroke-linecap="round"
          stroke-dasharray={`${c * v} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          class="gauge-arc"
        />
      </svg>
      <div class="gauge-center">{children}</div>
    </div>
  );
}

interface Point {
  x: number;
  y: number;
}

/** Centered moving averages retain recorded timestamps instead of collapsing bins. */
export function movingAverage(points: Point[], seconds: number): Point[] {
  if (!Number.isFinite(seconds) || seconds <= 0) throw new RangeError('Chart averaging window must be positive and finite.');
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const averaged: Point[] = [];
  const half = seconds / 2;
  let left = 0;
  let right = 0;
  let sum = 0;
  for (const [i, point] of sorted.entries()) {
    if (i > 0 && point.x === sorted[i - 1].x) continue;
    while (right < sorted.length && sorted[right].x <= point.x + half) {
      sum += sorted[right++].y;
    }
    while (left < right && sorted[left].x < point.x - half) {
      sum -= sorted[left++].y;
    }
    averaged.push({ x: point.x, y: sum / (right - left) });
  }
  return averaged;
}

/** Cubic curves, with an optional shape-preserving mode for irregular samples. */
export function linePath(pts: [number, number][], smooth: boolean | 'monotone' = true): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  if (!smooth) {
    return d + pts.slice(1).map(([x, y]) => ` L${x.toFixed(1)},${y.toFixed(1)}`).join('');
  }
  if (smooth === 'monotone') {
    const slopes = pts.slice(1).map(([x, y], i) => {
      const dx = x - pts[i][0];
      return dx > 0 ? (y - pts[i][1]) / dx : 0;
    });
    const tangents = pts.map((_, i) => {
      if (i === 0) return slopes[0];
      if (i === pts.length - 1) return slopes[i - 1];
      const left = slopes[i - 1];
      const right = slopes[i];
      // Shared, bounded tangents keep both axes monotonic within each segment.
      return left * right > 0 ? Math.sign(left) * Math.min(Math.abs(left), Math.abs(right)) : 0;
    });
    for (let i = 0; i < pts.length - 1; i++) {
      const [x, y] = pts[i];
      const [nextX, nextY] = pts[i + 1];
      const dx = (nextX - x) / 3;
      d += ` C${(x + dx).toFixed(1)},${(y + dx * tangents[i]).toFixed(1)} ${(nextX - dx).toFixed(1)},${(nextY - dx * tangents[i + 1]).toFixed(1)} ${nextX.toFixed(1)},${nextY.toFixed(1)}`;
    }
    return d;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const t = 0.18;
    const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
    const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/**
 * Area chart with a gradient fill, a dashed average line and an emphasized last
 * point. Disable smoothing for irregularly spaced samples to avoid spline loops.
 * Optional window averaging affects only the trace, not its scale or statistics.
 */
export function AreaChart({
  points,
  color,
  height = 140,
  showAverage = true,
  showPoints = false,
  smooth = true,
  yAxisUnit,
  averageWindowSeconds,
  xLabels = [],
  emptyText = 'Not enough data yet.',
}: {
  points: Point[];
  color: string;
  height?: number;
  showAverage?: boolean;
  showPoints?: boolean;
  smooth?: boolean | 'monotone';
  yAxisUnit?: string;
  averageWindowSeconds?: number;
  xLabels?: { x: number; label: string }[];
  emptyText?: string;
}) {
  const id = useMemo(() => `a${++gradientSeq}`, []);
  const geo = useMemo(() => {
    if (points.length < 2) return null;
    const W = 320;
    const padTop = 14;
    const padBottom = 6;
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
    const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
    const span = y1 - y0 || Math.abs(y1) * 0.1 || 1;
    const lo = y0 - span * 0.25;
    const hi = y1 + span * 0.15;
    const px = (x: number) => ((x - x0) / (x1 - x0 || 1)) * W;
    const py = (y: number) => padTop + (1 - (y - lo) / (hi - lo)) * (height - padTop - padBottom);
    const pts = (averageWindowSeconds === undefined ? points : movingAverage(points, averageWindowSeconds))
      .map((p) => [px(p.x), py(p.y)] as [number, number]);
    if (pts.length < 2) return null;
    const line = linePath(pts, smooth);
    const last = pts[pts.length - 1];
    const area = pts.length > 1 ? `${line} L${last[0]},${height} L${pts[0][0]},${height} Z` : '';
    const avg = ys.reduce((a, b) => a + b, 0) / ys.length;
    const ticks = y0 === y1
      ? [{ value: y0, label: 'Min/Max', y: py(y0) }]
      : [{ value: y1, label: 'Max', y: py(y1) }, { value: y0, label: 'Min', y: py(y0) }];
    // Keep the extrema readable when the average is very close to either one.
    if (ticks.every((tick) => Math.abs(tick.y - py(avg)) >= 22)) {
      ticks.push({ value: avg, label: 'Avg', y: py(avg) });
    }
    const recorded = points.map((p) => [px(p.x), py(p.y)] as [number, number]);
    return { W, line, area, last, recorded, avgY: py(avg), px, x0, x1, ticks };
  }, [points, height, smooth, averageWindowSeconds]);

  if (!geo) return <p class="muted small chart-empty">{emptyText}</p>;
  return (
    <div class={`area-chart${yAxisUnit ? ' with-y-axis' : ''}`}>
      {yAxisUnit && (
        <div class="chart-y" style={{ height }}>
          <span class="chart-y-unit">{yAxisUnit}</span>
          {geo.ticks.map((tick) => (
            <span key={tick.label} class="chart-y-tick" style={{ top: `${tick.y}px` }}>
              <strong>{Math.round(tick.value)}</strong> {tick.label}
            </span>
          ))}
        </div>
      )}
      <div class="chart-plot">
        <svg viewBox={`0 0 ${geo.W} ${height}`} preserveAspectRatio="none" style={{ height }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color={color} stop-opacity="0.35" />
              <stop offset="100%" stop-color={color} stop-opacity="0" />
            </linearGradient>
          </defs>
          <path d={geo.area} fill={`url(#${id})`} />
          {showAverage && (
            <line x1="0" x2={geo.W} y1={geo.avgY} y2={geo.avgY} stroke="rgba(255,255,255,0.28)" stroke-dasharray="3 5" vector-effect="non-scaling-stroke" />
          )}
          <path d={geo.line} fill="none" stroke={color} stroke-width="2.2" stroke-linecap="round" vector-effect="non-scaling-stroke" />
        </svg>
        {showPoints ? geo.recorded.map(([x, y], i) => (
          <span key={i} class="chart-dot" aria-hidden="true" style={{ left: `${(x / geo.W) * 100}%`, top: `${y}px`, width: '5px', height: '5px', background: color }} />
        )) : (
          <span class="chart-dot" style={{ left: `${(geo.last[0] / geo.W) * 100}%`, top: `${geo.last[1]}px`, background: color, boxShadow: `0 0 0 4px color-mix(in srgb, ${color} 25%, transparent)` }} />
        )}
        {xLabels.length > 0 && (
          <div class="chart-x">
            {xLabels
              .filter((l) => l.x >= geo.x0 && l.x <= geo.x1)
              .map((l) => (
                <span key={l.label} style={{ left: `${(geo.px(l.x) / geo.W) * 100}%` }}>
                  {l.label}
                </span>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Thin horizontal bar positioning `value` within the user's own [min, max] range. */
export function RangeBar({ value, min, max, color }: { value?: number; min?: number; max?: number; color: string }) {
  if (value === undefined || min === undefined || max === undefined) return <div class="range-bar" />;
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 50;
  return (
    <div class="range-bar">
      <span style={{ left: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </div>
  );
}
