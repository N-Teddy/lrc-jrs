import type { Icon } from '@phosphor-icons/react';
import type React from 'react';
import { colors } from '../../../constants/colors';

/** A share of `whole` as a whole percentage; 0 when there is nothing. */
export const percentOf = (part: number, whole: number): number =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

// With pathLength=100, dash lengths on a circle are simply percentages.
const FULL_CIRCLE = 100;

export interface DonutSlice {
  key: string;
  label: string;
  count: number;
  color: string;
}

interface DonutChartProps {
  slices: DonutSlice[];
  activeKey: string | null;
  onActiveChange: (key: string | null) => void;
  /** Shown in the middle while no slice is pointed at. */
  caption: string;
}

/** A donut that shows the total, or the slice that the pointer is on. */
export function DonutChart({
  slices,
  activeKey,
  onActiveChange,
  caption,
}: DonutChartProps): React.ReactElement {
  const total = slices.reduce((sum, slice) => sum + slice.count, 0);
  const active = slices.find((slice) => slice.key === activeKey);
  const ring = { cx: 50, cy: 50, r: 38, fill: 'none', pathLength: FULL_CIRCLE };
  let start = 0;

  return (
    <div className="relative w-32 h-32 shrink-0">
      <svg
        className="w-full h-full -rotate-90"
        viewBox="0 0 100 100"
        aria-hidden="true"
      >
        <circle {...ring} stroke={colors.container} strokeWidth={12} />
        {slices.map((slice) => {
          if (slice.count === 0) return null;
          const length = (slice.count / total) * FULL_CIRCLE;
          const offset = -start;
          start += length;
          return (
            <circle
              key={slice.key}
              {...ring}
              stroke={slice.color}
              strokeWidth={slice.key === activeKey ? 15 : 12}
              strokeDasharray={`${length} ${FULL_CIRCLE - length}`}
              strokeDashoffset={offset}
              className="transition-all duration-300"
              onMouseEnter={() => onActiveChange(slice.key)}
              onMouseLeave={() => onActiveChange(null)}
            />
          );
        })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
        <span
          className="text-xl font-black font-mono leading-none"
          style={{ color: active?.color ?? colors.onSurface }}
        >
          {active?.count ?? total}
        </span>
        <span className="text-[10px] text-outline font-semibold mt-0.5 truncate max-w-[80px]">
          {active?.label ?? caption}
        </span>
      </div>
    </div>
  );
}

interface RingGaugeProps {
  percent: number;
  color: string;
  trackColor: string;
  icon: Icon;
}

/** A small ring that fills up to a percentage, with an icon inside. */
export function RingGauge({
  percent,
  color,
  trackColor,
  icon: GaugeIcon,
}: RingGaugeProps): React.ReactElement {
  const filled = Math.min(100, Math.max(0, percent));
  const ring = { cx: 18, cy: 18, r: 15, fill: 'none', pathLength: FULL_CIRCLE };

  return (
    <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
      <svg
        className="absolute inset-0 -rotate-90"
        viewBox="0 0 36 36"
        aria-hidden="true"
      >
        <circle {...ring} stroke={trackColor} strokeWidth={3.5} />
        {filled > 0 && (
          <circle
            {...ring}
            stroke={color}
            strokeWidth={3.5}
            strokeDasharray={`${filled} ${FULL_CIRCLE}`}
            strokeLinecap="round"
            className="transition-all duration-700 ease-out"
          />
        )}
      </svg>
      <GaugeIcon size={16} weight="bold" style={{ color }} />
    </div>
  );
}

interface SplitBarProps {
  parts: { key: string; percent: number; color: string; title?: string }[];
}

/** A bar split into coloured parts. */
export function SplitBar({ parts }: SplitBarProps): React.ReactElement {
  return (
    <div className="w-full h-2 rounded-full overflow-hidden flex bg-surface-container-low border border-surface-container-highest">
      {parts.map((part) => (
        <div
          key={part.key}
          title={part.title}
          style={{ width: `${part.percent}%`, backgroundColor: part.color }}
          className="transition-all duration-500"
        />
      ))}
    </div>
  );
}
