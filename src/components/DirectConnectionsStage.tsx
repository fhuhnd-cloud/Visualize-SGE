import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  FlaskConical,
  Lightbulb,
  Link2,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  ColorMode,
  ConnectionArrow,
  CustomPalette,
  DetailLevel,
  LabelDisplayMode,
  MediaAttachment,
  NomenclatureLang,
  PhaseVersionConfig,
  RseMaster,
  RsePhaseEvent,
  SgeDataset,
} from '../types/sge';
import {
  countEventIsemCategories,
  countReferencesByVariation,
  getCausesForEvent,
  getLearningsForEvent,
  getRseTabCountsForEvent,
  getStepsForEvent,
  isEventFinalState,
} from '../utils/sgeAnalytics';
import {
  ALL_EDGE_CATEGORIES,
  EDGE_STYLES,
  VARIATION_MARKER_COLORS,
  buildKombiColorMap,
  formatSgeCodeUnicode,
  formatVariationCode,
  getCardBorderStyle,
  getKombiColor,
  getLaneDisplayName,
  getSwatchForStatus,
  makeCompactHeadline,
  stripRsePrefix,
} from '../utils/sgeVisualConfig';
import { getEventMediaList } from '../utils/storage';
import { SgeIndexSpan } from './SgeStage3DetailPanel';

export interface FocusNodeDescriptor {
  nodeKey: string;
  rse: RseMaster;
  colId: string;
  colLabelTop: string;
  version: PhaseVersionConfig;
  versionIndex: number;
  event: RsePhaseEvent | null;
  isFirstCol: boolean;
}

export interface FocusConnectionItem {
  node: FocusNodeDescriptor;
  arrows: ConnectionArrow[];
}

interface DirectConnectionsStageProps {
  centerNode: FocusNodeDescriptor;
  incoming: FocusConnectionItem[];
  outgoing: FocusConnectionItem[];
  dataset: SgeDataset;
  detailLevel: DetailLevel;
  colorMode: ColorMode;
  labelMode: LabelDisplayMode;
  lang: NomenclatureLang;
  palette: CustomPalette;
  darkMode: boolean;
  showPhotos: boolean;
  showMinimalColors: boolean;
  tileNumberByNodeKey: Map<string, number>;
  mediaMap: Record<string, MediaAttachment>;
  eventsByRseId: Map<string, RsePhaseEvent[]>;
  microByVerKey: Map<string, SgeDataset['microIterations']>;
  onSelectNode: (node: FocusNodeDescriptor) => void;
  onSelectArrow: (arrowId: string) => void;
  onClose: () => void;
}

interface MeasuredRect {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
  cx: number;
  cy: number;
}

/**
 * Organized direct-connections stage rendered cleanly to the left of the right-hand
 * Detail Drawer when a tile is clicked in "Rand" (sidebar) mode.
 *
 * - Displays all direct incoming & outgoing developments and causal connections around the clicked tile.
 * - Uses Detail Level 0, 1, or 2 (automatically rendering Level 2 Standard when Level 3 Deep Dive is active).
 * - Adapts card widths, column layout, and spacing dynamically to the available viewport area left of the drawer.
 * - Background canvas stays faded and unchanged underneath.
 */
