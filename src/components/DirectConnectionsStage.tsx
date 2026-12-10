import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  FlaskConical,
  Lightbulb,
  Link2,
  RefreshCw,
  Scan,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ColorMode,
  ConnectionArrow,
  CustomPalette,
  DetailLevel,
  DrawerFocusSection,
  FocusDetailMode,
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
  EDGE_STYLES,
  VARIATION_MARKER_COLORS,
  buildKombiColorMap,
  computeArrowGeometry,
  formatVariationCode,
  getCardBorderStyle,
  getKombiColor,
  getLaneDisplayName,
  makeCompactHeadline,
  stripRsePrefix,
} from '../utils/sgeVisualConfig';
import { SgeIndexSpan } from './SgeStage3DetailPanel';
import { getEventMediaList } from '../utils/storage';
import { getEdgeShortLabel, tr } from '../utils/i18n';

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
  detailLevel?: DetailLevel;
  focusDetailMode?: FocusDetailMode;
  colorMode: ColorMode;
  labelMode: LabelDisplayMode;
  lang: NomenclatureLang;
  palette: CustomPalette;
  darkMode: boolean;
  showPhotos: boolean;
  mediaMap: Record<string, MediaAttachment>;
  tileNumberByNodeKey: Map<string, number>;
  eventsByRseId: Map<string, RsePhaseEvent[]>;
  microByVerKey: Map<string, SgeDataset['microIterations']>;
  onSelectNode: (node: FocusNodeDescriptor, focusSection?: DrawerFocusSection) => void;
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
 * Fixed hierarchy regardless of the global view level (0–3):
 * - Clicked center tile: ALWAYS Level 3 (Deep Dive / expanded)
 * - Surrounding arrow-connected tiles (incoming & outgoing): ALWAYS Level 2 (Standard)
 * - Combined parts (KOMBI): ALWAYS listed cleanly below the clicked center tile as "Kombiniert mit:"
 * - Top tags: consistent KOMBI colors, zero overlap even with 2+ KOMBI tags + Learning tag,
 *   and clickable direct section jumps to the right-hand Detail Drawer.
 */
