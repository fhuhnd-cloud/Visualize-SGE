import React, { useLayoutEffect, useRef, useState } from 'react';
import { PerspectiveShareSegment } from '../utils/sgeAnalytics';

interface CompactBarLegendProps {
  segments: PerspectiveShareSegment[];
  className?: string;
}

/**
 * Single-line stacked-bar legend.
 * Measures the natural width of full labels ("■ CV 28% · ■ UD 14% ...") and compact labels
 * ("■ 28% · ■ 14% ...") against available container width via hidden non-wrapping probes + ResizeObserver.
 * - Full labels fit -> renders full labels
 * - Only compact labels fit -> strips category letters ("■ 28%")
 * - Not enough space to display even compact labels completely -> hides the legend completely
 */
export const CompactBarLegend: React.FC<CompactBarLegendProps> = ({
  segments,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fullProbeRef = useRef<HTMLDivElement | null>(null);
  const compactProbeRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<'full' | 'compact' | 'hidden'>('full');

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
        setMode('full');
      } else if (compactProbe.scrollWidth <= avail + 1) {
        setMode('compact');
      } else {
        setMode('hidden');
      }
    };

    evaluate();
    const obs = new ResizeObserver(evaluate);
    obs.observe(container);
    return () => obs.disconnect();
  }, [sig]);

  if (segments.length === 0) return null;

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden font-mono text-[8px] tabular-nums ${
        mode === 'hidden' ? 'h-0 mt-0' : 'mt-0.5'
      } ${className}`}
    >
      {/* Hidden full-label measurement probe */}
      <div
        ref={fullProbeRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute left-0 top-0 flex flex-nowrap items-center gap-x-1.5 whitespace-nowrap"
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

      {/* Hidden compact-label measurement probe */}
      <div
        ref={compactProbeRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute left-0 top-0 flex flex-nowrap items-center gap-x-1.5 whitespace-nowrap"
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

      {/* Visible single-line legend (omitted completely when mode === 'hidden') */}
      {mode !== 'hidden' && (
        <div className="flex flex-nowrap items-center gap-x-1.5 whitespace-nowrap">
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
              {mode === 'compact' ? `${seg.pct}%` : `${seg.label} ${seg.pct}%`}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