export const DirectConnectionsStage: React.FC<DirectConnectionsStageProps> = ({
  centerNode,
  incoming,
  outgoing,
  dataset,
  detailLevel,
  colorMode,
  labelMode,
  lang,
  palette,
  darkMode,
  showPhotos,
  showMinimalColors,
  tileNumberByNodeKey,
  mediaMap,
  eventsByRseId,
  microByVerKey,
  onSelectNode,
  onSelectArrow,
  onClose,
}) => {
  // Rule: Detail level 0, 1, 2 kept as-is; if 3 (Deep Dive) is active, render in View 2 (Standard)!
  const effectiveLevel: 0 | 1 | 2 = detailLevel === 3 ? 2 : detailLevel;

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 820, height: 640 });
  const [drawerWidth, setDrawerWidth] = useState(560);
  const [headerBottom, setHeaderBottom] = useState(86);
  const [rects, setRects] = useState<Map<string, MeasuredRect>>(new Map());
  const [canvasSize, setCanvasSize] = useState({ width: 760, height: 420 });

  const kombiColorMap = useMemo(() => {
    const allIds: string[] = [];
    for (const k of dataset.kombis) allIds.push(k.kombiId);
    for (const ev of dataset.events) {
      for (const kId of ev.kombiPartIds) allIds.push(kId);
    }
    return buildKombiColorMap(allIds);
  }, [dataset.kombis, dataset.events]);

  const centerKombiPartners = useMemo(() => {
    if (effectiveLevel !== 1 || !centerNode.event || centerNode.event.kombiPartIds.length === 0) {
      return [];
    }
    const rseById = new Map(dataset.rseList.map((r) => [r.rseId, r]));
    const kombiById = new Map(dataset.kombis.map((k) => [k.kombiId, k]));
    const out: { rseId: string; rseName: string; laufnr: string; kombiId: string }[] = [];
    const seen = new Set<string>();
    for (const kId of centerNode.event.kombiPartIds) {
      const kMeta = kombiById.get(kId);
      const candidates = new Set<string>();
      for (const ev of dataset.events) {
        if (
          ev.rseId !== centerNode.rse.rseId &&
          ev.versionNr === centerNode.version.sortOrder &&
          ev.kombiPartIds.includes(kId)
        ) {
          candidates.add(ev.rseId);
        }
      }
      if (kMeta) {
        for (const pId of kMeta.involvedRseIds) {
          if (pId !== centerNode.rse.rseId) candidates.add(pId);
        }
      }
      for (const pId of Array.from(candidates).sort((a, b) =>
        a.localeCompare(b, 'de', { numeric: true })
      )) {
        const pairKey = `${kId}::${pId}`;
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);
        const pSeq = tileNumberByNodeKey.get(`${pId}::${centerNode.version.versionKey}`);
        out.push({
          rseId: pId,
          rseName: rseById.get(pId)?.name || pId,
          laufnr: pSeq !== undefined ? String(pSeq) : stripRsePrefix(pId),
          kombiId: kId,
        });
      }
    }
    return out;
  }, [effectiveLevel, centerNode, dataset.rseList, dataset.kombis, dataset.events, tileNumberByNodeKey]);

  // Dynamically measure actual right-hand Detail Drawer width & header bottom so stage sits flush left of drawer & below header
  useEffect(() => {
    const updateBounds = () => {
      const headerEl = document.querySelector<HTMLElement>('header');
      if (headerEl) {
        setHeaderBottom(Math.round(headerEl.getBoundingClientRect().bottom));
      }
      const drawerEl = document.querySelector<HTMLElement>('[data-drawer-root="true"]');
      if (drawerEl) {
        const w = Math.round(drawerEl.getBoundingClientRect().width);
        if (w > 120) {
          setDrawerWidth(w);
          return;
        }
      }
      setDrawerWidth(Math.min(560, Math.round(window.innerWidth * 0.94)));
    };
    updateBounds();
    const ro = new ResizeObserver(updateBounds);
    const drawerEl = document.querySelector<HTMLElement>('[data-drawer-root="true"]');
    const headerEl = document.querySelector<HTMLElement>('header');
    if (drawerEl) ro.observe(drawerEl);
    if (headerEl) ro.observe(headerEl);
    window.addEventListener('resize', updateBounds);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateBounds);
    };
  }, [centerNode.nodeKey]);

  // Measure available stage width/height left of the Detail Drawer
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      setStageSize({ width: el.clientWidth, height: el.clientHeight });
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, [drawerWidth]);

  const hasIncoming = incoming.length > 0;
  const hasOutgoing = outgoing.length > 0;
  const activeColCount = 1 + (hasIncoming ? 1 : 0) + (hasOutgoing ? 1 : 0);

  // Adaptive card width & spacing tailored to available space left of the Detail Drawer
  const layoutMetrics = useMemo(() => {
    const usableW = Math.max(300, stageSize.width - 48);
    const arrowGap = stageSize.width >= 900 ? 64 : stageSize.width >= 680 ? 48 : 34;
    const totalGaps = Math.max(0, activeColCount - 1) * arrowGap;
    const rawColW = Math.floor((usableW - totalGaps) / activeColCount);

    const minCardW = effectiveLevel === 0 ? 150 : effectiveLevel === 1 ? 190 : 210;
    const maxCardW = effectiveLevel === 0 ? 235 : effectiveLevel === 1 ? 275 : 300;
    const cardW = Math.max(minCardW, Math.min(maxCardW, rawColW));

    const maxSideCount = Math.max(incoming.length, outgoing.length, 1);
    const compactVertical = maxSideCount >= 4 || stageSize.height < 560;

    return { cardW, arrowGap, compactVertical };
  }, [stageSize.width, stageSize.height, activeColCount, effectiveLevel, incoming.length, outgoing.length]);

  const measureBoxes = useCallback(() => {
    const container = canvasRef.current;
    if (!container) return;
    const cRect = container.getBoundingClientRect();
    const next = new Map<string, MeasuredRect>();
    container.querySelectorAll<HTMLElement>('[data-focus-card-id]').forEach((el) => {
      const id = el.dataset.focusCardId;
      if (!id) return;
      const r = el.getBoundingClientRect();
      const left = r.left - cRect.left;
      const top = r.top - cRect.top;
      next.set(id, {
        left,
        top,
        width: r.width,
        height: r.height,
        right: left + r.width,
        bottom: top + r.height,
        cx: left + r.width / 2,
        cy: top + r.height / 2,
      });
    });
    setRects(next);
    setCanvasSize({
      width: Math.max(container.scrollWidth, container.clientWidth),
      height: Math.max(container.scrollHeight, container.clientHeight),
    });
  }, []);

  useLayoutEffect(() => {
    const raf = requestAnimationFrame(measureBoxes);
    return () => cancelAnimationFrame(raf);
  }, [measureBoxes, centerNode, incoming, outgoing, effectiveLevel, layoutMetrics, showPhotos, showMinimalColors, colorMode, labelMode]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const obs = new ResizeObserver(() => requestAnimationFrame(measureBoxes));
    obs.observe(el);
    return () => obs.disconnect();
  }, [measureBoxes]);

  // Compute cubic Bezier connector paths from Incoming -> Center and Center -> Outgoing
  const connectorEdges = useMemo(() => {
    const centerBox = rects.get('center');
    if (!centerBox) return [];

    const paths: {
      key: string;
      arrow: ConnectionArrow;
      d: string;
      labelX: number;
      labelY: number;
    }[] = [];

    incoming.forEach((item, idx) => {
      const box = rects.get(`in::${item.node.nodeKey}`);
      if (!box) return;
      const count = item.arrows.length;
      item.arrows.forEach((arrow, aIdx) => {
        const yOff = count > 1 ? (aIdx - (count - 1) / 2) * 10 : 0;
        const x1 = box.right;
        const y1 = box.cy + yOff;
        const x2 = centerBox.left;
        const y2 = centerBox.cy + Math.max(-24, Math.min(24, (idx - (incoming.length - 1) / 2) * 10)) + yOff;
        const dx = Math.max(26, (x2 - x1) * 0.48);
        const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2 - 2} ${y2}`;
        paths.push({
          key: `in-${item.node.nodeKey}-${arrow.id}-${aIdx}`,
          arrow,
          d,
          labelX: (x1 + x2) / 2,
          labelY: (y1 + y2) / 2,
        });
      });
    });

    outgoing.forEach((item, idx) => {
      const box = rects.get(`out::${item.node.nodeKey}`);
      if (!box) return;
      const count = item.arrows.length;
      item.arrows.forEach((arrow, aIdx) => {
        const yOff = count > 1 ? (aIdx - (count - 1) / 2) * 10 : 0;
        const x1 = centerBox.right;
        const y1 = centerBox.cy + Math.max(-24, Math.min(24, (idx - (outgoing.length - 1) / 2) * 10)) + yOff;
        const x2 = box.left;
        const y2 = box.cy + yOff;
        const dx = Math.max(26, (x2 - x1) * 0.48);
        const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2 - 2} ${y2}`;
        paths.push({
          key: `out-${item.node.nodeKey}-${arrow.id}-${aIdx}`,
          arrow,
          d,
          labelX: (x1 + x2) / 2,
          labelY: (y1 + y2) / 2,
        });
      });
    });

    return paths;
  }, [rects, incoming, outgoing]);

  const renderTileCard = (
    node: FocusNodeDescriptor,
    focusCardId: string,
    role: 'center' | 'incoming' | 'outgoing',
    relationArrows: ConnectionArrow[] = []
  ) => {
    const { rse, event, version, colLabelTop, isFirstCol } = node;
    const allRseEvents = eventsByRseId.get(rse.rseId) ?? [];
    const statusCode = event?.statusCode ?? '';
    const linkedSteps = event ? getStepsForEvent(event, dataset) : [];
    const primaryStep = linkedSteps[0];
    const isRemoved =
      statusCode === 'REM' || (primaryStep?.stand || '').toLowerCase().includes('entfall');
    const isFinal = event ? isEventFinalState(event, allRseEvents, primaryStep) : !isRemoved;
    const borderVisual = getCardBorderStyle(isFinal, isRemoved);
    const matrixSwatch = getSwatchForStatus(statusCode, colorMode, palette, rse.currentLifecycle);
    const laneName = getLaneDisplayName(rse.spur);
    const tileSeqNum = tileNumberByNodeKey.get(`${rse.rseId}::${version.versionKey}`);
    const seqLabel = tileSeqNum !== undefined ? `#${tileSeqNum}` : stripRsePrefix(rse.rseId);

    const linkedCauses = event ? getCausesForEvent(event, dataset) : [];
    const linkedLearnings = event ? getLearningsForEvent(event, dataset) : [];
    const micros = microByVerKey.get(`${rse.rseId}::${version.versionKey}`) ?? [];
    const kombisAtNode = event?.kombiPartIds ?? [];
    const rseTab = event
      ? getRseTabCountsForEvent(event, dataset)
      : { totalRse: 1, addedCount: 0, removedCount: 0 };
    const isemCounts = event
      ? countEventIsemCategories(event)
      : { CV: 0, EC: 0, UD: 0, NEW: 0, REM: 0 };
    const refCounts = event
      ? countReferencesByVariation(event.references)
      : { CV: 0, AV: 0, PV: 0, REM: 0, total: 0 };
    const eventPhotos = event ? getEventMediaList(event.eventId, event.mediaRef, mediaMap) : [];

    const explicitShortTitle = event?.shortTitle?.trim() || '';
    const compactCardTitle =
      explicitShortTitle ||
      makeCompactHeadline(
        primaryStep?.title || event?.stateDescription || rse.name,
        rse.name
      );
    const descText =
      event?.stateDescription && event.stateDescription.trim() !== compactCardTitle.trim()
        ? event.stateDescription
        : rse.functionSummary && rse.functionSummary.trim() !== compactCardTitle.trim()
          ? rse.functionSummary
          : '';

    const renderKennungOrLaufnr = () =>
      labelMode === 'laufnummer' ? (
        <span className="font-mono font-extrabold leading-none tabular-nums">
          {tileSeqNum ?? '—'}
        </span>
      ) : (
        <SgeIndexSpan code={colLabelTop} sup={stripRsePrefix(rse.rseId)} />
      );

    const isCenter = role === 'center';

    // Relation badges shown cleanly above/below connected tiles so arrow meaning is immediately legible
    const relationBadges = relationArrows.length > 0 && (
      <div className="mb-1 flex flex-wrap items-center gap-1">
        {relationArrows.map((arr) => {
          const st = EDGE_STYLES[arr.category];
          return (
            <button
              key={arr.id}
              type="button"
              data-interactive-node="true"
              onClick={(e) => {
                e.stopPropagation();
                onSelectArrow(arr.id);
              }}
              title={arr.rationale || `${st.shortLabel} (${arr.id})`}
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-[1px] text-[9px] font-semibold transition-opacity hover:opacity-85 ${st.badgeClass}`}
            >
              {role === 'incoming' ? (
                <ArrowRight className="h-2.5 w-2.5 shrink-0" />
              ) : (
                <ArrowLeft className="h-2.5 w-2.5 shrink-0 rotate-180" />
              )}
              <span className="truncate max-w-[165px]">{st.shortLabel}</span>
            </button>
          );
        })}
      </div>
    );

    if (effectiveLevel === 0) {
      return (
        <div
          key={focusCardId}
          data-interactive-node="true"
          style={{ width: layoutMetrics.cardW }}
          className="relative z-10 flex flex-col"
        >
          {relationBadges}
          <button
            type="button"
            data-focus-card-id={focusCardId}
            data-interactive-node="true"
            data-sge-tile="true"
            onClick={() => onSelectNode(node)}
            style={
              showMinimalColors && statusCode
                ? {
                    backgroundColor: matrixSwatch.bg,
                    borderColor: matrixSwatch.border,
                    color: matrixSwatch.text,
                    borderWidth: isCenter ? '2px' : '1.5px',
                    borderStyle: isRemoved || matrixSwatch.dashed ? 'dashed' : 'solid',
                  }
                : {
                    borderColor: borderVisual.borderColor,
                    borderWidth: isCenter ? '2px' : '1.5px',
                    borderStyle: borderVisual.borderStyle,
                  }
            }
            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left shadow-sm transition-all cursor-pointer ${
              !showMinimalColors || !statusCode
                ? `${borderVisual.bgClass} text-slate-900 dark:text-white`
                : ''
            } ${
              isCenter
                ? 'ring-2 ring-blue-600 ring-offset-2 shadow-md dark:ring-blue-400 dark:ring-offset-slate-900'
                : 'hover:shadow-md hover:brightness-[0.98]'
            }`}
          >
            <span className="inline-flex shrink-0 items-center justify-center rounded border border-black/15 bg-white/85 px-1.5 py-0.5 font-mono text-[10.5px] font-extrabold leading-none text-slate-900">
              {renderKennungOrLaufnr()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[10.5px] font-bold leading-tight">
                {compactCardTitle}
              </div>
              <div className="truncate font-mono text-[9px] opacity-80">
                {rse.rseId} · {formatSgeCodeUnicode(colLabelTop)}
              </div>
            </div>
          </button>
        </div>
      );
    }

    const hasAnyTopTag =
      rseTab.totalRse > 0 ||
      micros.length > 0 ||
      linkedCauses.length > 0 ||
      linkedLearnings.length > 0 ||
      kombisAtNode.length > 0;

    return (
      <div
        key={focusCardId}
        data-interactive-node="true"
        data-sge-tile="true"
        style={{ width: layoutMetrics.cardW }}
        className="relative z-10 flex flex-col"
      >
        {relationBadges}

        {/* Top 5-slot count tags */}
        {hasAnyTopTag && (
          <div className="relative z-20 -mb-[1px] grid grid-cols-5 items-end gap-1 px-1.5 whitespace-nowrap">
            <div className="flex justify-start">
              {rseTab.totalRse > 0 && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-slate-300 bg-slate-50 px-1.5 py-[2px] font-mono text-[8.5px] font-bold leading-none text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <Box className="h-2.5 w-2.5 shrink-0 text-slate-500" />
                  <span>{rseTab.totalRse}</span>
                </span>
              )}
            </div>
            <div className="flex justify-center">
              {micros.length > 0 && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-blue-300 bg-blue-50 px-1.5 py-[2px] font-mono text-[8.5px] font-bold leading-none text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                  <RefreshCw className="h-2.5 w-2.5 shrink-0" />
                  <span>{micros.length}</span>
                </span>
              )}
            </div>
            <div className="flex justify-center">
              {linkedCauses.length > 0 && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-slate-300 bg-white px-1.5 py-[2px] font-mono text-[8.5px] font-extrabold leading-none text-slate-950 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
                  <FlaskConical className="h-2.5 w-2.5 shrink-0" />
                  <span>{linkedCauses.length}</span>
                </span>
              )}
            </div>
            <div className="flex justify-center">
              {linkedLearnings.length > 0 && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-indigo-300 bg-indigo-50 px-1.5 py-[2px] font-mono text-[8.5px] font-bold leading-none text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200">
                  <Lightbulb className="h-2.5 w-2.5 shrink-0" />
                  <span>{linkedLearnings.length}</span>
                </span>
              )}
            </div>
            <div className="flex justify-end gap-0.5">
              {kombisAtNode.map((kId) => (
                <span
                  key={kId}
                  style={{
                    backgroundColor: palette.KOMBI.bg,
                    borderColor: palette.KOMBI.border,
                    color: palette.KOMBI.text,
                  }}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 px-1 py-[2px] font-mono text-[8.5px] font-extrabold leading-none"
                >
                  <Link2 className="h-2.5 w-2.5 shrink-0" />
                  <span>{kId.replace('KOMBI-', 'K')}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Card Body (Level 1 Kompakt OR Level 2 Standard) */}
        <button
          type="button"
          data-focus-card-id={focusCardId}
          data-interactive-node="true"
          onClick={() => onSelectNode(node)}
          style={{
            borderColor: borderVisual.borderColor,
            borderWidth: `${borderVisual.borderWidth}px`,
            borderStyle: borderVisual.borderStyle,
          }}
          className={`relative z-10 w-full overflow-hidden rounded-xl p-0 text-left shadow-sm transition-all cursor-pointer ${
            borderVisual.bgClass
          } ${
            isCenter
              ? 'ring-2 ring-blue-600 ring-offset-2 shadow-lg dark:ring-blue-400 dark:ring-offset-slate-900'
              : 'hover:shadow-md hover:ring-2 hover:ring-slate-400/70'
          }`}
        >
          {effectiveLevel === 1 ? (
            <div className="flex items-stretch">
              <div className="flex shrink-0 min-w-[50px] items-center justify-center self-stretch border-r border-slate-300/90 bg-slate-50/90 px-2 py-2 text-[12.5px] font-extrabold leading-none text-slate-900 dark:border-slate-600 dark:bg-slate-800/90 dark:text-white">
                {renderKennungOrLaufnr()}
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-center px-2.5 py-1.5">
                <h4 className="line-clamp-2 text-[11px] font-bold leading-tight text-slate-900 dark:text-white">
                  {compactCardTitle}
                </h4>
                <div className="mt-0.5 truncate text-[9.5px] text-slate-500 dark:text-slate-400">
                  {laneName}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="inline-flex shrink-0 min-w-[52px] items-center justify-center rounded-br-lg border-b border-r border-slate-300/90 bg-slate-50/90 px-2 py-1 text-[12.5px] font-extrabold leading-none text-slate-900 dark:border-slate-600 dark:bg-slate-800/90 dark:text-white">
                    {renderKennungOrLaufnr()}
                  </span>
                  <span className="truncate py-1 font-sans text-[9.5px] font-medium text-slate-500 dark:text-slate-400">
                    {laneName}
                  </span>
                </div>
                <span className="pr-2 pt-1 font-mono text-[9px] font-semibold text-slate-500 shrink-0">
                  {seqLabel}
                </span>
              </div>
              <div className="mt-1 w-full px-2.5 pb-2">
                <h4 className="line-clamp-2 text-[11.5px] font-bold leading-snug text-slate-900 dark:text-white">
                  {compactCardTitle}
                </h4>
                {descText && (
                  <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-slate-600 dark:text-slate-300">
                    {descText}
                  </p>
                )}
              </div>
            </>
          )}

          {showPhotos && eventPhotos.length > 0 && (
            <div className="px-2 pb-2">
              <img
                src={eventPhotos[0].dataUrl}
                alt={compactCardTitle}
                className="max-h-20 w-full rounded border border-slate-200/80 bg-white/80 object-contain p-0.5 dark:border-slate-700"
              />
            </div>
          )}
        </button>

        {/* Bottom ISEM / SGE register tags */}
        {event &&
          (isFirstCol ? (
            <div className="relative z-20 -mt-[1px] flex items-start justify-center px-1 whitespace-nowrap">
              <span
                style={{
                  backgroundColor: palette.BASE.bg,
                  borderColor: palette.BASE.border,
                  color: palette.BASE.text,
                }}
                className="rounded-b-md border border-t-0 px-2.5 py-[3px] font-mono text-[8.5px] font-bold leading-none"
              >
                {colorMode === 'variation' ? 'G₁ Referenz' : 'BASE'}
              </span>
            </div>
          ) : colorMode === 'planning' ? (
            <div className="relative z-20 -mt-[1px] grid grid-cols-5 items-start gap-1 px-1 whitespace-nowrap">
              {(
                [
                  { key: 'CV' as const, count: isemCounts.CV },
                  { key: 'EC' as const, count: isemCounts.EC },
                  { key: 'UD' as const, count: isemCounts.UD },
                  { key: 'NEW' as const, count: isemCounts.NEW },
                  { key: 'REM' as const, count: isemCounts.REM },
                ]
              ).map(({ key, count }) => {
                const sw = palette[key];
                return (
                  <div key={key} className="flex justify-center">
                    {count > 0 && (
                      <span
                        style={{
                          backgroundColor: sw.bg,
                          borderColor: sw.border,
                          color: sw.text,
                          borderStyle: sw.dashed ? 'dashed' : 'solid',
                        }}
                        className="rounded-b-md border border-t-0 px-1.5 py-[3px] font-mono text-[8.5px] font-bold leading-none"
                      >
                        {key} {count}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="relative z-20 -mt-[1px] grid grid-cols-3 items-start gap-1 px-2 whitespace-nowrap">
              {(
                [
                  { kind: 'CV' as const, count: refCounts.CV },
                  { kind: 'AV' as const, count: refCounts.AV },
                  { kind: 'PV' as const, count: refCounts.PV },
                ]
              ).map(({ kind, count }) => {
                const vc = VARIATION_MARKER_COLORS[kind];
                return (
                  <div key={kind} className="flex justify-center">
                    {count > 0 && (
                      <span
                        style={{
                          backgroundColor: vc.bg,
                          borderColor: vc.border,
                          color: vc.text,
                        }}
                        className="rounded-b-md border border-t-0 px-2.5 py-[3px] font-mono text-[9px] font-bold leading-none"
                      >
                        {formatVariationCode(kind, lang)} {count}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
      </div>
    );
  };

  return (
    <div
      ref={stageRef}
      style={{ right: `${drawerWidth}px`, top: `${headerBottom}px` }}
      className="pointer-events-none fixed bottom-0 left-0 z-30 flex flex-col p-3 sm:p-4"
    >
      {/* Subtle floating header bar inside the left focus zone */}
      <div className="pointer-events-auto mx-auto mb-2 flex w-full max-w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300/90 bg-white/95 px-3 py-1.5 shadow-lg backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
          <span className="rounded bg-blue-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
            Fokus-Netzwerk
          </span>
          <span className="truncate font-bold text-slate-900 dark:text-white">
            {centerNode.rse.rseId} · {centerNode.rse.name}
          </span>
          <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
            ({incoming.length} eingehend · {outgoing.length} ausgehend · Ansicht {effectiveLevel})
          </span>
        </div>

        <button
          type="button"
          data-interactive-node="true"
          data-export-hide="true"
          onClick={onClose}
          title="Fokus-Anordnung & Detailfenster schließen"
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <X className="h-3.5 w-3.5" />
          <span>Schließen</span>
        </button>
      </div>

      {/* Scrollable centered stage for arranged direct connections */}
      <div className="pointer-events-none flex min-h-0 flex-1 items-center justify-center overflow-auto">
        <div
          ref={canvasRef}
          className="pointer-events-auto relative m-auto rounded-2xl border border-slate-300/80 bg-white/88 p-4 shadow-2xl backdrop-blur-[3px] dark:border-slate-700/80 dark:bg-slate-900/88"
        >
          {/* SVG Direct Connector Arrows */}
          {connectorEdges.length > 0 && (
            <svg
              width={canvasSize.width}
              height={canvasSize.height}
              className="pointer-events-none absolute left-0 top-0 z-[5] overflow-visible"
            >
              <defs>
                {ALL_EDGE_CATEGORIES.map((cat) => {
                  const st = EDGE_STYLES[cat];
                  const fill = darkMode ? st.strokeDark : st.strokeLight;
                  return (
                    <marker
                      key={`focus-arrow-${cat}`}
                      id={`focus-arrow-${cat}`}
                      viewBox="0 0 10 10"
                      refX="8.5"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill={fill} />
                    </marker>
                  );
                })}
              </defs>
              {connectorEdges.map((edge) => {
                const st = EDGE_STYLES[edge.arrow.category];
                const stroke = darkMode ? st.strokeDark : st.strokeLight;
                return (
                  <g
                    key={edge.key}
                    className="pointer-events-auto cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectArrow(edge.arrow.id);
                    }}
                  >
                    <path d={edge.d} fill="none" stroke="transparent" strokeWidth={12} />
                    <path
                      d={edge.d}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={Math.max(1.8, st.strokeWidth)}
                      strokeDasharray={st.dashArray}
                      strokeLinecap="round"
                      markerEnd={`url(#focus-arrow-${edge.arrow.category})`}
                      opacity={0.92}
                    />
                  </g>
                );
              })}
            </svg>
          )}

          {/* Organized Columns: Incoming -> Selected Center -> Outgoing */}
          <div
            style={{ gap: `${layoutMetrics.arrowGap}px` }}
            className="relative z-10 flex items-center justify-center"
          >
            {/* Column 1: Incoming Direct Connections */}
            {hasIncoming && (
              <div className="flex flex-col items-center">
                <div className="mb-2 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Eingehend ({incoming.length})
                </div>
                <div
                  className={`flex flex-col ${
                    layoutMetrics.compactVertical ? 'gap-2.5' : 'gap-3.5'
                  }`}
                >
                  {incoming.map((item) =>
                    renderTileCard(item.node, `in::${item.node.nodeKey}`, 'incoming', item.arrows)
                  )}
                </div>
              </div>
            )}

            {/* Column 2: Clicked Center Tile */}
            <div className="flex flex-col items-center">
              <div className="mb-2 rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-800 dark:bg-blue-950/70 dark:text-blue-200">
                Ausgewählt
              </div>
              {renderTileCard(centerNode, 'center', 'center')}
              {effectiveLevel === 1 && centerKombiPartners.length > 0 && (
                <div
                  data-interactive-node="true"
                  style={{ width: layoutMetrics.cardW }}
                  className="mt-2 rounded-lg border border-slate-300 bg-white/95 p-2 shadow-md dark:border-slate-600 dark:bg-slate-900/95"
                >
                  <div className="mb-1 flex items-center gap-1 border-b border-slate-200/80 pb-1 text-[10px] font-bold text-slate-800 dark:border-slate-700/80 dark:text-slate-100">
                    <Link2 className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                    <span>Kombiniert mit:</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {centerKombiPartners.map((partner) => {
                      const pCol = getKombiColor(partner.kombiId, kombiColorMap);
                      const partnerRse = dataset.rseList.find((r) => r.rseId === partner.rseId);
                      return (
                        <button
                          key={`focus-kmenu-${partner.kombiId}-${partner.rseId}`}
                          type="button"
                          onClick={() => {
                            if (!partnerRse) return;
                            const partnerEv =
                              dataset.events.find(
                                (e) =>
                                  e.rseId === partner.rseId &&
                                  e.versionNr === centerNode.version.sortOrder
                              ) ?? null;
                            onSelectNode({
                              nodeKey: `${partner.rseId}::${centerNode.colId}`,
                              rse: partnerRse,
                              colId: centerNode.colId,
                              colLabelTop: centerNode.colLabelTop,
                              version: centerNode.version,
                              versionIndex: centerNode.versionIndex,
                              event: partnerEv,
                              isFirstCol: centerNode.isFirstCol,
                            });
                          }}
                          className="flex w-full items-center gap-1.5 rounded-md border border-slate-200/80 bg-slate-50/75 px-1.5 py-1 text-left transition-colors hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-800/70 dark:hover:bg-slate-800"
                        >
                          <span
                            style={{
                              backgroundColor: pCol.bg,
                              borderColor: pCol.stroke,
                              color: pCol.text,
                            }}
                            className="shrink-0 rounded border px-1 py-0.5 font-mono text-[8.5px] font-extrabold leading-none"
                          >
                            {partner.kombiId.replace('KOMBI-', 'K')}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] font-extrabold text-slate-900 dark:text-white">
                            {labelMode === 'laufnummer' ? (
                              partner.laufnr
                            ) : (
                              <SgeIndexSpan
                                code={centerNode.colLabelTop}
                                sup={stripRsePrefix(partner.rseId)}
                              />
                            )}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-slate-700 dark:text-slate-300">
                            {partner.rseName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {!hasIncoming && !hasOutgoing && (
                <p className="mt-3 max-w-[260px] text-center text-[11px] text-slate-500 dark:text-slate-400">
                  Keine direkten Entwicklungs- oder Wirkpfeile für diese Kachel vorhanden.
                </p>
              )}
            </div>

            {/* Column 3: Outgoing Direct Connections */}
            {hasOutgoing && (
              <div className="flex flex-col items-center">
                <div className="mb-2 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Ausgehend ({outgoing.length})
                </div>
                <div
                  className={`flex flex-col ${
                    layoutMetrics.compactVertical ? 'gap-2.5' : 'gap-3.5'
                  }`}
                >
                  {outgoing.map((item) =>
                    renderTileCard(item.node, `out::${item.node.nodeKey}`, 'outgoing', item.arrows)
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