export const DirectConnectionsStage: React.FC<DirectConnectionsStageProps> = ({
  centerNode,
  incoming,
  outgoing,
  dataset,
  detailLevel = 3,
  focusDetailMode = 'fixed',
  colorMode,
  labelMode,
  lang,
  palette,
  darkMode,
  showPhotos,
  mediaMap,
  tileNumberByNodeKey,
  eventsByRseId,
  microByVerKey,
  onSelectNode,
  onSelectArrow,
  onClose,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 820, height: 640 });
  const [scrollAreaSize, setScrollAreaSize] = useState({ width: 780, height: 560 });
  const [drawerWidth, setDrawerWidth] = useState(560);
  const [headerBottom, setHeaderBottom] = useState(86);
  const [rects, setRects] = useState<Map<string, MeasuredRect>>(new Map());
  const [canvasSize, setCanvasSize] = useState({ width: 760, height: 420 });
  const [stageZoom, setStageZoom] = useState<number>(1);
  const [isStageFit, setIsStageFit] = useState<boolean>(true);
  const stageZoomRef = useRef<number>(1);
  stageZoomRef.current = stageZoom;

  const kombiColorMap = useMemo(() => {
    const allIds: string[] = [];
    for (const k of dataset.kombis) allIds.push(k.kombiId);
    for (const ev of dataset.events) {
      for (const kId of ev.kombiPartIds) allIds.push(kId);
    }
    return buildKombiColorMap(allIds);
  }, [dataset.kombis, dataset.events]);

  const centerKombiPartners = useMemo(() => {
    if (!centerNode.event || centerNode.event.kombiPartIds.length === 0) {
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
  }, [centerNode, dataset.rseList, dataset.kombis, dataset.events, tileNumberByNodeKey]);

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

  // Measure available scroll viewport inside the focus stage for accurate auto-fit scaling
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      setScrollAreaSize({ width: el.clientWidth, height: el.clientHeight });
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, [drawerWidth, headerBottom]);

  // Reset to auto-fit whenever a new tile is clicked
  useEffect(() => {
    setIsStageFit(true);
  }, [centerNode.nodeKey]);

  // Compute auto-fit scale so the entire focus network fits cleanly left of the Detail Drawer
  const stageFitZoom = useMemo(() => {
    const availW = Math.max(240, scrollAreaSize.width - 16);
    const availH = Math.max(200, scrollAreaSize.height - 16);
    const w = Math.max(1, canvasSize.width);
    const h = Math.max(1, canvasSize.height);
    const raw = Math.min(1, availW / w, availH / h);
    return Math.max(0.35, Math.min(1, Number(raw.toFixed(3))));
  }, [scrollAreaSize.width, scrollAreaSize.height, canvasSize.width, canvasSize.height]);

  useEffect(() => {
    if (isStageFit) {
      setStageZoom(stageFitZoom);
    }
  }, [isStageFit, stageFitZoom]);

  // Native Ctrl/Meta + Wheel zoom handler inside the focus stage
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setIsStageFit(false);
      setStageZoom((prev) => Math.min(1.8, Math.max(0.35, Number((prev + delta).toFixed(2)))));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const hasIncoming = incoming.length > 0;
  const hasOutgoing = outgoing.length > 0;
  const activeColCount = 1 + (hasIncoming ? 1 : 0) + (hasOutgoing ? 1 : 0);

  // Adaptive card widths: wider Stage 3 Center card + crisp Stage 2 surrounding cards
  const layoutMetrics = useMemo(() => {
    const usableW = Math.max(320, stageSize.width - 48);
    const arrowGap = stageSize.width >= 960 ? 64 : stageSize.width >= 720 ? 48 : 34;
    const totalGaps = Math.max(0, activeColCount - 1) * arrowGap;
    const rawColW = Math.floor((usableW - totalGaps) / activeColCount);

    const sideCardW = Math.max(205, Math.min(285, rawColW));
    const centerCardW = Math.max(240, Math.min(340, activeColCount === 1 ? 360 : rawColW + 24));
    const maxSideCount = Math.max(incoming.length, outgoing.length, 1);
    const compactVertical = maxSideCount >= 4 || stageSize.height < 560;

    return { sideCardW, centerCardW, arrowGap, compactVertical };
  }, [stageSize.width, stageSize.height, activeColCount, incoming.length, outgoing.length]);

  const measureBoxes = useCallback(() => {
    const container = canvasRef.current;
    if (!container) return;
    const z = stageZoomRef.current || 1;
    const cRect = container.getBoundingClientRect();
    const next = new Map<string, MeasuredRect>();
    container.querySelectorAll<HTMLElement>('[data-focus-card-id]').forEach((el) => {
      const id = el.dataset.focusCardId;
      if (!id) return;
      const r = el.getBoundingClientRect();
      const left = (r.left - cRect.left) / z;
      const top = (r.top - cRect.top) / z;
      const width = r.width / z;
      const height = r.height / z;
      next.set(id, {
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height,
        cx: left + width / 2,
        cy: top + height / 2,
      });
    });
    setRects(next);
    setCanvasSize({
      width: Math.max(container.offsetWidth, 320),
      height: Math.max(container.offsetHeight, 180),
    });
  }, []);

  useLayoutEffect(() => {
    const raf = requestAnimationFrame(measureBoxes);
    return () => cancelAnimationFrame(raf);
  }, [
    measureBoxes,
    centerNode,
    incoming,
    outgoing,
    layoutMetrics,
    colorMode,
    labelMode,
    detailLevel,
    focusDetailMode,
  ]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const obs = new ResizeObserver(() => requestAnimationFrame(measureBoxes));
    obs.observe(el);
    return () => obs.disconnect();
  }, [measureBoxes]);

  // Compute smoothly angled Bezier connector paths with mathematically 90° perpendicular arrowheads
  const connectorEdges = useMemo(() => {
    const centerBox = rects.get('center');
    if (!centerBox) return [];

    const paths: {
      key: string;
      arrow: ConnectionArrow;
      d: string;
      hitD: string;
      headPoints: string;
      isMutedCarriedOver: boolean;
    }[] = [];

    incoming.forEach((item, idx) => {
      const box = rects.get(`in::${item.node.nodeKey}`);
      if (!box) return;
      const count = item.arrows.length;
      const isAdjacentSameRow =
        item.node.rse.rseId === centerNode.rse.rseId &&
        Math.abs(centerNode.versionIndex - item.node.versionIndex) === 1;
      item.arrows.forEach((arrow, aIdx) => {
        const yOff = count > 1 ? (aIdx - (count - 1) / 2) * 10 : 0;
        const dstOff =
          Math.max(-28, Math.min(28, (idx - (incoming.length - 1) / 2) * 12)) + yOff;
        const isMutedCarriedOver = arrow.category === 'carriedOver' && isAdjacentSameRow;
        const st = EDGE_STYLES[arrow.category];
        const effW = Math.max(1.8, isMutedCarriedOver ? EDGE_STYLES.revised.strokeWidth : st.strokeWidth);
        const headLength = 6.5 + effW * 1.05;
        const geom = computeArrowGeometry(box, centerBox, {
          sameNode: false,
          sameColumn: false,
          yOffsetSrc: yOff,
          yOffsetDst: dstOff,
          lateralOffset: count > 1 ? (aIdx - (count - 1) / 2) * 8 : 0,
          headLength,
          headHalfWidth: headLength * 0.44,
        });
        paths.push({
          key: `in-${item.node.nodeKey}-${arrow.id}-${aIdx}`,
          arrow,
          d: geom.path,
          hitD: geom.hitPath,
          headPoints: geom.headPoints,
          isMutedCarriedOver,
        });
      });
    });

    outgoing.forEach((item, idx) => {
      const box = rects.get(`out::${item.node.nodeKey}`);
      if (!box) return;
      const count = item.arrows.length;
      const isAdjacentSameRow =
        item.node.rse.rseId === centerNode.rse.rseId &&
        Math.abs(item.node.versionIndex - centerNode.versionIndex) === 1;
      item.arrows.forEach((arrow, aIdx) => {
        const yOff = count > 1 ? (aIdx - (count - 1) / 2) * 10 : 0;
        const srcOff =
          Math.max(-28, Math.min(28, (idx - (outgoing.length - 1) / 2) * 12)) + yOff;
        const isMutedCarriedOver = arrow.category === 'carriedOver' && isAdjacentSameRow;
        const st = EDGE_STYLES[arrow.category];
        const effW = Math.max(1.8, isMutedCarriedOver ? EDGE_STYLES.revised.strokeWidth : st.strokeWidth);
        const headLength = 6.5 + effW * 1.05;
        const geom = computeArrowGeometry(centerBox, box, {
          sameNode: false,
          sameColumn: false,
          yOffsetSrc: srcOff,
          yOffsetDst: yOff,
          lateralOffset: count > 1 ? (aIdx - (count - 1) / 2) * 8 : 0,
          headLength,
          headHalfWidth: headLength * 0.44,
        });
        paths.push({
          key: `out-${item.node.nodeKey}-${arrow.id}-${aIdx}`,
          arrow,
          d: geom.path,
          hitD: geom.hitPath,
          headPoints: geom.headPoints,
          isMutedCarriedOver,
        });
      });
    });

    return paths;
  }, [rects, incoming, outgoing, centerNode]);

  // Effective card detail levels based on Einstellungen ("Immer Detail" vs. "Wie Ansicht"):
  // - 'fixed': main tile always Level 3, connected neighbor tiles always Level 2
  // - 'adaptive': Level 3 -> (3 / 2), Level 2 -> (2 / 2), Level 1 & Level 0 -> (1 / 1)
  const centerEffectiveLevel: 1 | 2 | 3 =
    focusDetailMode === 'fixed'
      ? 3
      : detailLevel === 3
        ? 3
        : detailLevel === 2
          ? 2
          : 1;
  const neighborEffectiveLevel: 1 | 2 =
    focusDetailMode === 'fixed'
      ? 2
      : detailLevel >= 2
        ? 2
        : 1;

  const renderTileCard = (
    node: FocusNodeDescriptor,
    focusCardId: string,
    role: 'center' | 'incoming' | 'outgoing',
    relationArrows: ConnectionArrow[] = []
  ) => {
    const { rse, event, version, colLabelTop, isFirstCol } = node;
    const isCenter = role === 'center';
    const cardLevel: 1 | 2 | 3 = isCenter ? centerEffectiveLevel : neighborEffectiveLevel;
    const isCompactCard = cardLevel === 1;
    const isDeepDiveCard = cardLevel === 3;
    const cardWidth = isCenter ? layoutMetrics.centerCardW : layoutMetrics.sideCardW;

    const allRseEvents = eventsByRseId.get(rse.rseId) ?? [];
    const statusCode = event?.statusCode ?? '';
    const linkedSteps = event ? getStepsForEvent(event, dataset) : [];
    const primaryStep = linkedSteps[0];
    const isRemoved =
      statusCode === 'REM' || (primaryStep?.stand || '').toLowerCase().includes('entfall');
    const isFinal = event ? isEventFinalState(event, allRseEvents, primaryStep) : !isRemoved;
    const borderVisual = getCardBorderStyle(isFinal, isRemoved);
    const laneName = getLaneDisplayName(rse.spur, undefined, lang);
    const tileSeqNum = tileNumberByNodeKey.get(`${rse.rseId}::${version.versionKey}`);
    const seqLabel = tileSeqNum !== undefined ? `#${tileSeqNum}` : stripRsePrefix(rse.rseId);

    const linkedCauses = event ? getCausesForEvent(event, dataset) : [];
    const linkedLearnings = event ? getLearningsForEvent(event, dataset) : [];
    const eventPhotos = event ? getEventMediaList(event.eventId, event.mediaRef, mediaMap) : [];
    const micros = microByVerKey.get(`${rse.rseId}::${version.versionKey}`) ?? [];
    const uniqueMicroBoxLabels = Array.from(
      new Set(micros.map((m) => (m.detailBox || m.subVersionId || m.id).trim()).filter(Boolean))
    );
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

    const explicitShortTitle = event?.shortTitle?.trim() || '';
    const fullCardTitle =
      explicitShortTitle || primaryStep?.title || event?.stateDescription || rse.name;
    const compactCardTitle =
      explicitShortTitle ||
      makeCompactHeadline(primaryStep?.title || event?.stateDescription || rse.name, rse.name);
    const shownHeadline = isDeepDiveCard ? fullCardTitle : compactCardTitle;
    const descText =
      event?.stateDescription && event.stateDescription.trim() !== shownHeadline.trim()
        ? event.stateDescription
        : rse.functionSummary && rse.functionSummary.trim() !== shownHeadline.trim()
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

    // Relation badges shown cleanly above connected tiles so arrow meaning is immediately legible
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
              title={arr.rationale || `${getEdgeShortLabel(arr.category, lang)} (${arr.id})`}
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-[1px] text-[9px] font-semibold transition-opacity hover:opacity-85 ${st.badgeClass}`}
            >
              {role === 'incoming' ? (
                <ArrowRight className="h-2.5 w-2.5 shrink-0" />
              ) : (
                <ArrowLeft className="h-2.5 w-2.5 shrink-0 rotate-180" />
              )}
              <span className="truncate max-w-[165px]">{getEdgeShortLabel(arr.category, lang)}</span>
            </button>
          );
        })}
      </div>
    );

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
        style={{ width: cardWidth }}
        className="relative z-10 flex flex-col"
      >
        {relationBadges}

        {/* Collision-free Top Tag Row: flex layout prevents 2+ KOMBI tags from EVER overlapping the Learning tag; every tag jumps directly to its Detail Drawer section! */}
        {hasAnyTopTag && (
          <div
            data-interactive-node="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-20 -mb-[1px] flex items-end justify-between gap-1 px-1.5 whitespace-nowrap"
          >
            <div className="flex min-w-0 items-end gap-1">
              {rseTab.totalRse > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectNode(node, 'overview')}
                  title={tr(
                    lang,
                    `${rseTab.totalRse} betroffene Teilsystemelemente – Details öffnen`,
                    `${rseTab.totalRse} affected subsystem elements – open details`
                  )}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-slate-300 bg-slate-50 px-1.5 py-[2.5px] font-mono text-[8.5px] font-bold leading-none text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Box className="h-2.5 w-2.5 shrink-0 text-slate-600 dark:text-slate-300" />
                  <span className="tabular-nums">{rseTab.totalRse}</span>
                  {colorMode === 'variation' && rseTab.addedCount > 0 && (
                    <span className="border-l border-slate-300 pl-0.5 text-emerald-700 dark:border-slate-600 dark:text-emerald-400">
                      +{rseTab.addedCount}
                    </span>
                  )}
                  {colorMode === 'variation' && rseTab.removedCount > 0 && (
                    <span className="border-l border-slate-300 pl-0.5 text-red-600 dark:border-slate-600 dark:text-red-400">
                      ×{rseTab.removedCount}
                    </span>
                  )}
                </button>
              )}

              {micros.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectNode(node, 'micros')}
                  title={tr(
                    lang,
                    `${micros.length} Mikro-Iterationen – direkt zu Mikro-Iterationen springen`,
                    `${micros.length} micro-iterations – jump directly to micro-iterations`
                  )}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-blue-300 bg-blue-50 px-1.5 py-[2.5px] font-mono text-[8.5px] font-bold leading-none text-blue-800 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                >
                  <RefreshCw className="h-2.5 w-2.5 shrink-0 text-blue-600 dark:text-blue-400" />
                  <span className="tabular-nums">{micros.length}</span>
                </button>
              )}

              {linkedCauses.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectNode(node, 'causes')}
                  title={tr(
                    lang,
                    `${linkedCauses.length} Tests, Ursachen & Befunde – direkt zu Befunden springen`,
                    `${linkedCauses.length} tests, causes & findings – jump directly to findings`
                  )}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-slate-300 bg-white px-1.5 py-[2.5px] font-mono text-[8.5px] font-extrabold leading-none text-slate-950 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  <FlaskConical className="h-2.5 w-2.5 shrink-0 text-slate-950 dark:text-slate-100" />
                  <span className="tabular-nums">{linkedCauses.length}</span>
                </button>
              )}

              {linkedLearnings.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectNode(node, 'learnings')}
                  title={tr(
                    lang,
                    `${linkedLearnings.length} Methodik-Learnings – direkt zu Learnings springen`,
                    `${linkedLearnings.length} methodology learnings – jump directly to learnings`
                  )}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-indigo-300 bg-indigo-50 px-1.5 py-[2.5px] font-mono text-[8.5px] font-bold leading-none text-indigo-800 transition-colors hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200"
                >
                  <Lightbulb className="h-2.5 w-2.5 shrink-0 text-indigo-600 dark:text-indigo-300" />
                  <span className="tabular-nums">{linkedLearnings.length}</span>
                </button>
              )}
            </div>

            {kombisAtNode.length > 0 && (
              <div className="flex shrink-0 items-end justify-end gap-0.5">
                {kombisAtNode.map((kId) => {
                  const kCol = getKombiColor(kId, kombiColorMap);
                  return (
                    <button
                      key={kId}
                      type="button"
                      onClick={() => onSelectNode(node, 'kombi')}
                      style={{
                        backgroundColor: kCol.bg,
                        borderColor: kCol.stroke,
                        color: kCol.text,
                      }}
                      title={tr(
                        lang,
                        `${kId} – direkt zur Bauteil-Integration springen`,
                        `${kId} – jump directly to component integration`
                      )}
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 px-1.5 py-[2.5px] font-mono text-[8.5px] font-extrabold leading-none transition-all hover:brightness-95"
                    >
                      <Link2 className="h-2.5 w-2.5 shrink-0" />
                      <span>{kId.replace('KOMBI-', 'K')}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Card Body: adapts to cardLevel (1 = Compact, 2 = Standard, 3 = Deep Dive) */}
        <div
          data-focus-card-id={focusCardId}
          data-interactive-node="true"
          role="button"
          tabIndex={0}
          onClick={() => onSelectNode(node, 'overview')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectNode(node, 'overview');
            }
          }}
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
          {isCompactCard ? (
            /* LEVEL 1 (COMPACT) CARD LAYOUT: flush left Kennung/Laufnr. mini-tile + compact headline (+ optional photo) */
            <div className="flex flex-col">
              <div className="flex items-stretch min-w-0">
                <div className="flex shrink-0 min-w-[54px] items-center justify-center self-stretch border-r border-slate-300/90 bg-slate-50/90 px-2 py-2 text-[13px] font-extrabold leading-none text-slate-900 dark:border-slate-600 dark:bg-slate-800/90 dark:text-white">
                  {renderKennungOrLaufnr()}
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-center px-2.5 py-1.5">
                  <h4 className="line-clamp-2 text-[11.5px] font-bold leading-snug text-slate-900 dark:text-white">
                    {compactCardTitle}
                  </h4>
                  <span className="mt-0.5 truncate font-sans text-[9.5px] font-medium text-slate-500 dark:text-slate-400">
                    {laneName} · {seqLabel}
                  </span>
                </div>
              </div>
              {showPhotos && eventPhotos.length > 0 && (
                <div className="border-t border-slate-200/80 bg-slate-50/80 p-1.5 dark:border-slate-700 dark:bg-slate-800/70">
                  <img
                    src={eventPhotos[0].dataUrl}
                    alt={eventPhotos[0].caption || compactCardTitle}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                    className="max-h-20 w-full object-contain"
                  />
                </div>
              )}
            </div>
          ) : (
            /* LEVEL 2 (STANDARD) & LEVEL 3 (DEEP DIVE) CARD LAYOUT */
            <>
              <div className="flex items-start justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="inline-flex shrink-0 min-w-[54px] items-center justify-center rounded-br-lg border-b border-r border-slate-300/90 bg-slate-50/90 px-2 py-1 text-[12.5px] font-extrabold leading-none text-slate-900 dark:border-slate-600 dark:bg-slate-800/90 dark:text-white">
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
                  {shownHeadline}
                </h4>
                {descText && (
                  <p
                    className={`mt-1 text-[10px] leading-snug text-slate-600 dark:text-slate-300 ${
                      isDeepDiveCard ? 'line-clamp-4' : 'line-clamp-2'
                    }`}
                  >
                    {descText}
                  </p>
                )}

                {/* LEVEL 2 OPTIONAL PHOTO */}
                {!isDeepDiveCard && showPhotos && eventPhotos.length > 0 && (
                  <div className="mt-1.5 flex justify-center rounded border border-slate-200/80 bg-slate-50/80 p-1 dark:border-slate-700 dark:bg-slate-800/70">
                    <img
                      src={eventPhotos[0].dataUrl}
                      alt={eventPhotos[0].caption || shownHeadline}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                      className="max-h-20 w-full object-contain"
                    />
                  </div>
                )}

                {/* LEVEL 3 DEEP DIVE DETAILS */}
                {isDeepDiveCard && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2 space-y-1.5 border-t border-dashed border-slate-300/90 pt-1.5 text-[10px] dark:border-slate-700"
                  >
                    {event?.rationale && (
                      <p className="line-clamp-3 italic text-slate-600 dark:text-slate-300">
                        <span className="font-semibold not-italic text-slate-700 dark:text-slate-200">
                          {tr(lang, 'Begründung:', 'Rationale:')}{' '}
                        </span>
                        {event.rationale}
                      </p>
                    )}

                    {(event?.plannedValue || event?.actualValue) && (
                      <div className="flex items-center justify-between gap-1 rounded-md bg-slate-50 px-1.5 py-0.5 font-mono text-[9.5px] text-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
                        <span className="truncate font-sans font-medium text-slate-500">
                          {event.metricLabel || tr(lang, 'Kennwert', 'Metric')}
                        </span>
                        <span className="shrink-0 font-bold">
                          {tr(lang, 'Soll', 'Target')} {event.plannedValue || '—'} → {tr(lang, 'Ist', 'Actual')}{' '}
                          {event.actualValue || '—'} {event.metricUnit || ''}
                        </span>
                      </div>
                    )}

                    {uniqueMicroBoxLabels.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onSelectNode(node, 'micros')}
                        className="flex w-full items-center gap-1 text-left font-medium text-blue-800 hover:underline dark:text-blue-300"
                      >
                        <RefreshCw className="h-2.5 w-2.5 shrink-0 text-blue-600 dark:text-blue-400" />
                        <span className="truncate">
                          {tr(lang, 'Mikro-Iterationen', 'Micro-Iterations')} ({micros.length}):{' '}
                          {uniqueMicroBoxLabels.join(', ')}
                        </span>
                      </button>
                    )}

                    {linkedLearnings.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Learnings:
                        </span>
                        {linkedLearnings.map((l) => (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => onSelectNode(node, 'learnings')}
                            title={`${l.id}: ${l.title}`}
                            className="rounded bg-indigo-50 px-1 py-[1px] font-mono text-[8.5px] font-bold text-indigo-700 ring-1 ring-indigo-200/80 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800"
                          >
                            {l.id}
                          </button>
                        ))}
                      </div>
                    )}

                    {linkedCauses.length > 0 && (
                      <div className="space-y-1 pt-0.5">
                        <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500">
                          {tr(lang, 'Ursachen, Tests & Befunde', 'Causes, Tests & Findings')} ·{' '}
                          {linkedCauses.length}
                        </div>
                        {linkedCauses.slice(0, 3).map((c, idx) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => onSelectNode(node, 'causes')}
                            className="flex w-full items-center gap-1.5 rounded-md border border-slate-200/90 bg-slate-50/90 px-1.5 py-1 text-left hover:border-blue-400 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-800/70"
                          >
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white font-mono text-[9px] font-bold text-slate-700 ring-1 ring-slate-300 dark:bg-slate-900 dark:text-slate-200">
                              {idx + 1}
                            </span>
                            <span className="min-w-0 flex-1 truncate font-semibold text-slate-800 dark:text-slate-100">
                              {c.id}: {c.title}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {showPhotos && eventPhotos.length > 0 && (
                      <div className="mt-1 flex justify-center rounded border border-slate-200/80 bg-slate-50/80 p-1 dark:border-slate-700 dark:bg-slate-800/70">
                        <img
                          src={eventPhotos[0].dataUrl}
                          alt={eventPhotos[0].caption || shownHeadline}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                          }}
                          className="max-h-24 w-full object-contain"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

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
                {colorMode === 'variation' ? tr(lang, 'G₁ Referenz', 'G₁ Reference') : 'BASE'}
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
      data-focus-stage-root="true"
      style={{ right: `${drawerWidth}px`, top: `${headerBottom}px` }}
      className="pointer-events-none fixed bottom-0 left-0 z-30 flex flex-col p-3 sm:p-4"
    >
      {/* Subtle floating header bar inside the left focus zone */}
      <div className="pointer-events-auto mx-auto mb-2 flex w-full max-w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300/90 bg-white/95 px-3 py-1.5 shadow-lg backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
          <span className="rounded bg-blue-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
            {tr(lang, 'Fokus-Netzwerk', 'Focus Network')}
          </span>
          <span className="truncate font-bold text-slate-900 dark:text-white">
            {centerNode.rse.rseId} · {centerNode.rse.name}
          </span>
          <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
            ({incoming.length} {tr(lang, 'eingehend', 'incoming')} · {outgoing.length}{' '}
            {tr(lang, 'ausgehend', 'outgoing')})
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Focus Stage Zoom Controls (also supports Strg + Mausrad) */}
          <div
            data-interactive-node="true"
            data-export-hide="true"
            className="inline-flex h-6 items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 px-1 dark:border-slate-700 dark:bg-slate-800"
          >
            <button
              type="button"
              onClick={() => {
                setIsStageFit(false);
                setStageZoom((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))));
              }}
              title={tr(lang, 'Verkleinern (Strg + Mausrad)', 'Zoom out (Ctrl + wheel)')}
              aria-label={tr(lang, 'Fokusansicht verkleinern', 'Zoom out focus view')}
              className="rounded p-0.5 text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-8 text-center font-mono text-[10px] font-bold tabular-nums text-slate-700 dark:text-slate-200">
              {Math.round(stageZoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => {
                setIsStageFit(false);
                setStageZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))));
              }}
              title={tr(lang, 'Vergrößern (Strg + Mausrad)', 'Zoom in (Ctrl + wheel)')}
              aria-label={tr(lang, 'Fokusansicht vergrößern', 'Zoom in focus view')}
              className="rounded p-0.5 text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsStageFit(true);
                setStageZoom(stageFitZoom);
              }}
              title={tr(lang, 'Automatisch in verfügbaren Bereich einpassen', 'Auto-fit into available area')}
              aria-label={tr(lang, 'Fokusansicht einpassen', 'Fit focus view')}
              className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                isStageFit
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              <Scan className="h-3 w-3 shrink-0" />
              <span>Fit</span>
            </button>
          </div>

          <button
            type="button"
            data-interactive-node="true"
            data-export-hide="true"
            onClick={onClose}
            title={tr(lang, 'Fokus-Anordnung & Detailfenster schließen', 'Close focus layout & detail overlay')}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
            <span>{tr(lang, 'Schließen', 'Close')}</span>
          </button>
        </div>
      </div>

      {/* Scrollable centered stage for arranged direct connections (auto-fitted & zoomable!) */}
      <div
        ref={scrollRef}
        className="pointer-events-auto flex min-h-0 flex-1 overflow-auto p-1"
      >
        <div
          style={{
            width: Math.ceil(canvasSize.width * stageZoom),
            height: Math.ceil(canvasSize.height * stageZoom),
            position: 'relative',
            flexShrink: 0,
            margin: 'auto',
          }}
        >
        <div
          ref={canvasRef}
          style={{
            transform: `scale(${stageZoom})`,
            transformOrigin: '0 0',
            width: 'max-content',
          }}
          className="pointer-events-auto relative rounded-2xl border border-slate-300/80 bg-white/88 p-4 shadow-2xl backdrop-blur-[3px] dark:border-slate-700/80 dark:bg-slate-900/88"
        >
          {/* SVG Direct Connector Arrows (with mathematically 90° perpendicular arrowheads) */}
          {connectorEdges.length > 0 && (
            <svg
              width={canvasSize.width}
              height={canvasSize.height}
              className="pointer-events-none absolute left-0 top-0 z-[5] overflow-visible"
            >
              {connectorEdges.map((edge) => {
                const st = EDGE_STYLES[edge.arrow.category];
                const muted = EDGE_STYLES.revised;
                const stroke = edge.isMutedCarriedOver
                  ? darkMode
                    ? muted.strokeDark
                    : muted.strokeLight
                  : darkMode
                    ? st.strokeDark
                    : st.strokeLight;
                const strokeW = Math.max(
                  1.8,
                  edge.isMutedCarriedOver ? muted.strokeWidth : st.strokeWidth
                );
                return (
                  <g
                    key={edge.key}
                    className="pointer-events-auto cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectArrow(edge.arrow.id);
                    }}
                  >
                    <path d={edge.hitD} fill="none" stroke="transparent" strokeWidth={12} />
                    <path
                      d={edge.d}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={strokeW}
                      strokeDasharray={st.dashArray}
                      strokeLinecap="butt"
                      opacity={edge.isMutedCarriedOver ? 0.72 : 0.92}
                    />
                    <polygon
                      points={edge.headPoints}
                      fill={stroke}
                      opacity={edge.isMutedCarriedOver ? 0.72 : 0.92}
                    />
                  </g>
                );
              })}
            </svg>
          )}

          {/* Organized Columns: Incoming (Level 2) -> Selected Center (Level 3) + "Kombiniert mit:" -> Outgoing (Level 2) */}
          <div
            style={{ gap: `${layoutMetrics.arrowGap}px` }}
            className="relative z-10 flex items-center justify-center"
          >
            {/* Column 1: Incoming Direct Connections (Level 2 Standard) */}
            {hasIncoming && (
              <div className="flex flex-col items-center">
                <div className="mb-2 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {tr(lang, 'Eingehend', 'Incoming')} ({incoming.length})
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

            {/* Column 2: Clicked Center Tile + "Kombiniert mit:" list */}
            <div className="flex flex-col items-center">
              <div className="mb-2 rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-800 dark:bg-blue-950/70 dark:text-blue-200">
                {tr(lang, 'Ausgewählt', 'Selected')}
              </div>
              {renderTileCard(centerNode, 'center', 'center')}

              {/* Uniform "Kombiniert mit:" list directly beneath the clicked tile (all levels 0–3!) */}
              {centerKombiPartners.length > 0 && (
                <div
                  data-interactive-node="true"
                  style={{ width: layoutMetrics.centerCardW }}
                  className="mt-2 rounded-lg border border-slate-300 bg-white/95 p-2 shadow-md dark:border-slate-600 dark:bg-slate-900/95"
                >
                  <div className="mb-1 flex items-center gap-1 border-b border-slate-200/80 pb-1 text-[10px] font-bold text-slate-800 dark:border-slate-700/80 dark:text-slate-100">
                    <Link2 className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                    <span>{tr(lang, 'Kombiniert mit:', 'Combined with:')}</span>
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
                            onSelectNode(
                              {
                                nodeKey: `${partner.rseId}::${centerNode.colId}`,
                                rse: partnerRse,
                                colId: centerNode.colId,
                                colLabelTop: centerNode.colLabelTop,
                                version: centerNode.version,
                                versionIndex: centerNode.versionIndex,
                                event: partnerEv,
                                isFirstCol: centerNode.isFirstCol,
                              },
                              'kombi'
                            );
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
                  {tr(
                    lang,
                    'Keine direkten Entwicklungs- oder Wirkpfeile für diese Kachel vorhanden.',
                    'No direct development or causal arrows for this tile.'
                  )}
                </p>
              )}
            </div>

            {/* Column 3: Outgoing Direct Connections (Level 2 Standard) */}
            {hasOutgoing && (
              <div className="flex flex-col items-center">
                <div className="mb-2 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {tr(lang, 'Ausgehend', 'Outgoing')} ({outgoing.length})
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
    </div>
  );
};
