import React, { useLayoutEffect, useRef, useState } from 'react';
import { PerspectiveShareSegment } from '../utils/sgeAnalytics';

interface CompactBarLegendProps {
  segments: PerspectiveShareSegment[];
  className?: string;
}

/**
 * Single-line stacked-bar legend.
 * Measures the natural width of full labels ("■ CV 28% · ■ UD 14% ...") against available
 * container width via a hidden non-wrapping probe + ResizeObserver.
 * Whenever a 2nd line would be required, automatically strips category letters (CV, UD, AV, PV, ...)
 * and renders ONLY the colored square + percentage ("■ 28%") so the legend always stays on 1 line.
 */
export const CompactBarLegend: React.FC<CompactBarLegendProps> = ({
  segments,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLDivElement | null>(null);
  const [compact, setCompact] = useState(false);

  const sig = segments.map((s) => `${s.key}:${s.label}:${s.pct}`).join('|');

  useLayoutEffect(() => {
    const container = containerRef.current;
    const probe = probeRef.current;
    if (!container || !probe) return;

    const evaluate = () => {
      const avail = container.clientWidth;
      if (avail <= 0) return;
      const needed = probe.scrollWidth;
      setCompact(needed > avail + 1);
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
      className={`relative mt-0.5 w-full overflow-hidden font-mono text-[8px] tabular-nums ${className}`}
    >
      {/* Hidden full-label measurement probe (never causes flicker/oscillation) */}
      <div
        ref={probeRef}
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

      {/* Visible single-line legend */}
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
            {compact ? `${seg.pct}%` : `${seg.label} ${seg.pct}%`}
          </span>
        ))}
      </div>
    </div>
  );
};
