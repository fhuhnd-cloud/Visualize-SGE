import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Camera, ChevronDown, Edit3, ImageDown, Link2, Plus, RefreshCw } from 'lucide-react';
import {
  AppMode,
  ColorMode,
  CustomPalette,
  DetailLevel,
  LabelDisplayMode,
  MediaAttachment,
  NomenclatureLang,
  PhaseVersionConfig,
  SgeDataset,
  SgeVariationFilterGroup,
  StatusCode,
  StatusColorGroup,
} from '../types/sge';
import {
  computeColumnPerspectiveShares,
  computeRseStatesAtVersion,
  computeVersionKpis,
} from '../utils/sgeAnalytics';
import {
  VARIATION_MARKER_COLORS,
  buildKombiColorMap,
  buildKombiOutlineBoxShadow,
  formatLaneCodeAndLabel,
  formatSgeCodeUnicode,
  formatStatusCodeDisplay,
  formatVariationCode,
  getKombiColor,
  getLaneDisplayName,
  getSwatchForStatus,
  getVariationShortLabel,
  statusCodeToColorGroup,
  statusCodeToSgeFilterGroup,
  stripVersionPrefix,
} from '../utils/sgeVisualConfig';
import { ImageExportMode } from '../utils/imageExport';
import { ModalState } from './EntityEditModals';
import { HoverTooltip, HoverTooltipData } from './HoverTooltip';
import { LightboxPayload } from './LightboxModal';
import { MediaDropzone } from './MediaDropzone';
import { ScrollToTopButton } from './ScrollToTopButton';
import { SgeIndexSpan } from './SgeStage3DetailPanel';
import { getIsemCategoryTitle, getSgeCategoryTitle, tr } from '../utils/i18n';

interface RseMatrixViewProps {
  dataset: SgeDataset;
  appMode: AppMode;
  detailLevel: DetailLevel;
  lang: NomenclatureLang;
  labelMode?: LabelDisplayMode;
  tileNumberByNodeKey?: Map<string, number>;
  selectedVersionIndex: number;
  selectedVersion: PhaseVersionConfig;
  showKombiLines?: boolean;
  initialTopAnchorRseId?: string | null;
  onTopAnchorRseChange?: (rseId: string | null) => void;
  activeColorFilters: StatusColorGroup[];
  activeVariationFilters?: SgeVariationFilterGroup[];
  colorMode: ColorMode;
  palette: CustomPalette;
  searchQuery: string;
  selectedRseId: string | null;
  mediaMap: Record<string, MediaAttachment>;
  onSelectRse: (rseId: string) => void;
  onSelectVersionIndex: (index: number) => void;
  onOpenModal: (modal: ModalState) => void;
  onUploadMedia: (refKey: string, file: File) => void;
  onUpdateMediaCaption: (refKey: string, caption: string) => void;
  onDeleteMedia: (refKey: string) => void;
  onOpenLightbox: (payload: LightboxPayload) => void;
  onExportSectionPng?: (section: 'matrix-chart' | 'matrix-table', mode?: ImageExportMode) => void;
  isExportingPng?: boolean;
}

const ISEM_STACK_GROUPS: { group: Exclude<StatusColorGroup, 'KOMBI'>; label: string }[] = [
  { group: 'BASE', label: 'BASE' },
  { group: 'CV', label: 'CV' },
  { group: 'EC', label: 'EC' },
  { group: 'UD', label: 'UD' },
  { group: 'NEW', label: 'NEW' },
  { group: 'REM', label: 'REM' },
];

const SGE_STACK_GROUPS: { group: 'BASE' | 'CV' | 'AV' | 'PV'; label: string }[] = [
  { group: 'BASE', label: 'G₁ Referenz' },
  { group: 'CV', label: 'CV' },
  { group: 'AV', label: 'AV' },
  { group: 'PV', label: 'PV' },
];

