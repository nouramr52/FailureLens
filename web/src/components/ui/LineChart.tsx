import { useState, type MouseEvent } from 'react';
import type { MetricSeries } from '@/domain/types';
import { GRAPH_GRID } from '@/components/graph/graphTheme';

interface LineChartProps {
  series: MetricSeries[];
  height?: number;
  ariaLabel: string;
  /** Optional horizontal reference line, e.g. a client timeout. Drawn dashed. */
  threshold?: { value: number; label: string; color?: string };
  /** Unit appended to values in the hover tooltip. */
  unit?: string;
}

const WIDTH = 400;
const PAD_X = 10;
const PAD_Y = 12;

/**
 * Small responsive SVG line chart for monitoring cards. Hovering (or focusing and
 * using ←/→) shows the values at a point in time. Dependency-free on purpose; swap
 * for ECharts (architecture doc) if zoom or large series are needed later.
 */
export function LineChart({ series, height = 140, ariaLabel, threshold, unit = '' }: LineChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const values = series.flatMap((s) => s.points.map((p) => p.value));
  if (values.length === 0) return null;
  if (threshold) values.push(threshold.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const count = Math.max(...series.map((s) => s.points.length));
  const x = (i: number) => PAD_X + (i * (WIDTH - PAD_X * 2)) / Math.max(1, count - 1);
  const y = (v: number) => height - PAD_Y - ((v - min) / span) * (height - PAD_Y * 2);
  const timeline = series[0]?.points ?? [];

  const onMove = (event: MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    setHover(Math.min(count - 1, Math.max(0, Math.round(ratio * (count - 1)))));
  };

  return (
    <figure className="relative w-full">
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="h-32 w-full outline-none sm:h-36"
        role="img"
        aria-label={ariaLabel}
        preserveAspectRatio="none"
        tabIndex={0}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') setHover((h) => Math.min(count - 1, (h ?? -1) + 1));
          if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? count) - 1));
        }}
      >
        {[0.33, 0.66].map((f) => (
          <line key={f} x1={0} x2={WIDTH} y1={height * f} y2={height * f} stroke={GRAPH_GRID} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        ))}
        {threshold && (
          <line
            x1={0}
            x2={WIDTH}
            y1={y(threshold.value)}
            y2={y(threshold.value)}
            stroke={threshold.color ?? '#f59e0b'}
            strokeDasharray="6 5"
            strokeWidth={1.4}
            vectorEffect="non-scaling-stroke"
          />
        )}
        {series.map((s) => (
          <polyline
            key={s.label}
            fill="none"
            stroke={s.color}
            strokeWidth={2.4}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            points={s.points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}
          />
        ))}
        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={0} y2={height} stroke="#94a3b8" strokeOpacity={0.4} vectorEffect="non-scaling-stroke" />
        )}
      </svg>

      {hover !== null && timeline[hover] && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border border-outline-variant bg-sidebar px-2 py-1 text-[11px] shadow-card"
          style={{ left: `${Math.min(88, Math.max(12, (x(hover) / WIDTH) * 100))}%` }}
        >
          <p className="font-mono text-on-surface-muted">{timeline[hover].t}</p>
          {series.map((s) => (
            <p key={s.label} className="whitespace-nowrap font-mono" style={{ color: s.color }}>
              {s.label}: {s.points[hover]?.value.toLocaleString()}
              {unit}
            </p>
          ))}
        </div>
      )}
      <figcaption className="sr-only">
        {series.map((s) => `${s.label}: ${s.points.map((p) => `${p.t} ${p.value}${unit}`).join(', ')}`).join('; ')}
        {threshold && `; reference line ${threshold.label} at ${threshold.value}${unit}`}
      </figcaption>
    </figure>
  );
}
