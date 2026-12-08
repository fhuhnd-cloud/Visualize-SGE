import React, { useLayoutEffect, useRef, useState } from 'react';
import { PerspectiveShareSegment } from '../utils/sgeAnalytics';

interface CompactBarLegendProps {
  segments: PerspectiveShareSegment[];
  className?: string;
}

/**
 * Compact stacked-bar legend (up to 2 lines when space is tight).
 * Measures both full labels ("■ CV 28%") and compact labels ("■ 28%") against available
 * container width via hidden non-wrapping probes + ResizeObserver:
 * - Uses 1 single line with full labels when everything fits cleanly
 * - Falls back to 1 single line with compact percentages ("■ 28%") if compact labels fit
 * - Wraps cleanly onto up to 2 compact lines (`flex-wrap`) when columns are narrow so NO segment is hidden or clipped.
 */
export const CompactBarLegend: React.FC<CompactBarLegendProps> = ({
  segments,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fullProbeRef = useRef<HTMLDivElement | null>(null);
  const compactProbeRef = useRef<HTMLDivElement | null>(null);
  const [layoutMode, setLayoutMode] = useState<'single-full' | 'single-compact' | 'wrap-compact'>(
    'single-full'
  );

  const sig = segments.map((s) => `${s.key}:${s.label}:${s.pct}`).join('|');

  useLayoutEffect(() => {
    const container = containerRef.current;
    const fullProbe = fullProbeRef.current;
    const compactProbe = compactProbeRef.current;
    if (!container || !fullProbe || !compactProbe) return;

    const evaluate = () => {
      const avail = container.clientWidth;
      if (avail <= 0) return;
      if (fullProbe.scrollWidth <= avail + 1) {
        setLayoutMode('single-full');
      } else if (compactProbe.scrollWidth <= avail + 1) {
        setLayoutMode('single-compact');
      } else {
        setLayoutMode('wrap-compact');
      }
    };

    evaluate();
    const obs = new ResizeObserver(evaluate);
    obs.observe(container);
    return () => obs.disconnect();
  }, [sig]);

  if (segments.length === 0) return null;

  const showLabels = layoutMode === 'single-full';
  const wrapLines = layoutMode === 'wrap-compact';

  return (
    <div
      ref={containerRef}
      className={`relative mt-0.5 w-full font-mono text-[8px] tabular-nums ${className}`}
    >
      {/* Hidden measurement probes inside overflow-hidden wrapper so they never expand column width */}
      <div
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-x-0 top-0 overflow-hidden"
      >
        <div
          ref={fullProbeRef}
          className="inline-flex flex-nowrap items-center gap-x-1.5 whitespace-nowrap"
        >
          {segments.map((seg) => (
            <span
              key={seg.key}
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap font-semibold"
            >
              <span className="h-2 w-2 shrink-0 rounded-[2px]" />
              {seg.label} {seg.pct}%
            </span>
          ))}
        </div>
        <div
          ref={compactProbeRef}
          className="inline-flex flex-nowrap items-center gap-x-1.5 whitespace-nowrap"
        >
          {segments.map((seg) => (
            <span
              key={seg.key}
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap font-semibold"
            >
              <span className="h-2 w-2 shrink-0 rounded-[2px]" />
              {seg.pct}%
            </span>
          ))}
        </div>
      </div>

      {/* Visible legend: prefers 1 row, wraps cleanly onto up to 2 compact rows when needed */}
      <div
        className={`flex items-center gap-x-1.5 ${
          wrapLines ? 'flex-wrap gap-y-0.5 leading-[1.15]' : 'flex-nowrap whitespace-nowrap'
        }`}
      >
        {segments.map((seg) => (
          <span
            key={seg.key}
            style={{ color: seg.text }}
            title={`${seg.label}: ${seg.pct}% (${seg.count})`}
            className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap font-semibold"
          >
            <span
              style={{ backgroundColor: seg.bg }}
              className="h-2 w-2 shrink-0 rounded-[2px]"
            />
            {showLabels ? `${seg.label} ${seg.pct}%` : `${seg.pct}%`}
          </span>
        ))}
      </div>
    </div>
  );
};