export const RseMatrixView: React.FC<RseMatrixViewProps> = ({
  dataset,
  appMode,
  detailLevel,
  lang,
  labelMode = 'kennung',
  tileNumberByNodeKey,
  selectedVersionIndex,
  selectedVersion,
  showKombiLines = false,
  initialTopAnchorRseId = null,
  onTopAnchorRseChange,
  activeColorFilters,
  activeVariationFilters = [],
  colorMode,
  palette,
  searchQuery,
  selectedRseId,
  mediaMap,
  onSelectRse,
  onSelectVersionIndex,
  onOpenModal,
  onUploadMedia,
  onUpdateMediaCaption,
  onDeleteMedia,
  onOpenLightbox,
  onExportSectionPng,
  isExportingPng = false,
}) => {
  const isEdit = appMode === 'edit';
  const [tooltip, setTooltip] = useState<HoverTooltipData | null>(null);
  // Column-scoped hover keys (`${verKey}::${kId}`) or bare `${kId}` when hovering the KOMBI summary cards
  const [hoveredKombiKeys, setHoveredKombiKeys] = useState<string[]>([]);
  const [hoveredChartColIdx, setHoveredChartColIdx] = useState<number | null>(null);
  const [chartExportMenuOpen, setChartExportMenuOpen] = useState(false);
  const chartExportMenuRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!chartExportMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        chartExportMenuRef.current &&
        !chartExportMenuRef.current.contains(e.target as Node)
      ) {
        setChartExportMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChartExportMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [chartExportMenuOpen]);

  const chartLegendItems = useMemo(() => {
    const stripTrailingCodeParen = (title: string) => title.replace(/\s*\([^)]+\)\s*$/, '').trim();
    if (colorMode === 'planning') {
      return ISEM_STACK_GROUPS.map((seg) => {
        const sw = palette[seg.group];
        return {
          key: seg.group,
          code: seg.group,
          label: getIsemCategoryTitle(seg.group, lang),
          bg: sw.bg,
          border: sw.border,
          text: sw.text,
          dashed: seg.group === 'REM',
        };
      });
    }
    return SGE_STACK_GROUPS.map((seg) => {
      const vc = VARIATION_MARKER_COLORS[seg.group];
      const code =
        seg.group === 'BASE' ? 'BASE' : formatVariationCode(seg.group, lang);
      const rawTitle = getSgeCategoryTitle(seg.group, lang);
      const label =
        seg.group === 'BASE'
          ? tr(lang, 'Referenzsystem (G₁)', 'Reference System (G₁)')
          : stripTrailingCodeParen(rawTitle);
      return {
        key: seg.group,
        code,
        label,
        bg: vc.bg,
        border: vc.border,
        text: vc.text,
        dashed: false,
      };
    });
  }, [colorMode, palette, lang]);

  const chartExportOptions = useMemo<
    { mode: ImageExportMode; title: string; subtitle: string }[]
  >(
    () => [
      {
        mode: 'view-with-legend',
        title: tr(
          lang,
          'Aktuelle Grafik mit Legende exportieren',
          'Export current chart with legend'
        ),
        subtitle: tr(
          lang,
          'Kompaktes Säulendiagramm inkl. vollständiger Farbcode-Legende',
          'Compact bar chart incl. complete color-code legend'
        ),
      },
      {
        mode: 'view-without-legend',
        title: tr(
          lang,
          'Aktuelle Grafik ohne Legende exportieren',
          'Export current chart without legend'
        ),
        subtitle: tr(
          lang,
          'Reines Säulendiagramm mit Achsen- & Prozentbeschriftung',
          'Pure bar chart with axis & percentage labels'
        ),
      },
      {
        mode: 'legend-row',
        title: tr(
          lang,
          'Legende separat exportieren – als Zeile',
          'Export legend separately – as row'
        ),
        subtitle: tr(
          lang,
          'Alle Farbcodes nebeneinander in einer horizontalen Zeile',
          'All color codes arranged in a single horizontal row'
        ),
      },
      {
        mode: 'legend-box',
        title: tr(
          lang,
          'Legende separat exportieren – als Kasten',
          'Export legend separately – as box'
        ),
        subtitle: tr(
          lang,
          'Kompakte, schmalere Box über mehrere Zeilen fürs Paper',
          'Compact, narrower multi-row box for paper layouts'
        ),
      },
    ],
    [lang]
  );
  const topAnchorRseIdRef = useRef<string | null>(initialTopAnchorRseId);
  const lastReportedAnchorRef = useRef<string | null>(initialTopAnchorRseId);
  const prevDetailLevelRef = useRef<DetailLevel>(detailLevel);
  const pendingAnchorRseRef = useRef<string | null>(initialTopAnchorRseId);
  const isRestoringScrollRef = useRef<boolean>(false);

  if (prevDetailLevelRef.current !== detailLevel) {
    pendingAnchorRseRef.current = topAnchorRseIdRef.current;
    prevDetailLevelRef.current = detailLevel;
  }

  useLayoutEffect(() => {
    const anchorRseId = pendingAnchorRseRef.current;
    if (!anchorRseId) return;
    const apply = () => {
      const el = scrollRef.current;
      if (!el) return;
      const escaped =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(anchorRseId)
          : anchorRseId.replace(/"/g, '\\"');
      const rowEl = el.querySelector<HTMLElement>(`[data-rse-row="${escaped}"]`);
      if (!rowEl) return;
      isRestoringScrollRef.current = true;
      const vpTop = el.getBoundingClientRect().top;
      const rowTop = rowEl.getBoundingClientRect().top;
      const maxY = Math.max(0, el.scrollHeight - el.clientHeight);
      el.scrollTop = Math.round(Math.min(maxY, Math.max(0, el.scrollTop + (rowTop - vpTop))));
      topAnchorRseIdRef.current = anchorRseId;
      window.requestAnimationFrame(() => {
        isRestoringScrollRef.current = false;
      });
    };
    apply();
    const raf = window.requestAnimationFrame(() => {
      apply();
      window.requestAnimationFrame(apply);
    });
    const timer = window.setTimeout(() => {
      apply();
      pendingAnchorRseRef.current = null;
    }, 200);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [detailLevel]);
  const matrixWrapRef = useRef<HTMLDivElement | null>(null);
  const [matrixCellBoxes, setMatrixCellBoxes] = useState<
    Map<string, { left: number; cy: number; width: number; height: number }>
  >(new Map());
  const [matrixWrapSize, setMatrixWrapSize] = useState({ width: 0, height: 0 });

  const rseById = useMemo(
    () => new Map(dataset.rseList.map((r) => [r.rseId, r])),
    [dataset.rseList]
  );

  const kombiColorMap = useMemo(() => {
    const allIds: string[] = [];
    for (const k of dataset.kombis) allIds.push(k.kombiId);
    for (const ev of dataset.events) {
      for (const kId of ev.kombiPartIds) allIds.push(kId);
    }
    return buildKombiColorMap(allIds);
  }, [dataset.kombis, dataset.events]);

  // Only highlight KOMBI cells explicitly hovered (column-scoped when hovering matrix cells)
  const activeKombiSet = useMemo(() => new Set(hoveredKombiKeys), [hoveredKombiKeys]);

  const dashboardBySpur = useMemo(
    () => new Map(dataset.dashboard.map((d) => [d.spurId, d])),
    [dataset.dashboard]
  );

  const versionKeyByNr = useMemo(
    () => new Map(dataset.versions.map((v) => [v.sortOrder, v.versionKey])),
    [dataset.versions]
  );

  const eventByCellKey = useMemo(() => {
    const map = new Map<string, (typeof dataset.events)[number]>();
    for (const ev of dataset.events) {
      const vk = versionKeyByNr.get(ev.versionNr);
      if (vk) map.set(`${ev.rseId}::${vk}`, ev);
    }
    return map;
  }, [dataset.events, versionKeyByNr]);

  const kpisByVersionKey = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeVersionKpis>>();
    for (const v of dataset.versions) {
      map.set(v.versionKey, computeVersionKpis(dataset, v));
    }
    return map;
  }, [dataset]);

  const sgeSharesByVersionKey = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeColumnPerspectiveShares>>();
    dataset.versions.forEach((v, idx) => {
      const states = computeRseStatesAtVersion(dataset, v);
      map.set(
        v.versionKey,
        computeColumnPerspectiveShares(states, 'variation', palette, undefined, idx === 0)
      );
    });
    return map;
  }, [dataset, palette]);

  const maxBarTotal = useMemo(() => {
    let m = 1;
    for (const v of dataset.versions) {
      if (colorMode === 'variation') {
        const sgeTot = sgeSharesByVersionKey.get(v.versionKey)?.total ?? 0;
        if (sgeTot > m) m = sgeTot;
      } else {
        const k = kpisByVersionKey.get(v.versionKey);
        if (!k) continue;
        const tot = k.activeCount + k.removedHereCount;
        if (tot > m) m = tot;
      }
    }
    return m;
  }, [dataset.versions, kpisByVersionKey, sgeSharesByVersionKey, colorMode]);

  const filteredMatrixRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.matrix.filter((row) => {
      if (!q) return true;
      const master = rseById.get(row.rseId);
      const hay = `${row.rseId} ${row.name} ${row.spur} ${row.kombiIdRaw} ${master?.functionSummary ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [dataset.matrix, rseById, searchQuery]);

  const groupedRows = useMemo(() => {
    const groups: { spurId: string; rows: typeof filteredMatrixRows }[] = [];
    for (const lane of dataset.lanes) {
      const rows = filteredMatrixRows.filter((r) => r.spur === lane);
      if (rows.length > 0) groups.push({ spurId: lane, rows });
    }
    return groups;
  }, [dataset.lanes, filteredMatrixRows]);

  const cellMatchesFilter = (statusCode: string, kombiIds: string[]): boolean => {
    if (colorMode === 'variation') {
      if (activeVariationFilters.length === 0) return true;
      if (!statusCode) return false;
      return activeVariationFilters.includes(statusCodeToSgeFilterGroup(statusCode as StatusCode));
    }
    if (activeColorFilters.length === 0) return true;
    for (const grp of activeColorFilters) {
      if (grp === 'KOMBI' && kombiIds.length > 0) return true;
      if (statusCode && statusCodeToColorGroup(statusCode as StatusCode) === grp) return true;
    }
    return false;
  };

  const hasActiveMatrixFilters =
    colorMode === 'variation' ? activeVariationFilters.length > 0 : activeColorFilters.length > 0;

  const measureMatrixCells = useCallback(() => {
    const wrap = matrixWrapRef.current;
    if (!wrap || !showKombiLines) {
      setMatrixCellBoxes(new Map());
      return;
    }
    const wRect = wrap.getBoundingClientRect();
    const next = new Map<string, { left: number; cy: number; width: number; height: number }>();
    wrap.querySelectorAll<HTMLElement>('[data-matrix-cell-key]').forEach((el) => {
      const key = el.dataset.matrixCellKey;
      if (!key) return;
      const r = el.getBoundingClientRect();
      next.set(key, {
        left: r.left - wRect.left + wrap.scrollLeft,
        cy: r.top - wRect.top + wrap.scrollTop + r.height / 2,
        width: r.width,
        height: r.height,
      });
    });
    setMatrixCellBoxes(next);
    setMatrixWrapSize({ width: wrap.scrollWidth, height: wrap.scrollHeight });
  }, [showKombiLines]);

  useLayoutEffect(() => {
    const raf = requestAnimationFrame(measureMatrixCells);
    return () => cancelAnimationFrame(raf);
  }, [measureMatrixCells, dataset, groupedRows, detailLevel, labelMode, colorMode]);

  useEffect(() => {
    const wrap = matrixWrapRef.current;
    if (!wrap || !showKombiLines) return;
    const obs = new ResizeObserver(() => requestAnimationFrame(measureMatrixCells));
    obs.observe(wrap);
    return () => obs.disconnect();
  }, [measureMatrixCells, showKombiLines]);

  const matrixKombiTracks = useMemo(() => {
    if (!showKombiLines || matrixCellBoxes.size === 0) return [];
    const byVerKombi = new Map<
      string,
      Map<string, { cellKey: string; left: number; cy: number }[]>
    >();

    for (const row of filteredMatrixRows) {
      for (const ver of dataset.versions) {
        const ev = eventByCellKey.get(`${row.rseId}::${ver.versionKey}`);
        const kombis = ev?.kombiPartIds ?? [];
        if (kombis.length === 0) continue;
        const cellKey = `${row.rseId}::${ver.versionKey}`;
        const box = matrixCellBoxes.get(cellKey);
        if (!box) continue;
        let verMap = byVerKombi.get(ver.versionKey);
        if (!verMap) {
          verMap = new Map();
          byVerKombi.set(ver.versionKey, verMap);
        }
        for (const kId of kombis) {
          const arr = verMap.get(kId) ?? [];
          arr.push({ cellKey, left: box.left, cy: box.cy });
          verMap.set(kId, arr);
        }
      }
    }

    const tracks: {
      trackKey: string;
      kombiId: string;
      color: string;
      railX: number;
      topY: number;
      bottomY: number;
      members: { cellKey: string; left: number; cy: number }[];
    }[] = [];

    for (const [verKey, verMap] of byVerKombi.entries()) {
      const validGroups = Array.from(verMap.entries())
        .filter(([, members]) => members.length >= 2)
        .sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true }));

      validGroups.forEach(([kombiId, members], slotIdx) => {
        const sorted = [...members].sort((a, b) => a.cy - b.cy);
        const minLeft = Math.min(...sorted.map((m) => m.left));
        const railX = Math.max(4, minLeft - 6 - slotIdx * 5);
        const col = getKombiColor(kombiId, kombiColorMap);
        tracks.push({
          trackKey: `${verKey}::${kombiId}`,
          kombiId,
          color: col.stroke,
          railX,
          topY: sorted[0].cy,
          bottomY: sorted[sorted.length - 1].cy,
          members: sorted,
        });
      });
    }
    return tracks;
  }, [showKombiLines, matrixCellBoxes, filteredMatrixRows, dataset.versions, eventByCellKey, kombiColorMap]);

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden">
    <div
      ref={scrollRef}
      data-main-scroll-container="true"
      data-export-root="true"
      onScroll={() => {
        const el = scrollRef.current;
        if (!el || isRestoringScrollRef.current) return;
        let detected: string | null = null;
        if (el.scrollTop > 4) {
          const vpTop = el.getBoundingClientRect().top;
          const rows = el.querySelectorAll<HTMLElement>('[data-rse-row]');
          for (let i = 0; i < rows.length; i++) {
            const r = rows[i].getBoundingClientRect();
            if (r.bottom > vpTop + 2) {
              detected = rows[i].dataset.rseRow || null;
              break;
            }
          }
        }
        topAnchorRseIdRef.current = detected;
        if (lastReportedAnchorRef.current !== detected) {
          lastReportedAnchorRef.current = detected;
          onTopAnchorRseChange?.(detected);
        }
      }}
      className="flex-1 overflow-auto p-4 sm:p-5 space-y-5"
    >
      {/* Section 1: Gestapelte SGE-Balkendiagramme (SGE_Auswertung) */}
      <section
        data-export-section="matrix-chart"
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          data-export-chart-header="true"
          className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800"
        >
          <div className="min-w-0">
            <h2
              data-export-chart-title="true"
              className="flex items-center gap-2 text-[15px] font-bold text-slate-900 dark:text-white"
            >
              <BarChart3 className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              <span>
                {tr(
                  lang,
                  'SGE-Kennzahlen & Gestapelte Generations-Auswertung (G₁ – G₂)',
                  'SGE Metrics & Stacked Generation Analysis (G₁ – G₂)'
                )}
              </span>
            </h2>
          </div>

          {onExportSectionPng && (
            <div ref={chartExportMenuRef} data-export-hide="true" className="relative shrink-0">
              <button
                type="button"
                disabled={isExportingPng}
                aria-expanded={chartExportMenuOpen}
                onClick={() => setChartExportMenuOpen((v) => !v)}
                title={tr(
                  lang,
                  'Matrix-Grafik oder Legende als PNG exportieren (4 Optionen)',
                  'Export Matrix chart or legend as PNG (4 options)'
                )}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  chartExportMenuOpen
                    ? 'border-blue-500 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                    : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span>{tr(lang, 'Grafik exportieren (PNG)', 'Export Chart (PNG)')}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
              </button>

              {chartExportMenuOpen && (
                <div className="absolute right-0 top-full z-40 mt-1.5 w-80 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {tr(lang, 'Matrix-Grafik & Legende (PNG)', 'Matrix Chart & Legend (PNG)')}
                  </div>
                  {chartExportOptions.map((opt) => (
                    <button
                      key={opt.mode}
                      type="button"
                      disabled={isExportingPng}
                      onClick={() => {
                        setChartExportMenuOpen(false);
                        onExportSectionPng('matrix-chart', opt.mode);
                      }}
                      className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800"
                    >
                      <ImageDown className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {opt.title}
                        </div>
                        <div className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                          {opt.subtitle}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Stacked Bars Chart + Side KPI Highlight Cards */}
        <div
          data-export-chart-body="true"
          className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12"
        >
          <div data-export-chart-bars="true" className="lg:col-span-8 overflow-x-auto">
            <div
              data-export-chart-grid="true"
              style={{
                gridTemplateColumns: `max-content repeat(${Math.max(1, dataset.versions.length)}, minmax(0, 1fr))`,
              }}
              className="grid w-full items-stretch gap-x-2 sm:gap-x-3 pt-1"
            >
              {/* ROW 1: Clear label + System Element Count above each bar */}
              <div className="flex flex-col items-end justify-end pb-1 pr-2.5 text-right leading-tight">
                <span className="text-[12px] font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                  {tr(lang, 'Anzahl TSE', 'SSE Count')}
                </span>
                <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {tr(lang, '(Systembestand)', '(System State)')}
                </span>
              </div>
              {dataset.versions.map((ver, idx) => {
                const kpi = kpisByVersionKey.get(ver.versionKey);
                if (!kpi) return <div key={`cnt-${ver.versionKey}`} />;
                const sgeShare = sgeSharesByVersionKey.get(ver.versionKey);
                const isSel = idx === selectedVersionIndex;
                const isHov = hoveredChartColIdx === idx;
                const countVal =
                  colorMode === 'variation' ? sgeShare?.total ?? 0 : kpi.activeCount;
                return (
                  <button
                    key={`cnt-${ver.versionKey}`}
                    type="button"
                    data-export-chart-bar-item="true"
                    data-export-neutral-selection={isSel ? 'bar' : undefined}
                    onClick={() => onSelectVersionIndex(idx)}
                    onMouseEnter={() => setHoveredChartColIdx(idx)}
                    onMouseLeave={() => setHoveredChartColIdx(null)}
                    title={`${formatSgeCodeUnicode(ver.engineeringGenId)}: ${countVal} ${tr(lang, 'aktive TSE im Systembestand', 'active SSEs in system state')}`}
                    className={`flex items-end justify-center rounded-t-lg px-1 pt-1.5 pb-1 font-mono text-[13.5px] font-extrabold tabular-nums text-slate-900 transition-colors dark:text-white ${
                      isSel
                        ? 'bg-blue-50/90 dark:bg-blue-950/40'
                        : isHov
                          ? 'bg-slate-50 dark:bg-slate-800/50'
                          : ''
                    }`}
                  >
                    {countVal}
                  </button>
                );
              })}

              {/* ROW 2: Y-Axis Ticks + Stacked Vertical Bars */}
              <div className="flex flex-col items-end justify-between border-b-2 border-slate-300 py-0.5 pr-2.5 text-right font-mono text-[11px] font-semibold tabular-nums text-slate-400 dark:border-slate-600 dark:text-slate-500">
                <span>{maxBarTotal}</span>
                <span>{Math.round(maxBarTotal / 2)}</span>
                <span>0</span>
              </div>
              {dataset.versions.map((ver, idx) => {
                const kpi = kpisByVersionKey.get(ver.versionKey);
                if (!kpi) return <div key={`bar-${ver.versionKey}`} />;
                const sgeShare = sgeSharesByVersionKey.get(ver.versionKey);
                const isSel = idx === selectedVersionIndex;
                const isHov = hoveredChartColIdx === idx;
                const barTotal =
                  colorMode === 'variation'
                    ? sgeShare?.total ?? 0
                    : kpi.activeCount + kpi.removedHereCount;
                const barHeightPx = Math.max(18, Math.round((barTotal / maxBarTotal) * 164));

                const renderedSegs =
                  colorMode === 'planning'
                    ? ISEM_STACK_GROUPS.map((seg) => {
                        const val = kpi.countsByGroup[seg.group];
                        const sw = palette[seg.group];
                        return {
                          key: seg.group,
                          val,
                          bg: sw.bg,
                          text: sw.text,
                          border: sw.border,
                          title: `${formatSgeCodeUnicode(ver.engineeringGenId)} · ${seg.label} (${getIsemCategoryTitle(seg.group, lang)}): ${val} ${tr(lang, 'TSE', 'SSE')}`,
                        };
                      }).filter((s) => s.val > 0)
                    : SGE_STACK_GROUPS.map((seg) => {
                        const found = sgeShare?.segments.find((s) => s.key === seg.group);
                        const val = found?.count ?? 0;
                        const vc = VARIATION_MARKER_COLORS[seg.group];
                        return {
                          key: seg.group,
                          val,
                          bg: vc.bg,
                          text: vc.text,
                          border: vc.border,
                          title: `${formatSgeCodeUnicode(ver.engineeringGenId)} · ${seg.label}: ${val} (${found?.pct ?? 0}%)`,
                        };
                      }).filter((s) => s.val > 0);

                // Compute exact vertical centers & collision-free right-side leader-line callouts for thin segments (< 15px)
                let cumBottom = 0;
                const thinCallouts: {
                  key: string;
                  val: number;
                  segFromBottom: number;
                  labelFromBottom: number;
                }[] = [];
                const segsWithGeom = renderedSegs.map((s) => {
                  const pct = (s.val / Math.max(1, barTotal)) * 100;
                  const segHeightPx = (s.val / Math.max(1, barTotal)) * barHeightPx;
                  const centerFromBottom = cumBottom + segHeightPx / 2;
                  cumBottom += segHeightPx;
                  const fitsInside = segHeightPx >= 15;
                  if (!fitsInside) {
                    thinCallouts.push({
                      key: s.key,
                      val: s.val,
                      segFromBottom: centerFromBottom,
                      labelFromBottom: centerFromBottom,
                    });
                  }
                  return { ...s, pct, fitsInside };
                });

                // Prevent adjacent thin-segment callout labels from overlapping vertically
                const minCalloutGap = 12;
                for (let i = 1; i < thinCallouts.length; i++) {
                  if (
                    thinCallouts[i].labelFromBottom - thinCallouts[i - 1].labelFromBottom <
                    minCalloutGap
                  ) {
                    thinCallouts[i].labelFromBottom =
                      thinCallouts[i - 1].labelFromBottom + minCalloutGap;
                  }
                }
                if (
                  thinCallouts.length > 0 &&
                  thinCallouts[thinCallouts.length - 1].labelFromBottom > 162
                ) {
                  const shift = thinCallouts[thinCallouts.length - 1].labelFromBottom - 162;
                  for (let i = thinCallouts.length - 1; i >= 0; i--) {
                    thinCallouts[i].labelFromBottom = Math.max(
                      6,
                      thinCallouts[i].labelFromBottom - shift
                    );
                  }
                }

                return (
                  <button
                    key={`bar-${ver.versionKey}`}
                    type="button"
                    data-export-neutral-selection={isSel ? 'bar' : undefined}
                    onClick={() => onSelectVersionIndex(idx)}
                    onMouseEnter={() => setHoveredChartColIdx(idx)}
                    onMouseLeave={() => setHoveredChartColIdx(null)}
                    className={`flex items-end justify-center border-b-2 border-slate-300 px-1 transition-colors dark:border-slate-600 ${
                      isSel
                        ? 'bg-blue-50/90 dark:bg-blue-950/40'
                        : isHov
                          ? 'bg-slate-50 dark:bg-slate-800/50'
                          : ''
                    }`}
                  >
                    <div
                      data-export-chart-bar-track="true"
                      style={{ height: 168 }}
                      className="relative flex w-full max-w-[44px] flex-col justify-end"
                    >
                      <div
                        data-export-chart-bar-fill="true"
                        style={{ height: barHeightPx }}
                        className="flex w-full flex-col-reverse overflow-hidden rounded-t-md shadow-2xs"
                      >
                        {segsWithGeom.map((seg) => (
                          <div
                            key={seg.key}
                            style={{
                              height: `${seg.pct}%`,
                              backgroundColor: seg.bg,
                              color: seg.text,
                            }}
                            title={seg.title}
                            className="flex items-center justify-center overflow-hidden font-mono text-[11px] font-extrabold leading-none"
                          >
                            {seg.fitsInside ? seg.val : ''}
                          </div>
                        ))}
                      </div>

                      {/* Leader-line callouts for thin segments that cannot fit a number inside */}
                      {thinCallouts.length > 0 && (
                        <svg
                          width="22"
                          height="168"
                          viewBox="0 0 22 168"
                          aria-hidden="true"
                          className="pointer-events-none absolute left-full top-0 overflow-visible text-slate-700 dark:text-slate-200"
                        >
                          {thinCallouts.map((c) => {
                            const segY = Math.round((168 - c.segFromBottom) * 10) / 10;
                            const lblY = Math.round((168 - c.labelFromBottom) * 10) / 10;
                            return (
                              <g key={c.key}>
                                <circle cx="0" cy={segY} r="1.6" fill="currentColor" opacity="0.75" />
                                <line
                                  x1="0"
                                  y1={segY}
                                  x2="7"
                                  y2={lblY}
                                  stroke="currentColor"
                                  strokeWidth="1.15"
                                  strokeLinecap="round"
                                  opacity="0.7"
                                />
                                <text
                                  x="9"
                                  y={lblY}
                                  dominantBaseline="central"
                                  fontSize="10.5"
                                  fontWeight="800"
                                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                                  fill="currentColor"
                                >
                                  {c.val}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      )}
                    </div>
                  </button>
                );
              })}

              {/* ROW 3: Generation Identifiers */}
              <div className="flex flex-col items-end justify-center pr-2.5 pt-1.5 pb-1 text-right leading-tight">
                <span className="text-[12px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  {tr(lang, 'Generation', 'Generation')}
                </span>
              </div>
              {dataset.versions.map((ver, idx) => {
                const isSel = idx === selectedVersionIndex;
                const isHov = hoveredChartColIdx === idx;
                return (
                  <button
                    key={`gen-${ver.versionKey}`}
                    type="button"
                    data-export-neutral-selection={isSel ? 'bar' : undefined}
                    onClick={() => onSelectVersionIndex(idx)}
                    onMouseEnter={() => setHoveredChartColIdx(idx)}
                    onMouseLeave={() => setHoveredChartColIdx(null)}
                    className={`flex flex-col items-center justify-center px-1 pt-1.5 pb-1 transition-colors ${
                      isSel
                        ? 'bg-blue-50/90 dark:bg-blue-950/40'
                        : isHov
                          ? 'bg-slate-50 dark:bg-slate-800/50'
                          : ''
                    }`}
                  >
                    <span className="text-[13.5px] font-extrabold leading-tight text-slate-900 dark:text-white">
                      <SgeIndexSpan code={ver.engineeringGenId} />
                    </span>
                    <span className="font-mono text-[11px] font-semibold leading-tight text-slate-500 dark:text-slate-400">
                      <SgeIndexSpan code={ver.generationId} />
                    </span>
                  </button>
                );
              })}

              {/* ROW 4: Carryover (CV) Share of Active System Elements */}
              <div className="flex flex-col items-end justify-center border-t border-slate-200/90 py-1.5 pr-2.5 text-right leading-tight dark:border-slate-700/80">
                <span className="text-[12px] font-bold text-blue-900 dark:text-blue-200 whitespace-nowrap">
                  {colorMode === 'planning' ? 'CV' : formatVariationCode('CV', lang)}-
                  {tr(lang, 'Anteil', 'Share')}
                </span>
                <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {tr(lang, 'am Systembestand', 'of system state')}
                </span>
              </div>
              {dataset.versions.map((ver, idx) => {
                const kpi = kpisByVersionKey.get(ver.versionKey);
                if (!kpi) return <div key={`cv-${ver.versionKey}`} />;
                const isSel = idx === selectedVersionIndex;
                const isHov = hoveredChartColIdx === idx;
                const cvPct = Math.round(kpi.carryoverRatio * 100);
                return (
                  <button
                    key={`cv-${ver.versionKey}`}
                    type="button"
                    data-export-neutral-selection={isSel ? 'bar' : undefined}
                    onClick={() => onSelectVersionIndex(idx)}
                    onMouseEnter={() => setHoveredChartColIdx(idx)}
                    onMouseLeave={() => setHoveredChartColIdx(null)}
                    title={`${formatSgeCodeUnicode(ver.engineeringGenId)}: ${cvPct} % ${formatVariationCode('CV', lang)} ${tr(lang, 'Anteil am Systembestand', 'share of system state')} (${kpi.countsByCode.CV}/${kpi.activeCount})`}
                    className={`flex items-center justify-center border-t border-slate-200/90 px-1 py-1.5 font-mono text-[12.5px] font-bold tabular-nums transition-colors dark:border-slate-700/80 ${
                      cvPct > 0
                        ? 'text-blue-900 dark:text-blue-200'
                        : 'text-slate-400 dark:text-slate-500'
                    } ${
                      isSel
                        ? 'bg-blue-50/90 dark:bg-blue-950/40'
                        : isHov
                          ? 'bg-slate-50 dark:bg-slate-800/50'
                          : ''
                    }`}
                  >
                    {cvPct}&nbsp;%
                  </button>
                );
              })}

              {/* ROW 5: Unplanned Deviation (UD) Share of Changes */}
              <div className="flex flex-col items-end justify-center border-t border-slate-200/90 py-1.5 pr-2.5 text-right leading-tight dark:border-slate-700/80">
                <span className="text-[12px] font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap">
                  UD-{tr(lang, 'Anteil', 'Share')}
                </span>
                <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {tr(lang, 'an Änderungen', 'of changes')}
                </span>
              </div>
              {dataset.versions.map((ver, idx) => {
                const kpi = kpisByVersionKey.get(ver.versionKey);
                if (!kpi) return <div key={`ud-${ver.versionKey}`} />;
                const isSel = idx === selectedVersionIndex;
                const isHov = hoveredChartColIdx === idx;
                const udPct = Math.round(kpi.unplannedRatio * 100);
                return (
                  <button
                    key={`ud-${ver.versionKey}`}
                    type="button"
                    data-export-neutral-selection={isSel ? 'bar' : undefined}
                    onClick={() => onSelectVersionIndex(idx)}
                    onMouseEnter={() => setHoveredChartColIdx(idx)}
                    onMouseLeave={() => setHoveredChartColIdx(null)}
                    title={`${formatSgeCodeUnicode(ver.engineeringGenId)}: ${udPct} % UD ${tr(lang, 'Anteil an allen Änderungen', 'share of all changes')} (${kpi.unplannedDeviations})`}
                    className={`flex items-center justify-center rounded-b-lg border-t border-slate-200/90 px-1 py-1.5 font-mono text-[12.5px] font-bold tabular-nums transition-colors dark:border-slate-700/80 ${
                      kpi.unplannedDeviations > 0
                        ? 'text-amber-800 dark:text-amber-300'
                        : 'text-slate-400 dark:text-slate-500'
                    } ${
                      isSel
                        ? 'bg-blue-50/90 dark:bg-blue-950/40'
                        : isHov
                          ? 'bg-slate-50 dark:bg-slate-800/50'
                          : ''
                    }`}
                  >
                    {udPct}&nbsp;%
                  </button>
                );
              })}
            </div>

            {/* Integrated Full Color-Code Legend (automatically included in "mit Legende" export and hidden in "ohne Legende" export) */}
            <div
              data-export-chart-legend="true"
              className="mt-3 flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/90 px-2.5 py-2 dark:border-slate-700/80 dark:bg-slate-800/60"
            >
              <span className="mr-1 text-[11.5px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 whitespace-nowrap">
                {tr(lang, 'Farbcode:', 'Color Code:')}
              </span>
              {chartLegendItems.map((item) => (
                <span
                  key={item.key}
                  style={{
                    backgroundColor: item.bg,
                    borderColor: item.border,
                    color: item.text,
                    borderStyle: item.dashed ? 'dashed' : 'solid',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[12px] leading-snug"
                >
                  <span className="font-mono text-[12px] font-extrabold">{item.code}</span>
                  <span className="font-medium">{item.label}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Right KPI Highlight Cards for Selected Version */}
          <div
            data-export-chart-only-hide="true"
            className="grid grid-cols-2 gap-2.5 lg:col-span-4 content-start"
          >
            {(() => {
              const selKpi = kpisByVersionKey.get(selectedVersion.versionKey);
              if (!selKpi) return null;
              return (
                <>
                  <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/50">
                    <div className="text-[10px] font-semibold uppercase text-slate-500">
                      {tr(lang, 'Aktive TSE', 'Active SSEs')} ({formatSgeCodeUnicode(selectedVersion.engineeringGenId)})
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
                      {selKpi.activeCount}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {selKpi.countsByGroup.KOMBI} {tr(lang, 'davon in KOMBI integriert', 'integrated into KOMBI')}
                    </div>
                  </div>
                  <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 dark:border-blue-900/60 dark:bg-blue-950/30">
                    <div className="text-[10px] font-semibold uppercase text-blue-800 dark:text-blue-300">
                      {tr(lang, 'Carryover-Quote (CV)', 'Carryover Rate (CV)')}
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold text-blue-900 dark:text-blue-200">
                      {Math.round(selKpi.carryoverRatio * 100)}%
                    </div>
                    <div className="text-[11px] text-blue-800/80 dark:text-blue-300/80">
                      {selKpi.countsByCode.CV} {tr(lang, 'unverändert übernommen', 'carried over unchanged')}
                    </div>
                  </div>
                  <div className="rounded-lg border border-orange-200 bg-orange-50/60 p-3 dark:border-orange-900/60 dark:bg-orange-950/30">
                    <div className="text-[10px] font-semibold uppercase text-orange-800 dark:text-orange-300">
                      {tr(lang, 'Geplante Änderungen (EC)', 'Planned Changes (EC)')}
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold text-orange-900 dark:text-orange-200">
                      {selKpi.plannedChanges}
                    </div>
                    <div className="text-[11px] text-orange-800/80 dark:text-orange-300/80">
                      {selKpi.countsByCode['EC-AV']} AV · {selKpi.countsByCode['EC-PV']} PV
                    </div>
                  </div>
                  <div className="rounded-lg border border-amber-300 bg-amber-50/70 p-3 dark:border-amber-900/60 dark:bg-amber-950/30">
                    <div className="text-[10px] font-semibold uppercase text-amber-900 dark:text-amber-300">
                      {tr(lang, 'Ungeplante Abweichungen (UD)', 'Unplanned Deviations (UD)')}
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold text-amber-950 dark:text-amber-200">
                      {selKpi.unplannedDeviations}
                    </div>
                    <div className="text-[11px] text-amber-900/80 dark:text-amber-300/80">
                      {Math.round(selKpi.unplannedRatio * 100)}% {tr(lang, 'Anteil an Änderungen', 'share of changes')}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>

        {/* Live Reactive Systemstand Description (updates automatically whenever selectedVersion changes) */}
        <div
          data-export-chart-only-hide="true"
          className="mt-3 flex flex-wrap items-start gap-2 rounded-lg border border-sky-200/80 bg-sky-50/60 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800/70"
        >
          <span className="shrink-0 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white dark:bg-blue-600">
            {tr(lang, 'Systemstand', 'System State')} <SgeIndexSpan code={selectedVersion.engineeringGenId} />
          </span>
          <div className="min-w-0 flex-1">
            <span className="font-bold text-slate-900 dark:text-white">
              {stripVersionPrefix(selectedVersion.phaseName)}:{' '}
            </span>
            <span className="text-slate-700 dark:text-slate-200">
              {selectedVersion.systemStateSummary || tr(lang, 'Keine Systemstand-Einordnung hinterlegt.', 'No system state summary recorded.')}
            </span>
          </div>
        </div>
      </section>

      {/* Section 2: 48 x 7 RSE_Phasenmatrix Heatmap */}
      <section
        ref={matrixWrapRef}
        data-export-section="matrix-table"
        className="relative overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
      >
        {onExportSectionPng && (
          <div
            data-export-hide="true"
            className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2 dark:border-slate-800"
          >
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {tr(lang, 'TSE-Phasenmatrix', 'SSE Phase Matrix')}
            </span>
            <button
              type="button"
              disabled={isExportingPng}
              onClick={() => onExportSectionPng('matrix-table')}
              title={tr(
                lang,
                'Nur TSE-Matrix-Tabelle als PNG exportieren',
                'Export SSE matrix table only as PNG'
              )}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Camera className="h-3 w-3" />
              <span>{tr(lang, 'Tabelle als PNG', 'Table PNG')}</span>
            </button>
          </div>
        )}
        {showKombiLines && matrixKombiTracks.length > 0 && (
          <svg
            width={matrixWrapSize.width}
            height={matrixWrapSize.height}
            className="pointer-events-none absolute left-0 top-0 z-20 overflow-visible"
          >
            {matrixKombiTracks.map((track) => {
              const isTrackHovered =
                activeKombiSet.has(track.trackKey) || activeKombiSet.has(track.kombiId);
              return (
                <g key={`m-track-${track.trackKey}`}>
                  <line
                    x1={track.railX}
                    y1={track.topY}
                    x2={track.railX}
                    y2={track.bottomY}
                    stroke={track.color}
                    strokeWidth={isTrackHovered ? 2 : 1.25}
                    strokeDasharray="3.5 3.5"
                    opacity={isTrackHovered ? 0.95 : 0.48}
                  />
                  {track.members.map((m) => (
                    <g key={`m-anc-${track.trackKey}-${m.cellKey}`}>
                      <line
                        x1={track.railX}
                        y1={m.cy}
                        x2={m.left}
                        y2={m.cy}
                        stroke={track.color}
                        strokeWidth={isTrackHovered ? 2.2 : 1.6}
                        opacity={isTrackHovered ? 1 : 0.85}
                      />
                      <circle
                        cx={track.railX}
                        cy={m.cy}
                        r={isTrackHovered ? 3.6 : 2.8}
                        fill={track.color}
                        stroke="#FFFFFF"
                        strokeWidth={1.1}
                      />
                      <circle cx={m.left} cy={m.cy} r={2} fill={track.color} />
                    </g>
                  ))}
                </g>
              );
            })}
          </svg>
        )}
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-sky-50/90 dark:bg-slate-800/90">
            <tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="sticky left-0 z-20 min-w-[74px] bg-sky-50 px-3 py-2.5 font-mono text-[11px] font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                {tr(lang, 'TSE-ID', 'SSE ID')}
              </th>
              <th className="min-w-[220px] px-3 py-2.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                {tr(lang, 'Teilsystem / TSE', 'Subsystem / SSE')}
              </th>
              <th className="min-w-[95px] px-2.5 py-2.5 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                KOMBI / It.
              </th>
              {dataset.versions.map((ver, idx) => {
                const isSelected = idx === selectedVersionIndex;
                return (
                  <th
                    key={ver.versionKey}
                    data-export-neutral-selection={isSelected ? 'th' : undefined}
                    onClick={() => onSelectVersionIndex(idx)}
                    className={`min-w-[102px] cursor-pointer border-l border-slate-200/90 px-2 py-2 text-center transition-colors dark:border-slate-700 ${
                      isSelected
                        ? 'bg-blue-100/85 text-blue-950 dark:bg-blue-950/75 dark:text-blue-100'
                        : 'hover:bg-sky-100/80 dark:hover:bg-slate-700/70'
                    }`}
                  >
                    <div className="text-[10px] font-semibold text-slate-500">
                      <SgeIndexSpan code={ver.generationId} />
                    </div>
                    <div className="text-xs font-bold">
                      <SgeIndexSpan code={ver.engineeringGenId} />
                    </div>
                    <div className="truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      {stripVersionPrefix(ver.phaseName)}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {groupedRows.map(({ spurId, rows }) => {
              const { code } = formatLaneCodeAndLabel(spurId, lang);
              const dash = dashboardBySpur.get(spurId);
              const laneLabel = getLaneDisplayName(spurId, dash?.name, lang);

              return (
                <React.Fragment key={spurId}>
                  <tr className="bg-slate-100/85 dark:bg-slate-800/70">
                    <td
                      data-sge-tile="true"
                      colSpan={3 + dataset.versions.length}
                      className="px-3 py-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100"
                    >
                      <span className="mr-2 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-white dark:bg-slate-700">
                        {code}
                      </span>
                      <span className="text-[11px]">{laneLabel}</span>
                      <span className="ml-2 font-mono text-[10px] font-normal text-slate-500 dark:text-slate-400">
                        ({rows.length} {tr(lang, 'TSE', 'SSE')})
                      </span>
                    </td>
                  </tr>

                  {rows.map((row) => {
                    const master = rseById.get(row.rseId);
                    const isSelected = selectedRseId === row.rseId;
                    const rowMatches = cellMatchesFilter(
                      row.statusByVersionKey[selectedVersion.versionKey] ?? '',
                      row.kombiIds
                    );

                    return (
                      <tr
                        key={row.rseId}
                        data-rse-row={row.rseId}
                        data-export-neutral-selection={isSelected ? 'tr' : undefined}
                        onClick={() => onSelectRse(row.rseId)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-50/70 dark:bg-blue-950/35'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        } ${!rowMatches ? 'opacity-35 hover:opacity-85' : ''}`}
                      >
                        <td
                          data-sge-tile="true"
                          className="sticky left-0 z-10 bg-inherit px-3 py-2 font-mono text-[11px] font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap"
                        >
                          <span className="text-[11px]">{row.rseId}</span>
                        </td>
                        <td
                          data-sge-tile="true"
                          className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200"
                        >
                          <div className="line-clamp-1 text-[11px]" title={row.name}>
                            {row.name}
                          </div>
                          {detailLevel >= 2 && master?.functionSummary && (
                            <div className="line-clamp-1 text-[10px] font-normal text-slate-500 dark:text-slate-400">
                              {master.functionSummary}
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-2 whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            {row.kombiIds.map((kId) => {
                              const kCol = getKombiColor(kId, kombiColorMap);
                              return (
                                <span
                                  key={kId}
                                  onMouseEnter={() => setHoveredKombiKeys([kId])}
                                  onMouseLeave={() => setHoveredKombiKeys([])}
                                  style={{
                                    backgroundColor: kCol.bg,
                                    borderColor: kCol.stroke,
                                    color: kCol.text,
                                  }}
                                  title={`${kId} – beteiligte Kacheln hervorheben`}
                                  className="inline-flex items-center gap-0.5 rounded border px-1 py-0.5 font-mono text-[9px] font-bold"
                                >
                                  <Link2 className="h-2.5 w-2.5" />
                                  {kId.replace('KOMBI-', 'K')}
                                </span>
                              );
                            })}
                            {master && master.microIterationsCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-blue-50 px-1 py-0.5 font-mono text-[9px] font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                                <RefreshCw className="h-2.5 w-2.5" />
                                {master.microIterationsCount}
                              </span>
                            )}
                          </div>
                        </td>

                        {dataset.versions.map((ver, idx) => {
                          const codeVal = row.statusByVersionKey[ver.versionKey] ?? '';
                          const isColSelected = idx === selectedVersionIndex;
                          const sw = getSwatchForStatus(
                            codeVal,
                            colorMode,
                            palette,
                            master?.currentLifecycle
                          );
                          const ev = eventByCellKey.get(`${row.rseId}::${ver.versionKey}`);
                          const cellKombis = ev?.kombiPartIds ?? [];
                          const matchedCellKombiColors = cellKombis
                            .filter(
                              (k) =>
                                activeKombiSet.has(`${ver.versionKey}::${k}`) ||
                                activeKombiSet.has(k)
                            )
                            .map((k) => getKombiColor(k, kombiColorMap).stroke);
                          const isCellKombiHighlighted = matchedCellKombiColors.length > 0;
                          const cellKombiShadow = buildKombiOutlineBoxShadow(
                            matchedCellKombiColors,
                            true
                          );
                          const isCellKombiDimmed =
                            activeKombiSet.size > 0 && !isCellKombiHighlighted;
                          const isCellHighlighted = cellMatchesFilter(codeVal, cellKombis);
                          const tileSeqNum = tileNumberByNodeKey?.get(
                            `${row.rseId}::${ver.versionKey}`
                          );

                          return (
                            <td
                              key={ver.versionKey}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectVersionIndex(idx);
                                if (isEdit) {
                                  onOpenModal({
                                    kind: 'upsert-event',
                                    rseId: row.rseId,
                                    versionKey: ver.versionKey,
                                    existing: ev,
                                  });
                                } else {
                                  onSelectRse(row.rseId);
                                }
                              }}
                              onMouseEnter={(e) => {
                                if (cellKombis.length > 0) {
                                  setHoveredKombiKeys(
                                    cellKombis.map((k) => `${ver.versionKey}::${k}`)
                                  );
                                }
                                if (!codeVal) return;
                                setTooltip({
                                  x: e.clientX,
                                  y: e.clientY,
                                  badge: codeVal,
                                  badgeSwatch: sw,
                                  title: `${row.rseId} · ${row.name}`,
                                  subtitle: `${formatSgeCodeUnicode(ver.engineeringGenId)} · ${stripVersionPrefix(ver.phaseName)}${tileSeqNum !== undefined ? ` (#${tileSeqNum})` : ''}`,
                                  description: ev?.stateDescription || master?.functionSummary,
                                  rationale: ev?.rationale || undefined,
                                });
                              }}
                              onMouseMove={(e) =>
                                setTooltip((prev) =>
                                  prev ? { ...prev, x: e.clientX, y: e.clientY } : prev
                                )
                              }
                              onMouseLeave={() => {
                                setHoveredKombiKeys([]);
                                setTooltip(null);
                              }}
                              data-export-neutral-selection={isColSelected ? 'td' : undefined}
                              className={`border-l border-slate-100 px-1.5 py-1.5 text-center dark:border-slate-800/80 ${
                                isColSelected ? 'bg-blue-50/50 dark:bg-blue-950/25' : ''
                              }`}
                            >
                              {codeVal ? (
                                <span
                                  data-matrix-cell-key={`${row.rseId}::${ver.versionKey}`}
                                  style={{
                                    backgroundColor: sw.bg,
                                    borderColor: isCellKombiHighlighted
                                      ? matchedCellKombiColors[0]
                                      : sw.border,
                                    color: sw.text,
                                    borderStyle: sw.dashed ? 'dashed' : 'solid',
                                    ...(cellKombiShadow ? { boxShadow: cellKombiShadow } : {}),
                                  }}
                                  className={`inline-flex min-w-[58px] items-center justify-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold transition-all ${
                                    isCellKombiHighlighted ? 'shadow-sm' : ''
                                  } ${
                                    hasActiveMatrixFilters && !isCellHighlighted
                                      ? 'opacity-20'
                                      : isCellKombiDimmed
                                        ? 'opacity-[0.68]'
                                        : 'opacity-100'
                                  }`}
                                >
                                  {labelMode === 'laufnummer' && tileSeqNum !== undefined
                                    ? tileSeqNum
                                    : colorMode === 'variation'
                                      ? getVariationShortLabel(codeVal, lang)
                                      : formatStatusCodeDisplay(codeVal, lang)}
                                </span>
                              ) : (
                                <span className="font-mono text-[10px] text-slate-300 dark:text-slate-700">
                                  {isEdit ? '+' : '·'}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Section 3: Bauteil-Integrationen (KOMBI-01 .. KOMBI-06) */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Link2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span>{tr(lang, 'Bauteil-Integrationen', 'Component Integrations')} ({dataset.kombis.length} {tr(lang, 'KOMBI-Bauteile', 'KOMBI Components')})</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {tr(
                lang,
                'Teilsystemübergreifende Funktionsintegrationen – Klick auf ein TSE öffnet direkt dessen Deep-Dive.',
                'Cross-subsystem function integrations – click an SSE to open its deep dive directly.'
              )}
            </p>
          </div>
          {isEdit && (
            <button
              type="button"
              onClick={() => onOpenModal({ kind: 'upsert-kombi' })}
              className="inline-flex items-center gap-1 rounded-md bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{tr(lang, 'Neues KOMBI', 'New KOMBI')}</span>
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3.5 lg:grid-cols-2 2xl:grid-cols-3">
          {dataset.kombis.map((kombi) => {
            const refKey = kombi.mediaRef || `kombi:${kombi.kombiId}`;
            const kCol = getKombiColor(kombi.kombiId, kombiColorMap);
            const isKombiCardActive = activeKombiSet.has(kombi.kombiId);
            return (
              <div
                key={kombi.kombiId}
                onMouseEnter={() => setHoveredKombiKeys([kombi.kombiId])}
                onMouseLeave={() => setHoveredKombiKeys([])}
                style={
                  isKombiCardActive
                    ? { borderColor: kCol.stroke, boxShadow: `0 0 0 2px ${kCol.stroke}` }
                    : undefined
                }
                className={`flex flex-col justify-between rounded-xl border p-3.5 transition-all ${
                  isKombiCardActive
                    ? 'bg-slate-50 dark:bg-slate-900'
                    : 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/40'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      style={{
                        backgroundColor: kCol.bg,
                        borderColor: kCol.stroke,
                        color: kCol.text,
                      }}
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-bold"
                    >
                      <Link2 className="h-3 w-3" />
                      {kombi.kombiId}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        ab {kombi.integratedFromPhase}
                      </span>
                      {isEdit && (
                        <button
                          type="button"
                          onClick={() => onOpenModal({ kind: 'upsert-kombi', existing: kombi })}
                          title={`${kombi.kombiId} bearbeiten`}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-2 text-xs font-bold leading-snug text-slate-900 dark:text-slate-100">
                    {kombi.partName}
                  </h3>
                  <div className="mt-1 text-[11px] font-medium text-teal-700 dark:text-teal-300">
                    {kombi.variationType} · {kombi.involvedLanes}
                  </div>
                  {detailLevel >= 2 && (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {kombi.rationale}
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {kombi.involvedRseIds.map((rseId) => (
                      <button
                        key={rseId}
                        type="button"
                        onClick={() => onSelectRse(rseId)}
                        className="rounded border border-teal-200 bg-teal-50/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-900 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200"
                      >
                        {rseId}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3">
                  <MediaDropzone
                    refKey={refKey}
                    mediaRefLabel={kombi.mediaRef}
                    title={`${kombi.kombiId}: ${kombi.partName}`}
                    attachment={mediaMap[refKey] ?? mediaMap[`kombi:${kombi.kombiId}`]}
                    appMode={appMode}
                    compact
                    onUploadFile={onUploadMedia}
                    onUpdateCaption={onUpdateMediaCaption}
                    onDelete={onDeleteMedia}
                    onOpenLightbox={onOpenLightbox}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <HoverTooltip data={tooltip} />
    </div>
    <ScrollToTopButton containerRef={scrollRef} />
    </div>
  );
};
