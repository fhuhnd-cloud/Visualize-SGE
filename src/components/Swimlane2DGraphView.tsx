import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart2,
  Camera,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Edit3,
  Eye,
  EyeOff,
  Flag,
  FlaskConical,
  Focus,
  GitBranch,
  Layers,
  Link2,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  AppMode,
  ArrowDisplayMode,
  ConnectionArrow,
  CustomPalette,
  DetailLevel,
  EdgeCategory,
  MediaAttachment,
  NomenclatureLang,
  PhaseVersionConfig,
  RsePhaseEvent,
  RseReferenceLink,
  SgeDataset,
  StatusCode,
  StatusColorGroup,
  SystemDomainId,
} from '../types/sge';
import {
  computeVersionKpis,
  countReferencesByVariation,
  deriveEventLifecycleStatus,
  getCausesForEvent,
  getLearningsForEvent,
  getRseTabCountsForEvent,
  getStepsForEvent,
  groupVersionsByGeneration,
} from '../utils/sgeAnalytics';
import {
  ALL_STATUS_CODES,
  CARD_LIFECYCLE_STYLES,
  EDGE_STYLES,
  OVERALL_SYSTEM_NAME,
  SYSTEM_DOMAINS,
  VARIATION_MARKER_COLORS,
  formatLaneCodeAndLabel,
  formatSgeCodeUnicode,
  formatStatusCodeDisplay,
  formatVariationCode,
  getLaneDisplayName,
  getLaneSubsystemSup,
  resolveLaneSystemDomain,
  statusCodeToColorGroup,
  statusCodeToVariationKind,
  stripVersionPrefix,
} from '../utils/sgeVisualConfig';
import { ModalState } from './EntityEditModals';
import { EventMediaCarousel } from './EventMediaCarousel';
import { HoverTooltip, HoverTooltipData } from './HoverTooltip';
import { ImageCropModal } from './ImageCropModal';
import { LightboxPayload } from './LightboxModal';
import { ReferenceBarAndTable } from './ReferenceBarAndTable';
import {
  SgeIndexSpan,
  SgeStage3DetailPanel,
  Stage3FocusContext,
} from './SgeStage3DetailPanel';
import { getEventMediaList, getNextEventMediaRefKey } from '../utils/storage';

interface Swimlane2DGraphViewProps {
  dataset: SgeDataset;
  appMode: AppMode;
  detailLevel: DetailLevel;
  lang: NomenclatureLang;
  palette: CustomPalette;
  activeColorFilters: StatusColorGroup[];
  searchQuery: string;
  darkMode: boolean;
  mediaMap: Record<string, MediaAttachment>;
  selectedRseId: string | null;
  selectedArrowId: string | null;
  topMenuCollapsed?: boolean;
  onToggleTopMenu?: () => void;
  onCollapseGlobalDeepDive?: () => void;
  onSelectRse: (rseId: string, versionIndex?: number) => void;
  onSelectArrow: (arrowId: string) => void;
  onQuickStatusChange: (rseId: string, versionKey: string, nextStatus: StatusCode) => void;
  onAddEventReference: (eventId: string, ref: Omit<RseReferenceLink, 'id'>) => void;
  onUpdateEventReference: (
    eventId: string,
    refId: string,
    patch: Partial<Omit<RseReferenceLink, 'id'>>
  ) => void;
  onDeleteEventReference: (eventId: string, refId: string) => void;
  onOpenModal: (modal: ModalState) => void;
  onUploadMedia: (refKey: string, file: File) => void;
  onUpdateMediaCaption: (refKey: string, caption: string) => void;
  onDeleteMedia: (refKey: string) => void;
  onOpenLightbox: (payload: LightboxPayload) => void;
}

interface BoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
  cx: number;
  cy: number;
}

interface VisibleColumn {
  colId: string;
  generationId: string;
  generationName: string;
  isCondensedGen: boolean;
  versions: PhaseVersionConfig[];
  primaryVersion: PhaseVersionConfig;
  labelTop: string;
  labelSub: string;
  milestoneLabel: string;
  isMilestone: boolean;
}

interface ResolvedArrow {
  arrow: ConnectionArrow;
  fromKey: string;
  toKey: string;
  fromRseId: string;
  toRseId: string;
  fromLabel: string;
  toLabel: string;
  sameColumn: boolean;
  sameNode: boolean;
}

const EDGE_ORDER: EdgeCategory[] = [
  'bugfix',
  'paradigmShift',
  'transfer',
  'crossLane',
  'optimization',
  'milestoneTest',
];

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 1.65;

export const Swimlane2DGraphView: React.FC<Swimlane2DGraphViewProps> = ({
  dataset,
  appMode,
  detailLevel,
  lang,
  palette,
  activeColorFilters,
  searchQuery,
  darkMode,
  mediaMap,
  selectedRseId,
  selectedArrowId,
  topMenuCollapsed = false,
  onToggleTopMenu,
  onCollapseGlobalDeepDive,
  onSelectRse,
  onSelectArrow,
  onQuickStatusChange,
  onAddEventReference,
  onUpdateEventReference,
  onDeleteEventReference,
  onOpenModal,
  onUploadMedia,
  onUpdateMediaCaption,
  onDeleteMedia,
  onOpenLightbox,
}) => {
  const isEdit = appMode === 'edit';
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const headerTrackRef = useRef<HTMLDivElement>(null);
  const headerInnerRef = useRef<HTMLDivElement>(null);
  const quickPhotoInputRef = useRef<HTMLInputElement>(null);

  // Collapsible Domains ("Waschanlage" / "Sortiermodul"), Lanes, Generations, & Per-Lane / Per-RSE Deep Dive
  // Default: G_1 collapsed to its final state G_1 (ME G_1) if optional E_{1,j} reviews exist; G_2 expanded (E_{2,1}..E_{2,6})
  const [collapsedDomains, setCollapsedDomains] = useState<Set<SystemDomainId>>(new Set());
  const [collapsedLanes, setCollapsedLanes] = useState<Set<string>>(new Set());
  const [deepDiveLanes, setDeepDiveLanes] = useState<Set<string>>(new Set());
  const [deepDiveRses, setDeepDiveRses] = useState<Set<string>>(new Set());
  const [collapsedGenerations, setCollapsedGenerations] = useState<Set<string>>(
    () => new Set(['G_1'])
  );

  // Quick photo upload directly from any card in Edit Mode (opens Crop + Rotate modal)
  const [quickPhotoEventId, setQuickPhotoEventId] = useState<string | null>(null);
  const [pendingQuickCrop, setPendingQuickCrop] = useState<{ eventId: string; file: File } | null>(
    null
  );

  // Flexible Arrow Display Mode: default 'focus' (cleanest ICED27 view!)
  const [arrowMode, setArrowMode] = useState<ArrowDisplayMode>('focus');
  const [enabledArrowTypes, setEnabledArrowTypes] = useState<EdgeCategory[]>(EDGE_ORDER);
  const [showVariationBars, setShowVariationBars] = useState(true);

  // Stage 2 (Expanded Cards) & Stage 3 (Focused Side Detail Panel)
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const [cardActiveTab, setCardActiveTab] = useState<Record<string, 'causes' | 'refs'>>({});
  const [stage3Focus, setStage3Focus] = useState<Stage3FocusContext | null>(null);

  // Zoom & Pan (pan.y defaults to 0 so lanes dock cleanly under sticky generation header)
  const [zoom, setZoom] = useState(0.86);
  const [pan, setPan] = useState({ x: 16, y: 0 });
  const [headerHeight, setHeaderHeight] = useState(146);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  const syncStickyHeader = useCallback(() => {
    const track = headerTrackRef.current;
    const vp = viewportRef.current;
    if (!track) return;
    const scrollLeft = vp?.scrollLeft ?? 0;
    track.style.transform = `translateX(${pan.x - scrollLeft}px) scale(${zoom})`;
  }, [pan.x, zoom]);

  useLayoutEffect(() => {
    syncStickyHeader();
  }, [syncStickyHeader]);

  useEffect(() => {
    const inner = headerInnerRef.current;
    if (!inner) return;
    const updateH = () => setHeaderHeight(inner.offsetHeight);
    updateH();
    const obs = new ResizeObserver(updateH);
    obs.observe(inner);
    return () => obs.disconnect();
  }, [showVariationBars, collapsedGenerations]);

  const [nodeBoxes, setNodeBoxes] = useState<Map<string, BoxRect>>(new Map());
  const [contentSize, setContentSize] = useState({ width: 1800, height: 1200 });
  const [hoveredNodeKey, setHoveredNodeKey] = useState<string | null>(null);
  const [hoveredArrowId, setHoveredArrowId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<HoverTooltipData | null>(null);

  const dashboardBySpur = useMemo(
    () => new Map(dataset.dashboard.map((d) => [d.spurId, d])),
    [dataset.dashboard]
  );
  const rseById = useMemo(
    () => new Map(dataset.rseList.map((r) => [r.rseId, r])),
    [dataset.rseList]
  );
  const causeById = useMemo(
    () => new Map(dataset.causes.map((c) => [c.id, c])),
    [dataset.causes]
  );
  const versionByKey = useMemo(
    () => new Map(dataset.versions.map((v) => [v.versionKey, v])),
    [dataset.versions]
  );
  const versionKeyByNr = useMemo(
    () => new Map(dataset.versions.map((v) => [v.sortOrder, v.versionKey])),
    [dataset.versions]
  );
  const versionIndexByKey = useMemo(
    () => new Map(dataset.versions.map((v, i) => [v.versionKey, i])),
    [dataset.versions]
  );

  // Index all events by rseId (for lifecycle FINAL vs ÜBERARBEITET determination)
  const eventsByRseId = useMemo(() => {
    const map = new Map<string, RsePhaseEvent[]>();
    for (const ev of dataset.events) {
      const list = map.get(ev.rseId) ?? [];
      list.push(ev);
      map.set(ev.rseId, list);
    }
    return map;
  }, [dataset.events]);

  // Two-level Generation Groups (strictly G_1 & G_2 — NO G_0, NO G_3!)
  const generationGroups = useMemo(
    () => groupVersionsByGeneration(dataset.versions),
    [dataset.versions]
  );

  // Visible columns based on expanded/collapsed G_n blocks
  const visibleColumns = useMemo<VisibleColumn[]>(() => {
    const cols: VisibleColumn[] = [];
    for (const grp of generationGroups) {
      const isCollapsed = collapsedGenerations.has(grp.generationId) && grp.versions.length > 1;
      if (isCollapsed) {
        const lastVer = grp.versions[grp.versions.length - 1];
        cols.push({
          colId: `GEN::${grp.generationId}`,
          generationId: grp.generationId,
          generationName: grp.generationName,
          isCondensedGen: true,
          versions: grp.versions,
          primaryVersion: lastVer,
          labelTop: grp.generationId,
          labelSub: grp.generationName,
          milestoneLabel: grp.milestoneLabel,
          isMilestone: Boolean(grp.milestoneLabel),
        });
      } else {
        for (const ver of grp.versions) {
          cols.push({
            colId: ver.versionKey,
            generationId: grp.generationId,
            generationName: grp.generationName,
            isCondensedGen: false,
            versions: [ver],
            primaryVersion: ver,
            labelTop: ver.engineeringGenId || ver.versionKey,
            labelSub: stripVersionPrefix(ver.phaseName),
            milestoneLabel: ver.milestoneLabel || ver.milestoneBadge,
            isMilestone: ver.isMilestone,
          });
        }
      }
    }
    return cols;
  }, [generationGroups, collapsedGenerations]);

  const colIdByVersionKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const col of visibleColumns) {
      for (const v of col.versions) map.set(v.versionKey, col.colId);
    }
    return map;
  }, [visibleColumns]);

  // Stacked CV / AV / PV variation shares per visible column
  const variationSharesByColId = useMemo(() => {
    const map = new Map<string, { cv: number; av: number; pv: number; rem: number; total: number }>();
    for (const col of visibleColumns) {
      const kpi = computeVersionKpis(dataset, col.primaryVersion);
      const cv = kpi.countsByVariation.CV;
      const av = kpi.countsByVariation.AV;
      const pv = kpi.countsByVariation.PV;
      const rem = kpi.countsByVariation.REM;
      map.set(col.colId, { cv, av, pv, rem, total: Math.max(1, cv + av + pv + rem) });
    }
    return map;
  }, [visibleColumns, dataset]);

  const eventByVerKey = useMemo(() => {
    const map = new Map<string, RsePhaseEvent>();
    for (const ev of dataset.events) {
      const vk = versionKeyByNr.get(ev.versionNr);
      if (vk) map.set(`${ev.rseId}::${vk}`, ev);
    }
    return map;
  }, [dataset.events, versionKeyByNr]);

  const microByVerKey = useMemo(() => {
    const map = new Map<string, typeof dataset.microIterations>();
    for (const m of dataset.microIterations) {
      const vk = m.versionNr ? versionKeyByNr.get(m.versionNr) : undefined;
      if (!vk) continue;
      const k = `${m.rseId}::${vk}`;
      const list = map.get(k) ?? [];
      list.push(m);
      map.set(k, list);
    }
    return map;
  }, [dataset.microIterations, versionKeyByNr]);

  const visibleRseByLane = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const byLane = new Map<string, typeof dataset.rseList>();
    for (const lane of dataset.lanes) byLane.set(lane, []);
    for (const rse of dataset.rseList) {
      if (q) {
        const hay = `${rse.rseId} ${rse.name} ${rse.spur} ${rse.currentKombiIdRaw} ${rse.functionSummary}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      const list = byLane.get(rse.spur) ?? [];
      list.push(rse);
      byLane.set(rse.spur, list);
    }
    return byLane;
  }, [dataset.lanes, dataset.rseList, searchQuery]);

  // Partition lanes into the two top-level domains: Waschanlage & Sortiermodul
  const lanesByDomain = useMemo(() => {
    const map: Record<SystemDomainId, string[]> = {
      waschanlage: [],
      sortiermodul: [],
    };
    for (const lane of dataset.lanes) {
      const dash = dashboardBySpur.get(lane);
      const dom = dash?.systemDomain ?? resolveLaneSystemDomain(lane);
      map[dom].push(lane);
    }
    return map;
  }, [dataset.lanes, dashboardBySpur]);

  // Resolve causal arrows onto visible column IDs
  const resolvedArrows = useMemo<ResolvedArrow[]>(() => {
    const stepMap = new Map(dataset.steps.map((s) => [s.id, s]));
    const list: ResolvedArrow[] = [];

    for (const arrow of dataset.arrows) {
      if (!enabledArrowTypes.includes(arrow.category)) continue;
      const sFrom = stepMap.get(arrow.from);
      const sTo = stepMap.get(arrow.to);

      const fromRseId = arrow.fromRseId || sFrom?.rseIds[0] || '';
      const toRseId = arrow.toRseId || sTo?.rseIds[0] || '';
      const fromVerKey =
        arrow.fromVersionKey || (sFrom?.versionNr ? versionKeyByNr.get(sFrom.versionNr) : '') || '';
      const toVerKey =
        arrow.toVersionKey || (sTo?.versionNr ? versionKeyByNr.get(sTo.versionNr) : '') || '';

      if (!fromRseId || !toRseId || !fromVerKey || !toVerKey) continue;

      const fromCol = colIdByVersionKey.get(fromVerKey);
      const toCol = colIdByVersionKey.get(toVerKey);
      if (!fromCol || !toCol) continue;

      const fromRse = rseById.get(fromRseId);
      const toRse = rseById.get(toRseId);
      const fromDomain = fromRse
        ? dashboardBySpur.get(fromRse.spur)?.systemDomain ?? resolveLaneSystemDomain(fromRse.spur)
        : null;
      const toDomain = toRse
        ? dashboardBySpur.get(toRse.spur)?.systemDomain ?? resolveLaneSystemDomain(toRse.spur)
        : null;
      const fromCollapsed = Boolean(
        fromRse &&
          (collapsedLanes.has(fromRse.spur) || (fromDomain && collapsedDomains.has(fromDomain)))
      );
      const toCollapsed = Boolean(
        toRse &&
          (collapsedLanes.has(toRse.spur) || (toDomain && collapsedDomains.has(toDomain)))
      );

      // Hide arrows whenever source or target lane/domain is collapsed
      if (fromCollapsed || toCollapsed) continue;

      const fromKey = `${fromRseId}::${fromCol}`;
      const toKey = `${toRseId}::${toCol}`;

      list.push({
        arrow,
        fromKey,
        toKey,
        fromRseId,
        toRseId,
        fromLabel: formatSgeCodeUnicode(
          versionByKey.get(fromVerKey)?.engineeringGenId ?? fromVerKey
        ),
        toLabel: formatSgeCodeUnicode(versionByKey.get(toVerKey)?.engineeringGenId ?? toVerKey),
        sameColumn: fromCol === toCol,
        sameNode: fromKey === toKey,
      });
    }
    return list;
  }, [
    dataset.arrows,
    dataset.steps,
    enabledArrowTypes,
    versionKeyByNr,
    versionByKey,
    colIdByVersionKey,
    rseById,
    dashboardBySpur,
    collapsedLanes,
    collapsedDomains,
  ]);

  // Index outgoing arrow categories per nodeKey (for colored right-edge connector pins!)
  const outgoingPinsByNodeKey = useMemo(() => {
    const map = new Map<string, EdgeCategory[]>();
    for (const ra of resolvedArrows) {
      const list = map.get(ra.fromKey) ?? [];
      if (!list.includes(ra.arrow.category)) list.push(ra.arrow.category);
      map.set(ra.fromKey, list);
    }
    return map;
  }, [resolvedArrows]);

  // Index incoming arrow type per nodeKey (for card subline)
  const primaryIncomingArrowByNodeKey = useMemo(() => {
    const map = new Map<string, ConnectionArrow>();
    for (const ra of resolvedArrows) {
      if (!map.has(ra.toKey)) map.set(ra.toKey, ra.arrow);
    }
    return map;
  }, [resolvedArrows]);

  const measureBoxes = useCallback(() => {
    const contentEl = contentRef.current;
    if (!contentEl) return;
    const z = zoomRef.current || 1;
    const contentRect = contentEl.getBoundingClientRect();
    const els = contentEl.querySelectorAll<HTMLElement>('[data-node-key]');
    const next = new Map<string, BoxRect>();

    els.forEach((el) => {
      const key = el.dataset.nodeKey;
      if (!key) return;
      const rect = el.getBoundingClientRect();
      const left = (rect.left - contentRect.left) / z;
      const top = (rect.top - contentRect.top) / z;
      const width = rect.width / z;
      const height = rect.height / z;
      next.set(key, {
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

    setNodeBoxes(next);
    setContentSize({
      width: contentEl.scrollWidth,
      height: contentEl.scrollHeight,
    });
  }, []);

  useLayoutEffect(() => {
    const raf = requestAnimationFrame(measureBoxes);
    return () => cancelAnimationFrame(raf);
  }, [
    measureBoxes,
    dataset,
    collapsedDomains,
    collapsedLanes,
    deepDiveLanes,
    deepDiveRses,
    collapsedGenerations,
    expandedCards,
    cardActiveTab,
    detailLevel,
    searchQuery,
    isEdit,
    showVariationBars,
  ]);

  useEffect(() => {
    const contentEl = contentRef.current;
    if (!contentEl) return;
    const obs = new ResizeObserver(() => requestAnimationFrame(measureBoxes));
    obs.observe(contentEl);
    return () => obs.disconnect();
  }, [measureBoxes]);

  // Determine which arrows are visible according to arrowMode ('focus' | 'all' | 'off')
  const visibleArrows = useMemo(() => {
    if (arrowMode === 'off') return [];
    if (arrowMode === 'all') return resolvedArrows;

    // 'focus' mode: show only arrows connected to hovered node, expanded cards, selected RSE, or hovered/selected arrow
    const focusKeys = new Set<string>();
    if (hoveredNodeKey) focusKeys.add(hoveredNodeKey);
    if (stage3Focus?.nodeKey) focusKeys.add(stage3Focus.nodeKey);
    expandedCards.forEach((k) => focusKeys.add(k));

    return resolvedArrows.filter((ra) => {
      if (hoveredArrowId && ra.arrow.id === hoveredArrowId) return true;
      if (selectedArrowId && ra.arrow.id === selectedArrowId) return true;
      if (focusKeys.has(ra.fromKey) || focusKeys.has(ra.toKey)) return true;
      if (selectedRseId && (ra.fromRseId === selectedRseId || ra.toRseId === selectedRseId)) {
        return true;
      }
      return false;
    });
  }, [
    arrowMode,
    resolvedArrows,
    hoveredNodeKey,
    stage3Focus,
    expandedCards,
    hoveredArrowId,
    selectedArrowId,
    selectedRseId,
  ]);

  const computedArrowPaths = useMemo(() => {
    if (arrowMode === 'off') return [];
    const results: { resolved: ResolvedArrow; path: string }[] = [];
    for (const resolved of visibleArrows) {
      const src = nodeBoxes.get(resolved.fromKey);
      const dst = nodeBoxes.get(resolved.toKey);
      if (!src || !dst) continue;

      let path = '';
      if (resolved.sameNode) {
        const x1 = src.left + src.width * 0.28;
        const x2 = src.left + src.width * 0.72;
        const y = src.top;
        path = `M ${x1} ${y} C ${x1} ${y - 24}, ${x2} ${y - 24}, ${x2} ${y - 2}`;
      } else if (resolved.sameColumn) {
        const x1 = src.right;
        const y1 = src.cy;
        const x2 = dst.right;
        const y2 = dst.cy;
        const dist = Math.abs(y2 - y1);
        const bow = Math.min(76, Math.max(28, dist * 0.16));
        path = `M ${x1} ${y1} C ${x1 + bow} ${y1}, ${x2 + bow} ${y2}, ${x2 + 2} ${y2}`;
      } else if (src.cx <= dst.cx) {
        const x1 = src.right;
        const y1 = src.cy;
        const x2 = dst.left;
        const y2 = dst.cy;
        const dx = Math.max(42, (x2 - x1) * 0.45);
        path = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2 - 2} ${y2}`;
      } else {
        const x1 = src.left;
        const y1 = src.cy;
        const x2 = dst.right;
        const y2 = dst.cy;
        const dx = Math.max(42, (x1 - x2) * 0.45);
        path = `M ${x1} ${y1} C ${x1 - dx} ${y1}, ${x2 + dx} ${y2}, ${x2 + 2} ${y2}`;
      }
      results.push({ resolved, path });
    }
    return results;
  }, [arrowMode, visibleArrows, nodeBoxes]);

  const arrowConnectedNodeKeys = useMemo(() => {
    const set = new Set<string>();
    if (arrowMode === 'off') return set;
    for (const ra of visibleArrows) {
      set.add(ra.fromKey);
      set.add(ra.toKey);
    }
    return set;
  }, [arrowMode, visibleArrows]);

  const activeArrowIds = useMemo(() => {
    if (hoveredArrowId) return new Set([hoveredArrowId]);
    if (selectedArrowId) return new Set([selectedArrowId]);
    if (hoveredNodeKey) {
      const set = new Set<string>();
      for (const ra of visibleArrows) {
        if (ra.fromKey === hoveredNodeKey || ra.toKey === hoveredNodeKey) set.add(ra.arrow.id);
      }
      return set;
    }
    return null;
  }, [hoveredArrowId, selectedArrowId, hoveredNodeKey, visibleArrows]);

  const toggleDomain = (domId: SystemDomainId) => {
    setCollapsedDomains((prev) => {
      const next = new Set(prev);
      if (next.has(domId)) next.delete(domId);
      else next.add(domId);
      return next;
    });
  };

  const toggleLane = (spurId: string) => {
    setCollapsedLanes((prev) => {
      const next = new Set(prev);
      if (next.has(spurId)) next.delete(spurId);
      else next.add(spurId);
      return next;
    });
  };

  const toggleLaneDeepDive = (spurId: string) => {
    setDeepDiveLanes((prev) => {
      const next = new Set(prev);
      if (next.has(spurId)) next.delete(spurId);
      else next.add(spurId);
      return next;
    });
    // Ensure lane is expanded when activating Deep Dive on it
    setCollapsedLanes((prev) => {
      if (!prev.has(spurId)) return prev;
      const next = new Set(prev);
      next.delete(spurId);
      return next;
    });
  };

  const toggleRseDeepDive = (rseId: string) => {
    setDeepDiveRses((prev) => {
      const next = new Set(prev);
      if (next.has(rseId)) next.delete(rseId);
      else next.add(rseId);
      return next;
    });
  };

  const hasAnyDeepDive =
    deepDiveLanes.size > 0 ||
    deepDiveRses.size > 0 ||
    expandedCards.size > 0 ||
    detailLevel === 3;

  const collapseAllDeepDives = () => {
    setDeepDiveLanes(new Set());
    setDeepDiveRses(new Set());
    setExpandedCards(new Set());
    onCollapseGlobalDeepDive?.();
  };

  const toggleGeneration = (genId: string) => {
    setCollapsedGenerations((prev) => {
      const next = new Set(prev);
      if (next.has(genId)) next.delete(genId);
      else next.add(genId);
      return next;
    });
  };

  const toggleCardExpanded = (nodeKey: string) => {
    setExpandedCards((prev) => {
      const next = new Set(prev);
      if (next.has(nodeKey)) next.delete(nodeKey);
      else next.add(nodeKey);
      return next;
    });
  };

  const toggleArrowCategory = (cat: EdgeCategory) => {
    setEnabledArrowTypes((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleFitToView = () => {
    const vp = viewportRef.current;
    if (!vp || contentSize.width === 0) return;
    const scaleX = (vp.clientWidth - 40) / contentSize.width;
    setZoom(Math.min(1, Math.max(MIN_ZOOM, Number(scaleX.toFixed(2)))));
    setPan({ x: 16, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((z + delta).toFixed(2)))));
    }
  };

  const handleMouseDownBg = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, select, input, table, [data-interactive-node]')) return;
    setIsPanning(true);
    panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };
  const handleMouseMoveBg = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isPanning || !panStartRef.current) return;
    setPan({
      x: panStartRef.current.panX + (e.clientX - panStartRef.current.x),
      y: panStartRef.current.panY + (e.clientY - panStartRef.current.y),
    });
  };
  const handleMouseUpBg = () => {
    setIsPanning(false);
    panStartRef.current = null;
  };

  const colWidthPx = detailLevel === 3 ? 316 : detailLevel === 2 ? 286 : 268;
  const gridTemplateColumns = `228px repeat(${visibleColumns.length}, ${colWidthPx}px)`;

  const getMediaPreview = (ev: RsePhaseEvent | undefined, rseId: string): string | undefined => {
    if (ev?.mediaRef && mediaMap[ev.mediaRef]?.dataUrl) return mediaMap[ev.mediaRef].dataUrl;
    if (ev && mediaMap[`event:${ev.eventId}`]?.dataUrl) return mediaMap[`event:${ev.eventId}`].dataUrl;
    if (mediaMap[`rse:${rseId}`]?.dataUrl) return mediaMap[`rse:${rseId}`].dataUrl;
    return undefined;
  };

  const expandableGenIds = generationGroups
    .filter((g) => g.versions.length > 1)
    .map((g) => g.generationId);
  const anyGenCollapsed = expandableGenIds.some((id) => collapsedGenerations.has(id));

  // Keep Stage 3 focus synced if user edits dataset while panel is open
  const syncedStage3Focus = useMemo<Stage3FocusContext | null>(() => {
    if (!stage3Focus) return null;
    const freshEvent =
      dataset.events.find((e) => e.eventId === stage3Focus.event.eventId) ?? stage3Focus.event;
    const freshRse = rseById.get(stage3Focus.rse.rseId) ?? stage3Focus.rse;
    const freshCauses = getCausesForEvent(freshEvent, dataset);
    const freshLearnings = getLearningsForEvent(freshEvent, dataset);
    const freshSteps = getStepsForEvent(freshEvent, dataset);
    const freshMicros = microByVerKey.get(`${freshRse.rseId}::${stage3Focus.version.versionKey}`) ?? [];
    return {
      ...stage3Focus,
      rse: freshRse,
      event: freshEvent,
      primaryStep: freshSteps[0],
      causes: freshCauses,
      learnings: freshLearnings,
      micros: freshMicros,
    };
  }, [stage3Focus, dataset, rseById, microByVerKey]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#F8FAFC] dark:bg-[#0B1120]">
      {/* Top Controls Bar: Flexible Arrow Mode (Fokus / Alle / Aus) + Type Filters + G_0–G_2 + Zoom */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
        {/* Left: 3-Way Arrow Mode Switcher + Category Filter Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Kausalpfeil-Anzeigemodus"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-800"
          >
            <button
              type="button"
              onClick={() => setArrowMode('focus')}
              title="Fokus-Modus (Standard): Pfeile nur für die gehoverte, aufgeklappte oder gewählte Karte anzeigen"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-colors ${
                arrowMode === 'focus'
                  ? 'bg-slate-900 text-white shadow-2xs dark:bg-blue-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Focus className="h-3 w-3" />
              <span>Fokus</span>
            </button>
            <button
              type="button"
              onClick={() => setArrowMode('all')}
              title="Alle kausalen Verbindungen aus Verbindungen_Pfeile anzeigen"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-colors ${
                arrowMode === 'all'
                  ? 'bg-slate-900 text-white shadow-2xs dark:bg-blue-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Eye className="h-3 w-3" />
              <span>Alle ({resolvedArrows.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setArrowMode('off')}
              title="Alle Kausalpfeile ausblenden (reine Kachel-/Register-Matrix)"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-colors ${
                arrowMode === 'off'
                  ? 'bg-slate-900 text-white shadow-2xs dark:bg-blue-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <EyeOff className="h-3 w-3" />
              <span>Aus</span>
            </button>
          </div>

          {arrowMode === 'all' &&
            EDGE_ORDER.map((cat) => {
              const st = EDGE_STYLES[cat];
              const active = enabledArrowTypes.includes(cat);
              const stroke = darkMode ? st.strokeDark : st.strokeLight;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleArrowCategory(cat)}
                  title={st.label}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-medium transition-opacity ${
                    active
                      ? 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      : 'border-slate-200 bg-slate-100 text-slate-400 opacity-50 dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <svg width="16" height="8" aria-hidden="true">
                    <line
                      x1="0"
                      y1="4"
                      x2="11"
                      y2="4"
                      stroke={stroke}
                      strokeWidth={Math.min(3, st.strokeWidth)}
                      strokeDasharray={st.dashArray}
                    />
                    <polygon points="10,1.5 16,4 10,6.5" fill={stroke} />
                  </svg>
                  <span>{st.shortLabel}</span>
                </button>
              );
            })}

          {arrowMode === 'focus' && (
            <span className="hidden xl:inline text-[11px] text-slate-500 dark:text-slate-400">
              Pfeile erscheinen beim Hovern oder Aufklappen einer Karte ({computedArrowPaths.length} aktiv)
            </span>
          )}
        </div>

        {/* Right: Edit Actions + Variation Bars Toggle + G_0–G_2 Collapse + Lane Collapse + Zoom */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isEdit && (
            <>
              <button
                type="button"
                onClick={() => onOpenModal({ kind: 'add-rse' })}
                className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>RSE</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenModal({ kind: 'upsert-arrow' })}
                className="inline-flex items-center gap-1 rounded-md bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-700"
              >
                <GitBranch className="h-3.5 w-3.5" />
                <span>+ Pfeil</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowVariationBars((p) => !p)}
            aria-pressed={showVariationBars}
            title="Gestapelte CV / AV / PV-Variationsbalken in den Spaltenköpfen ein-/ausblenden"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              showVariationBars
                ? 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <BarChart2 className="h-3 w-3" />
            <span>{formatVariationCode('CV', lang)}/AV/PV</span>
          </button>

          {expandableGenIds.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setCollapsedGenerations(anyGenCollapsed ? new Set() : new Set(expandableGenIds))
              }
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              title="Zwischen verdichteter Generationensicht (G₁–G₂) und vollständigen Entwicklungsgenerationen (Eₙ,ⱼ) umschalten"
            >
              {anyGenCollapsed ? 'Eₙ,ⱼ ausklappen' : 'Auf G₁–G₂ verdichten'}
            </button>
          )}

          {hasAnyDeepDive && (
            <button
              type="button"
              onClick={collapseAllDeepDives}
              title="Alle ausgeklappten Spuren-, RSE- und Karten-Deep-Dives wieder einklappen"
              className="inline-flex items-center gap-1 rounded-md border border-indigo-300 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200"
            >
              <Layers className="h-3 w-3" />
              <span>Deep Dives einklappen</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              setCollapsedLanes(collapsedLanes.size > 0 ? new Set() : new Set(dataset.lanes))
            }
            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {collapsedLanes.size > 0 ? 'Spuren ausklappen' : 'Spuren einklappen'}
          </button>

          {/* Zoom Controls */}
          <div className="inline-flex items-center rounded-md border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - 0.1).toFixed(2))))}
              aria-label="Herauszoomen"
              className="px-1.5 py-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[40px] text-center font-mono text-[10px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + 0.1).toFixed(2))))}
              aria-label="Hineinzoomen"
              className="px-1.5 py-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFitToView}
              title="An Fensterbreite anpassen"
              className="border-l border-slate-200 px-1.5 py-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(0.86);
                setPan({ x: 16, y: 0 });
              }}
              title="Zoom & Position zurücksetzen"
              className="border-l border-slate-200 px-1.5 py-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {onToggleTopMenu && (
            <button
              type="button"
              onClick={onToggleTopMenu}
              title={
                topMenuCollapsed
                  ? 'Oberes Menüband wieder einblenden'
                  : 'Oberes Menüband einklappen (nur Fokus & Zoom behalten)'
              }
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                topMenuCollapsed
                  ? 'border-blue-500 bg-blue-600 text-white hover:bg-blue-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {topMenuCollapsed ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>Menü</span>
                </>
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* FIXED STICKY GENERATION HEADER (stays visible on vertical scroll, syncs horizontally with zoom/pan/scrollLeft) */}
      <div
        style={{ height: Math.max(88, Math.ceil(headerHeight * zoom)) }}
        className="relative z-20 shrink-0 overflow-hidden border-b border-slate-300 bg-slate-100/80 shadow-xs dark:border-slate-700 dark:bg-slate-950/80"
      >
        <div
          ref={headerTrackRef}
          style={{
            transform: `translateX(${pan.x}px) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
          className="inline-block min-w-max will-change-transform"
        >
          <div
            ref={headerInnerRef}
            className="overflow-hidden border-x border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900"
          >
            {/* Overall System Top Frame: "Wasch- und Sortieranlage" */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-3.5 py-1.5 text-white dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center gap-2.5">
                <span className="rounded bg-blue-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-blue-300 ring-1 ring-blue-400/40">
                  Gesamtsystem
                </span>
                <span className="text-sm font-bold tracking-tight">{OVERALL_SYSTEM_NAME}</span>
                <span className="text-xs text-slate-400">
                  · Model of SGE (Albers et al. · G₁ → G₂)
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px] text-slate-300">
                <span>Waschanlage ({lanesByDomain.waschanlage.length} Spuren)</span>
                <span className="text-slate-600">|</span>
                <span>
                  Sortiermodul ({lanesByDomain.sortiermodul.length} Spuren · {dataset.rseList.length} RSE)
                </span>
              </div>
            </div>

            {/* Level 1: System Generations Band ("Development process of G_1" / "Development process of G_2") */}
            <div
              style={{ gridTemplateColumns }}
              className="grid border-b border-slate-200 bg-slate-100/95 dark:border-slate-800 dark:bg-slate-950/80"
            >
              <div className="flex flex-col justify-center border-r border-slate-200 px-3 py-1 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Systemgeneration
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  G₁ · G₂ (Eₙ,ⱼ)
                </span>
              </div>

              {generationGroups.map((grp) => {
                const isCollapsed =
                  collapsedGenerations.has(grp.generationId) && grp.versions.length > 1;
                const spanCols = isCollapsed ? 1 : grp.versions.length;
                const canCollapse = grp.versions.length > 1;
                const isRefGen = grp.generationId === 'G_1';

                return (
                  <div
                    key={grp.generationId}
                    style={{ gridColumn: `span ${spanCols} / span ${spanCols}` }}
                    className="flex items-center justify-between gap-2 border-r border-slate-200 px-3 py-1.5 last:border-r-0 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-bold shrink-0 ${
                          isRefGen
                            ? 'bg-slate-700 text-white'
                            : 'bg-slate-900 text-white dark:bg-blue-600'
                        }`}
                      >
                        <SgeIndexSpan code={grp.generationId} />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-bold text-slate-900 dark:text-white">
                          Development process of <SgeIndexSpan code={grp.generationId} /> ·{' '}
                          {grp.generationName}
                        </div>
                      </div>
                      {grp.milestoneLabel && (
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-900 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-200 shrink-0">
                          <Flag className="h-2.5 w-2.5" />
                          <SgeIndexSpan code={grp.milestoneLabel} />
                        </span>
                      )}
                    </div>

                    {canCollapse ? (
                      <button
                        type="button"
                        onClick={() => toggleGeneration(grp.generationId)}
                        className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 shrink-0"
                        title={
                          isCollapsed
                            ? `Entwicklungsgenerationen (${grp.versions.map((v) => v.engineeringGenId).join(', ')}) ausklappen`
                            : `Auf ${grp.generationId} verdichten`
                        }
                      >
                        {isCollapsed ? (
                          <>
                            <ChevronRight className="h-3 w-3" />
                            <span>{grp.versions.length} Eₙ,ⱼ</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3 w-3" />
                            <span>Verdichten</span>
                          </>
                        )}
                      </button>
                    ) : (
                      isRefGen && (
                        <span
                          title="Optionale GSD-Reviews (E₁,ⱼ) für Marvins Ergänzungen im Schema vorgesehen"
                          className="rounded border border-dashed border-slate-300 bg-white/80 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 shrink-0"
                        >
                          + E₁,ⱼ opt.
                        </span>
                      )
                    )}
                  </div>
                );
              })}
            </div>

            {/* Level 2: Subordinate Engineering Generations E_{n,j} + Optional Stacked CV/AV/PV Bar */}
            <div style={{ gridTemplateColumns }} className="grid items-stretch">
              <div className="flex flex-col justify-center border-r border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 dark:border-slate-800 dark:text-slate-200">
                <span>Teilsystem / RSE</span>
                <span className="text-[10px] font-normal text-slate-400">
                  Leere Zelle = reine {formatVariationCode('CV', lang)}
                </span>
              </div>

              {visibleColumns.map((col) => {
                const share = variationSharesByColId.get(col.colId) ?? {
                  cv: 0,
                  av: 0,
                  pv: 0,
                  rem: 0,
                  total: 1,
                };
                const cvPct = Math.round((share.cv / share.total) * 100);
                const avPct = Math.round((share.av / share.total) * 100);
                const pvPct = Math.round(((share.pv + share.rem) / share.total) * 100);

                return (
                  <div
                    key={col.colId}
                    className={`flex flex-col justify-between border-r border-slate-200 px-2.5 py-1.5 last:border-r-0 dark:border-slate-800 ${
                      col.isMilestone ? 'bg-amber-50/45 dark:bg-amber-950/20' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          <SgeIndexSpan code={col.labelTop} />
                        </span>
                        <div className="flex items-center gap-1 min-w-0">
                          {col.milestoneLabel && (
                            <span className="truncate rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                              <SgeIndexSpan code={col.milestoneLabel} />
                            </span>
                          )}
                          {isEdit && !col.isCondensedGen && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenModal({ kind: 'edit-version', version: col.primaryVersion })
                              }
                              title="Entwicklungsgeneration bearbeiten"
                              className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-800 shrink-0"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div
                        className="mt-0.5 truncate text-[10.5px] font-medium text-slate-500 dark:text-slate-400"
                        title={col.labelSub}
                      >
                        {col.labelSub}
                      </div>
                    </div>

                    {showVariationBars && (
                      <div className="mt-1.5">
                        <div
                          className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                          title={`${formatVariationCode('CV', lang)} ${cvPct}% · AV ${avPct}% · PV ${pvPct}%`}
                        >
                          {share.cv > 0 && (
                            <div
                              style={{
                                width: `${(share.cv / share.total) * 100}%`,
                                backgroundColor: VARIATION_MARKER_COLORS.CV.dot,
                              }}
                            />
                          )}
                          {share.av > 0 && (
                            <div
                              style={{
                                width: `${(share.av / share.total) * 100}%`,
                                backgroundColor: VARIATION_MARKER_COLORS.AV.dot,
                              }}
                            />
                          )}
                          {share.pv > 0 && (
                            <div
                              style={{
                                width: `${(share.pv / share.total) * 100}%`,
                                backgroundColor: VARIATION_MARKER_COLORS.PV.dot,
                              }}
                            />
                          )}
                          {share.rem > 0 && (
                            <div
                              style={{
                                width: `${(share.rem / share.total) * 100}%`,
                                backgroundColor: VARIATION_MARKER_COLORS.REM.dot,
                              }}
                            />
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between font-mono text-[9px] tabular-nums text-slate-500 dark:text-slate-400">
                          <span style={{ color: VARIATION_MARKER_COLORS.CV.dot }}>
                            {formatVariationCode('CV', lang)} {cvPct}%
                          </span>
                          <span style={{ color: VARIATION_MARKER_COLORS.AV.dot }}>AV {avPct}%</span>
                          <span style={{ color: VARIATION_MARKER_COLORS.PV.dot }}>PV {pvPct}%</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 2D Zoom/Pan Engineering Canvas */}
      <div
        ref={viewportRef}
        onScroll={syncStickyHeader}
        onWheel={handleWheel}
        onMouseDown={handleMouseDownBg}
        onMouseMove={handleMouseMoveBg}
        onMouseUp={handleMouseUpBg}
        onMouseLeave={() => {
          handleMouseUpBg();
          setTooltip(null);
        }}
        className={`engineering-grid-bg relative flex-1 overflow-auto ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          ref={contentRef}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
          className="relative inline-block min-w-max pb-28 pr-28"
        >
          {/* SVG Causal Arrow Overlay (BEHIND cards by default: z-[2] < card z-10) */}
          {arrowMode !== 'off' && computedArrowPaths.length > 0 && (
            <svg
              width={contentSize.width}
              height={contentSize.height}
              className="pointer-events-none absolute left-0 top-0 z-[2] overflow-visible"
            >
              <defs>
                {EDGE_ORDER.map((cat) => {
                  const st = EDGE_STYLES[cat];
                  const fill = darkMode ? st.strokeDark : st.strokeLight;
                  return (
                    <marker
                      key={cat}
                      id={`sge-arrow-${cat}`}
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

              {computedArrowPaths.map(({ resolved, path }) => {
                const { arrow } = resolved;
                const style = EDGE_STYLES[arrow.category];
                const stroke = darkMode ? style.strokeDark : style.strokeLight;
                const isSelected = selectedArrowId === arrow.id;
                const isHovered = hoveredArrowId === arrow.id;
                const isHighlighted = !activeArrowIds || activeArrowIds.has(arrow.id);
                const strokeW = isSelected
                  ? style.strokeWidth + 1.4
                  : isHovered
                    ? style.strokeWidth + 1
                    : style.strokeWidth;
                const firstCause =
                  arrow.causeIds.length > 0 ? causeById.get(arrow.causeIds[0]) : undefined;

                return (
                  <g
                    key={arrow.id}
                    className="pointer-events-auto cursor-pointer"
                    style={{ opacity: isHighlighted ? 0.92 : 0.14, transition: 'opacity 140ms' }}
                    onMouseEnter={(e) => {
                      setHoveredArrowId(arrow.id);
                      setTooltip({
                        x: e.clientX,
                        y: e.clientY,
                        badge: arrow.id,
                        title: `${resolved.fromRseId} (${resolved.fromLabel}) → ${resolved.toRseId} (${resolved.toLabel})`,
                        subtitle: arrow.arrowType,
                        rationale: arrow.rationale,
                        causeLabel: firstCause
                          ? `${firstCause.id}: ${firstCause.title}`
                          : arrow.causeIdRaw || undefined,
                      });
                    }}
                    onMouseMove={(e) =>
                      setTooltip((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : prev))
                    }
                    onMouseLeave={() => {
                      setHoveredArrowId(null);
                      setTooltip(null);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectArrow(arrow.id);
                    }}
                  >
                    <path d={path} fill="none" stroke="transparent" strokeWidth={14} />
                    <path
                      d={path}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={strokeW}
                      strokeDasharray={style.dashArray}
                      strokeLinecap="round"
                      markerEnd={`url(#sge-arrow-${arrow.category})`}
                    />
                  </g>
                );
              })}
            </svg>
          )}

          {/* SVG Foreground Layer (z-30): lifts ONLY the hovered or clicked arrow above all cards */}
          {arrowMode !== 'off' && (hoveredArrowId || selectedArrowId) && (
            <svg
              width={contentSize.width}
              height={contentSize.height}
              className="pointer-events-none absolute left-0 top-0 z-30 overflow-visible"
            >
              {computedArrowPaths
                .filter(
                  ({ resolved }) =>
                    resolved.arrow.id === hoveredArrowId || resolved.arrow.id === selectedArrowId
                )
                .map(({ resolved, path }) => {
                  const { arrow } = resolved;
                  const style = EDGE_STYLES[arrow.category];
                  const stroke = darkMode ? style.strokeDark : style.strokeLight;
                  const isSelected = selectedArrowId === arrow.id;
                  const strokeW = isSelected ? style.strokeWidth + 1.6 : style.strokeWidth + 1.2;

                  return (
                    <g key={`fg-${arrow.id}`}>
                      <path
                        d={path}
                        fill="none"
                        stroke={darkMode ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.92)'}
                        strokeWidth={strokeW + 3.5}
                        strokeLinecap="round"
                      />
                      <path
                        d={path}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={strokeW}
                        strokeDasharray={style.dashArray}
                        strokeLinecap="round"
                        markerEnd={`url(#sge-arrow-${arrow.category})`}
                      />
                    </g>
                  );
                })}
            </svg>
          )}

          {/* Y-AXIS: TWO-LEVEL SYSTEM HIERARCHY (Waschanlage & Sortiermodul) */}
          <div className="divide-y-2 divide-slate-300 rounded-b-xl border-x border-b border-slate-300 bg-white/95 dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900/95">
            {SYSTEM_DOMAINS.map((domain) => {
              const domainLanes = lanesByDomain[domain.id];
              const isDomainCollapsed = collapsedDomains.has(domain.id);
              const domainRseCount = domainLanes.reduce(
                (sum, lane) => sum + (visibleRseByLane.get(lane)?.length ?? 0),
                0
              );

              return (
                <div key={domain.id}>
                  {/* Level-1 Domain Collapsible Banner ("Waschanlage" / "Sortiermodul") */}
                  <div
                    style={{ gridTemplateColumns }}
                    className={`grid items-center border-b border-slate-200 dark:border-slate-800 ${
                      domain.id === 'waschanlage'
                        ? 'bg-sky-50/80 dark:bg-sky-950/30'
                        : 'bg-indigo-50/60 dark:bg-indigo-950/25'
                    }`}
                  >
                    <div className="col-span-full flex items-center justify-between gap-3 px-3 py-2">
                      <button
                        type="button"
                        onClick={() => toggleDomain(domain.id)}
                        className="flex items-center gap-2 text-left"
                      >
                        {isDomainCollapsed ? (
                          <ChevronRight className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                        )}
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-white ${
                            domain.id === 'waschanlage' ? 'bg-sky-700' : 'bg-indigo-700'
                          }`}
                        >
                          {domain.code}
                        </span>
                        <span className="text-xs font-extrabold tracking-tight text-slate-900 dark:text-white">
                          {domain.title}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          — {domain.subtitle}
                        </span>
                        <span className="rounded-full border border-slate-300/80 bg-white/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {domainLanes.length} Spuren · {domainRseCount} RSE
                        </span>
                      </button>

                      {isEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenModal({
                              kind: 'add-rse',
                              defaultSpur:
                                domain.id === 'waschanlage'
                                  ? domainLanes[0] || 'W1_Waschmodul'
                                  : domainLanes[0] || 'S1_Rahmen_Peripherie',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Plus className="h-3 w-3" />
                          <span>RSE in {domain.title}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Empty Waschanlage Placeholder when no W* lanes exist yet */}
                  {!isDomainCollapsed && domainLanes.length === 0 && (
                    <div className="flex items-center justify-between gap-3 bg-sky-50/25 px-5 py-3 text-xs text-slate-500 dark:bg-sky-950/10 dark:text-slate-400">
                      <span>
                        Bereich <strong>{domain.title}</strong> ({domain.subtitle}) ist im Datenmodell
                        und Excel-Template (<code>Systembereich = Waschanlage</code>, z. B.{' '}
                        <code>W1_Waschmodul</code>) vorgesehen. Importieren Sie entsprechende Spuren
                        oder legen Sie im Bearbeitungsmodus neue RSE an.
                      </span>
                      {isEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenModal({ kind: 'add-rse', defaultSpur: 'W1_Waschmodul' })
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-700"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Erstes Waschanlagen-RSE</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Lanes inside this Domain */}
                  {!isDomainCollapsed && domainLanes.length > 0 && (
                    <div className="divide-y divide-slate-300 dark:divide-slate-700">
                      {domainLanes.map((spurId) => {
                        const laneRses = visibleRseByLane.get(spurId) ?? [];
                        if (searchQuery.trim() && laneRses.length === 0) return null;

                        const isCollapsed = collapsedLanes.has(spurId);
                        const dash = dashboardBySpur.get(spurId);
                        const { code } = formatLaneCodeAndLabel(spurId);
                        const laneName = getLaneDisplayName(spurId, dash?.name);
                        const subSup = getLaneSubsystemSup(spurId);
                        const isLaneDeepDive = deepDiveLanes.has(spurId);
                        const laneDetailLevel: DetailLevel = isLaneDeepDive ? 3 : detailLevel;
                        const isLaneCompact = laneDetailLevel === 1;

                        return (
                          <div key={spurId}>
                            {/* Spur Swimlane Header Row */}
                            <div
                              style={{ gridTemplateColumns }}
                              className="grid items-center bg-slate-100/90 dark:bg-slate-800/80"
                            >
                              <div
                                className={`flex items-center justify-between gap-1 border-r border-slate-200 px-2.5 dark:border-slate-700 ${
                                  isLaneCompact ? 'py-1' : 'py-1.5'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleLane(spurId)}
                                  className="flex items-center gap-1.5 min-w-0 text-left"
                                >
                                  {isCollapsed ? (
                                    <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                  )}
                                  <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white dark:bg-slate-700 shrink-0">
                                    {code}
                                  </span>
                                  <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                                    {laneName}
                                  </span>
                                </button>

                                <div className="flex items-center gap-1 shrink-0">
                                  {/* Per-Lane Deep Dive Toggle */}
                                  <button
                                    type="button"
                                    onClick={() => toggleLaneDeepDive(spurId)}
                                    aria-pressed={isLaneDeepDive}
                                    title={
                                      isLaneDeepDive
                                        ? 'Deep Dive für diese Spur beenden'
                                        : 'Nur diese Spur in den Deep Dive ausklappen'
                                    }
                                    className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[9.5px] font-bold transition-colors ${
                                      isLaneDeepDive
                                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                                        : 'border-slate-300 bg-white text-slate-600 hover:border-indigo-400 hover:text-indigo-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                    }`}
                                  >
                                    <Layers className="h-2.5 w-2.5" />
                                    <span>DD</span>
                                  </button>

                                  {isEdit && dash && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenModal({ kind: 'edit-spur', spur: dash })}
                                      title="Spur bearbeiten"
                                      className="rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                                    >
                                      <Edit3 className="h-3 w-3" />
                                    </button>
                                  )}
                                  {isEdit && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenModal({ kind: 'add-rse', defaultSpur: spurId })
                                      }
                                      title={`Neues RSE in ${laneName} anlegen`}
                                      className="rounded bg-blue-600 p-0.5 text-white hover:bg-blue-700"
                                    >
                                      <Plus className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {visibleColumns.map((col) => {
                                if (!isCollapsed) {
                                  return (
                                    <div
                                      key={col.colId}
                                      className="border-r border-slate-200/60 px-2 py-1.5 last:border-r-0 dark:border-slate-700/60"
                                    />
                                  );
                                }

                                let devCount = 0;
                                for (const r of laneRses) {
                                  const hasActivity = col.versions.some((v) => {
                                    const ev = eventByVerKey.get(`${r.rseId}::${v.versionKey}`);
                                    return ev && ev.statusCode !== 'CV';
                                  });
                                  if (hasActivity) devCount++;
                                }

                                return (
                                  <div
                                    key={col.colId}
                                    data-node-key={`LANE::${spurId}::${col.colId}`}
                                    className="border-r border-slate-200/70 px-2 py-1.5 text-center last:border-r-0 dark:border-slate-700/70"
                                  >
                                    {devCount > 0 ? (
                                      <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700 shadow-2xs dark:bg-slate-900 dark:text-slate-200">
                                        <span>{devCount} Änderungen</span>
                                      </span>
                                    ) : (
                                      <span className="font-mono text-[10px] text-slate-400">·</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {/* Individual RSE Rows */}
                            {!isCollapsed && (
                              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                                {laneRses.map((rse) => {
                                  const isSelectedRow = selectedRseId === rse.rseId;
                                  const allRseEvents = eventsByRseId.get(rse.rseId) ?? [];
                                  const isRseDeepDive = deepDiveRses.has(rse.rseId);
                                  const rowDetailLevel: DetailLevel =
                                    isLaneDeepDive || isRseDeepDive ? 3 : detailLevel;
                                  const isRowCompact = rowDetailLevel === 1;

                                  return (
                                    <div
                                      key={rse.rseId}
                                      style={{ gridTemplateColumns }}
                                      className={`grid items-stretch transition-colors ${
                                        isSelectedRow
                                          ? 'bg-blue-50/40 dark:bg-blue-950/20'
                                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/25'
                                      }`}
                                    >
                                      {/* RSE Row Label */}
                                      <div
                                        className={`flex items-center justify-between gap-1 border-r border-slate-200 dark:border-slate-800 ${
                                          isRowCompact ? 'px-2.5 py-1' : 'px-3 py-2'
                                        }`}
                                      >
                                        <button
                                          type="button"
                                          data-interactive-node="true"
                                          onClick={() => onSelectRse(rse.rseId)}
                                          className="min-w-0 flex-1 text-left"
                                        >
                                          <div className="flex items-center gap-1.5">
                                            <span className="font-mono text-[11px] font-bold text-slate-900 dark:text-white">
                                              {rse.rseId}
                                            </span>
                                            {rse.currentKombiIds.map((kId) => (
                                              <span
                                                key={kId}
                                                style={{
                                                  backgroundColor: palette.KOMBI.bg,
                                                  borderColor: palette.KOMBI.border,
                                                  color: palette.KOMBI.text,
                                                }}
                                                className="rounded border px-1 py-0.2 font-mono text-[9px] font-bold"
                                              >
                                                {kId.replace('KOMBI-', 'K')}
                                              </span>
                                            ))}
                                          </div>
                                          <div
                                            className="mt-0.5 line-clamp-2 text-[11px] font-medium leading-tight text-slate-700 dark:text-slate-300"
                                            title={rse.name}
                                          >
                                            {rse.name}
                                          </div>
                                        </button>

                                        <div className="flex items-center gap-0.5 shrink-0">
                                          <button
                                            type="button"
                                            data-interactive-node="true"
                                            onClick={() => toggleRseDeepDive(rse.rseId)}
                                            aria-pressed={isRseDeepDive}
                                            title={
                                              isRseDeepDive
                                                ? `Deep Dive für ${rse.rseId} beenden`
                                                : `${rse.rseId} in den Deep Dive ausklappen`
                                            }
                                            className={`inline-flex items-center rounded border px-1 py-0.5 font-mono text-[8.5px] font-bold transition-colors ${
                                              isRseDeepDive
                                                ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                                                : 'border-slate-200 bg-white text-slate-500 hover:border-indigo-400 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                            }`}
                                          >
                                            DD
                                          </button>

                                          {isEdit && (
                                            <button
                                              type="button"
                                              data-interactive-node="true"
                                              onClick={() => onOpenModal({ kind: 'edit-rse', rse })}
                                              title={`RSE ${rse.rseId} bearbeiten`}
                                              className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 shrink-0"
                                            >
                                              <Edit3 className="h-3 w-3" />
                                            </button>
                                          )}
                                        </div>
                                      </div>

                                      {/* Version / Generation Cells: ZERO boxes for pure CV! */}
                                      {visibleColumns.map((col) => {
                                        const nodeKey = `${rse.rseId}::${col.colId}`;

                                        const colEvents = col.versions
                                          .map((v) => eventByVerKey.get(`${rse.rseId}::${v.versionKey}`))
                                          .filter(
                                            (e): e is RsePhaseEvent =>
                                              e !== undefined && e.statusCode !== 'CV'
                                          );

                                        const activeEv = colEvents[colEvents.length - 1] ?? null;

                                        // Pure CV or inactive -> CLEAN EMPTY CELL!
                                        if (!activeEv) {
                                          return (
                                            <div
                                              key={col.colId}
                                              className="group/cell relative flex items-center justify-center border-r border-slate-100 p-2 last:border-r-0 dark:border-slate-800/70"
                                            >
                                              <span
                                                data-node-key={nodeKey}
                                                title={
                                                  arrowConnectedNodeKeys.has(nodeKey)
                                                    ? `${rse.rseId} (${col.labelTop}): Carryover-Ankerpunkt eines Wirkpfeils`
                                                    : undefined
                                                }
                                                className={
                                                  arrowConnectedNodeKeys.has(nodeKey)
                                                    ? 'h-2.5 w-2.5 rounded-full border-2 border-slate-400 bg-white shadow-xs dark:border-slate-500 dark:bg-slate-900'
                                                    : 'pointer-events-none h-1 w-1'
                                                }
                                              />
                                              {isEdit && (
                                                <button
                                                  type="button"
                                                  data-interactive-node="true"
                                                  onClick={() =>
                                                    onOpenModal({
                                                      kind: 'upsert-event',
                                                      rseId: rse.rseId,
                                                      versionKey: col.primaryVersion.versionKey,
                                                    })
                                                  }
                                                  title={`Neuen Entwicklungsschritt (AV/PV) für ${rse.rseId} in ${col.labelTop} anlegen`}
                                                  className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 bg-white/95 px-2 py-1 text-[10px] font-semibold text-slate-500 opacity-0 transition-opacity hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 group-hover/cell:opacity-100 dark:border-slate-700 dark:bg-slate-900"
                                                >
                                                  <Plus className="h-3 w-3" />
                                                  <span>AV / PV</span>
                                                </button>
                                              )}
                                            </div>
                                          );
                                        }

                                        // Real development activity -> STAGE 1 / STAGE 2 COMPACT REGISTER-TAB CARD!
                                        const statusCode = activeEv.statusCode;
                                        const varKind = statusCodeToVariationKind(statusCode);
                                        const markerKey = statusCode === 'BASE' ? 'BASE' : varKind;
                                        const varMarker = VARIATION_MARKER_COLORS[markerKey];

                                        const linkedSteps = getStepsForEvent(activeEv, dataset);
                                        const primaryStep = linkedSteps[0];
                                        const lifecycle = deriveEventLifecycleStatus(
                                          activeEv,
                                          allRseEvents,
                                          primaryStep
                                        );
                                        const cardStyle = CARD_LIFECYCLE_STYLES[lifecycle];

                                        const linkedCauses = getCausesForEvent(activeEv, dataset);
                                        const linkedLearnings = getLearningsForEvent(activeEv, dataset);
                                        const micros = col.versions.flatMap(
                                          (v) => microByVerKey.get(`${rse.rseId}::${v.versionKey}`) ?? []
                                        );
                                        const eventPhotos = getEventMediaList(
                                          activeEv.eventId,
                                          activeEv.mediaRef,
                                          mediaMap
                                        );
                                        const previewImg = eventPhotos[0]?.dataUrl;
                                        const kombisAtNode = activeEv.kombiPartIds;
                                        const refCounts = countReferencesByVariation(activeEv.references);
                                        const rseTab = getRseTabCountsForEvent(activeEv, dataset);
                                        const outgoingPins = outgoingPinsByNodeKey.get(nodeKey) ?? [];
                                        const incomingArrow = primaryIncomingArrowByNodeKey.get(nodeKey);

                                        const isExpanded =
                                          expandedCards.has(nodeKey) || rowDetailLevel === 3;
                                        const activeSubTab = cardActiveTab[nodeKey] ?? 'causes';

                                        const cardTitle =
                                          primaryStep?.title ||
                                          activeEv.stateDescription ||
                                          rse.name;
                                        const sublineLeft =
                                          primaryStep?.stepType ||
                                          (incomingArrow
                                            ? EDGE_STYLES[incomingArrow.category].shortLabel
                                            : formatStatusCodeDisplay(statusCode, lang));
                                        const shortCodeId =
                                          primaryStep?.id ||
                                          activeEv.stepIds[0] ||
                                          activeEv.eventId;
                                        const sublineId =
                                          primaryStep?.detailBox ||
                                          primaryStep?.id ||
                                          activeEv.eventId;

                                        const matchesFilter =
                                          activeColorFilters.length === 0 ||
                                          activeColorFilters.some((g) =>
                                            g === 'KOMBI'
                                              ? kombisAtNode.length > 0 ||
                                                rse.currentKombiIds.length > 0
                                              : statusCodeToColorGroup(statusCode) === g
                                          );

                                        const verIdx = versionIndexByKey.get(
                                          col.primaryVersion.versionKey
                                        );
                                        const flapCount =
                                          linkedCauses.length > 0
                                            ? linkedCauses.length
                                            : Math.max(1, refCounts.total);

                                        const openStage3 = (causeIdx: number) => {
                                          setTooltip(null);
                                          setStage3Focus({
                                            nodeKey,
                                            rse,
                                            event: activeEv,
                                            version: col.primaryVersion,
                                            primaryStep,
                                            causes: linkedCauses,
                                            learnings: linkedLearnings,
                                            micros,
                                            activeIndex: causeIdx,
                                          });
                                        };

                                        return (
                                          <div
                                            key={col.colId}
                                            className={`group/cell relative flex flex-col justify-center border-r border-slate-100 last:border-r-0 dark:border-slate-800/70 ${
                                              isRowCompact ? 'px-2.5 py-1' : 'px-3 py-2'
                                            }`}
                                          >
                                            <div
                                              className={`relative ${
                                                !matchesFilter ? 'opacity-20 hover:opacity-85' : ''
                                              }`}
                                            >
                                              {/* CARD BODY (White background, rounded corners, status border color) */}
                                              <div
                                                data-node-key={nodeKey}
                                                data-interactive-node="true"
                                                role="button"
                                                tabIndex={0}
                                                onClick={() => onSelectRse(rse.rseId, verIdx)}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    onSelectRse(rse.rseId, verIdx);
                                                  }
                                                }}
                                                onMouseEnter={(e) => {
                                                  setHoveredNodeKey(nodeKey);
                                                  if (isExpanded) return;
                                                  const c0 = linkedCauses[0];
                                                  setTooltip({
                                                    x: e.clientX,
                                                    y: e.clientY,
                                                    badge: formatStatusCodeDisplay(statusCode, lang),
                                                    badgeSwatch: {
                                                      bg: varMarker.bg,
                                                      border: varMarker.border,
                                                      text: varMarker.text,
                                                      dashed: cardStyle.dashed,
                                                    },
                                                    title: `${rse.rseId} · ${cardTitle}`,
                                                    subtitle: `${formatSgeCodeUnicode(col.labelTop)} · ${laneName} (${activeEv.eventId})`,
                                                    description:
                                                      activeEv.stateDescription || rse.functionSummary,
                                                    rationale: activeEv.rationale || undefined,
                                                    causeLabel: c0
                                                      ? `${c0.id}: ${c0.title}`
                                                      : undefined,
                                                  });
                                                }}
                                                onMouseMove={(e) =>
                                                  setTooltip((prev) =>
                                                    prev
                                                      ? { ...prev, x: e.clientX, y: e.clientY }
                                                      : prev
                                                  )
                                                }
                                                onMouseLeave={() => {
                                                  setHoveredNodeKey(null);
                                                  setTooltip(null);
                                                }}
                                                style={{
                                                  borderColor: cardStyle.border,
                                                  borderStyle: cardStyle.dashed ? 'dashed' : 'solid',
                                                }}
                                                className={`relative z-10 rounded-xl border-[1.75px] bg-white text-left shadow-xs transition-all dark:bg-slate-900 ${
                                                  isRowCompact ? 'px-2 py-1' : 'px-2.5 py-2'
                                                } ${
                                                  hoveredNodeKey === nodeKey ||
                                                  stage3Focus?.nodeKey === nodeKey
                                                    ? 'ring-2 ring-slate-900/80 ring-offset-1 dark:ring-white'
                                                    : 'hover:shadow-md'
                                                }`}
                                              >
                                                {/* LEFT CARD EDGE: Subtle colored variation dot */}
                                                <span
                                                  title={`${activeEv.variationType} (${formatStatusCodeDisplay(statusCode, lang)})`}
                                                  style={{ backgroundColor: varMarker.dot }}
                                                  className="pointer-events-none absolute -left-[6px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full ring-2 ring-white dark:ring-slate-900"
                                                />

                                                {/* RIGHT CARD EDGE: Colored connector pins for outgoing causal arrows */}
                                                {outgoingPins.length > 0 && (
                                                  <div className="pointer-events-none absolute -right-[5px] top-1/2 flex -translate-y-1/2 flex-col gap-1">
                                                    {outgoingPins.slice(0, 3).map((cat) => (
                                                      <span
                                                        key={cat}
                                                        title={EDGE_STYLES[cat].shortLabel}
                                                        style={{
                                                          backgroundColor: darkMode
                                                            ? EDGE_STYLES[cat].strokeDark
                                                            : EDGE_STYLES[cat].strokeLight,
                                                        }}
                                                        className="h-2 w-2 rounded-full ring-2 ring-white dark:ring-slate-900"
                                                      />
                                                    ))}
                                                  </div>
                                                )}

                                                {/* COMPACT MODE (Stufe 1): Ultra-slim layout — NO header row, NO footer row, just short ID (E01) + title */}
                                                {isRowCompact ? (
                                                  <div className="flex items-start justify-between gap-1.5">
                                                    <div className="min-w-0 flex-1">
                                                      <h4
                                                        className="line-clamp-2 text-[11px] font-bold leading-tight text-slate-900 dark:text-white"
                                                        title={cardTitle}
                                                      >
                                                        <span className="mr-1 inline-block rounded bg-slate-100 px-1 py-[0.5px] align-baseline font-mono text-[9px] font-extrabold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                                                          {shortCodeId}
                                                        </span>
                                                        {cardTitle}
                                                      </h4>
                                                    </div>

                                                    <div className="flex items-center gap-0.5 shrink-0 pt-[1px]">
                                                      {micros.length > 0 && (
                                                        <span
                                                          title={`${micros.length} Mikro-Iterationen`}
                                                          className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-1 py-[1px] font-mono text-[8.5px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                                        >
                                                          <FlaskConical className="h-2.5 w-2.5 text-blue-600 dark:text-blue-400" />
                                                          {micros.length}
                                                        </span>
                                                      )}
                                                      {isEdit && (
                                                        <>
                                                          <button
                                                            type="button"
                                                            onClick={(e) => {
                                                              e.stopPropagation();
                                                              setQuickPhotoEventId(activeEv.eventId);
                                                              quickPhotoInputRef.current?.click();
                                                            }}
                                                            title={`Foto zu ${shortCodeId} hinzufügen (zuschneiden & drehen)`}
                                                            className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                          >
                                                            <Camera className="h-2.5 w-2.5" />
                                                          </button>
                                                          <button
                                                            type="button"
                                                            onClick={(e) => {
                                                              e.stopPropagation();
                                                              onOpenModal({
                                                                kind: 'upsert-event',
                                                                rseId: rse.rseId,
                                                                versionKey:
                                                                  col.primaryVersion.versionKey,
                                                                existing: activeEv,
                                                              });
                                                            }}
                                                            title="Schritt / Soll-Ist bearbeiten"
                                                            className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                          >
                                                            <Edit3 className="h-2.5 w-2.5" />
                                                          </button>
                                                        </>
                                                      )}
                                                    </div>
                                                  </div>
                                                ) : (
                                                  <>
                                                    {/* STANDARD & DEEP DIVE (Stufe 2 & 3): Full Header Row + Title + Subline */}
                                                    <div className="flex items-center justify-between gap-1">
                                                      <div className="flex flex-wrap items-center gap-1 min-w-0">
                                                        <span className="inline-flex items-baseline gap-1 text-[10.5px] font-bold text-slate-900 dark:text-slate-100">
                                                          <SgeIndexSpan
                                                            code={col.labelTop}
                                                            sup={subSup}
                                                          />
                                                          <span className="max-w-[70px] truncate font-sans text-[9.5px] font-medium text-slate-500 dark:text-slate-400">
                                                            {laneName}
                                                          </span>
                                                        </span>

                                                        {isEdit ? (
                                                          <select
                                                            value={statusCode}
                                                            onClick={(e) => e.stopPropagation()}
                                                            onChange={(e) =>
                                                              onQuickStatusChange(
                                                                rse.rseId,
                                                                col.primaryVersion.versionKey,
                                                                e.target.value as StatusCode
                                                              )
                                                            }
                                                            className="rounded border border-slate-300 bg-slate-50 px-1 py-0.2 font-mono text-[9px] font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                                          >
                                                            {ALL_STATUS_CODES.map((c) => (
                                                              <option key={c} value={c}>
                                                                {formatStatusCodeDisplay(c, lang)}
                                                              </option>
                                                            ))}
                                                          </select>
                                                        ) : (
                                                          <span
                                                            style={{
                                                              backgroundColor: cardStyle.pillBg,
                                                              color: cardStyle.pillText,
                                                              borderColor: cardStyle.pillBorder,
                                                            }}
                                                            className="rounded-full border px-1.5 py-[1px] font-mono text-[8.5px] font-extrabold tracking-wide"
                                                          >
                                                            {cardStyle.label}
                                                          </span>
                                                        )}

                                                        {linkedLearnings.slice(0, 2).map((l) => (
                                                          <span
                                                            key={l.id}
                                                            title={`${l.id}: ${l.title}`}
                                                            className="rounded bg-indigo-50 px-1 py-[1px] font-mono text-[8.5px] font-bold text-indigo-700 ring-1 ring-indigo-200/80 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800"
                                                          >
                                                            {l.id}
                                                          </span>
                                                        ))}
                                                      </div>

                                                      <div className="flex items-center gap-1 shrink-0">
                                                        {micros.length > 0 && (
                                                          <span
                                                            title={`${micros.length} Experimente / Mikro-Iterationen`}
                                                            className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                                          >
                                                            <FlaskConical className="h-2.5 w-2.5 text-blue-600 dark:text-blue-400" />
                                                            <span>{micros.length}</span>
                                                          </span>
                                                        )}
                                                        {eventPhotos.length > 0 && (
                                                          <span
                                                            title={`${eventPhotos.length} Foto(s) (im Deep Dive sichtbar)`}
                                                            className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1 py-0.5 font-mono text-[9px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                          >
                                                            <Camera className="h-2.5 w-2.5" />
                                                            {eventPhotos.length}
                                                          </span>
                                                        )}
                                                        {isEdit && (
                                                          <>
                                                            <button
                                                              type="button"
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                setQuickPhotoEventId(activeEv.eventId);
                                                                quickPhotoInputRef.current?.click();
                                                              }}
                                                              title={`Foto zu ${shortCodeId} hinzufügen (zuschneiden & drehen)`}
                                                              className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                            >
                                                              <Camera className="h-2.5 w-2.5" />
                                                            </button>
                                                            <button
                                                              type="button"
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                onOpenModal({
                                                                  kind: 'upsert-event',
                                                                  rseId: rse.rseId,
                                                                  versionKey:
                                                                    col.primaryVersion.versionKey,
                                                                  existing: activeEv,
                                                                });
                                                              }}
                                                              title="Schritt / Soll-Ist bearbeiten"
                                                              className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                            >
                                                              <Plus className="h-2.5 w-2.5" />
                                                            </button>
                                                          </>
                                                        )}
                                                      </div>
                                                    </div>

                                                    {/* TITLE AREA: 2-line concise title + subline */}
                                                    <div className="mt-1.5">
                                                      <h4
                                                        className="line-clamp-2 text-[11.5px] font-bold leading-snug text-slate-900 dark:text-white"
                                                        title={cardTitle}
                                                      >
                                                        {cardTitle}
                                                      </h4>
                                                      <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                                                        <span className="truncate">
                                                          {sublineLeft} ·{' '}
                                                          <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                                                            {sublineId}
                                                          </span>
                                                        </span>
                                                        {kombisAtNode.length > 0 && (
                                                          <span
                                                            style={{
                                                              backgroundColor: palette.KOMBI.bg,
                                                              borderColor: palette.KOMBI.border,
                                                              color: palette.KOMBI.text,
                                                            }}
                                                            title={kombisAtNode.join(', ')}
                                                            className="inline-flex items-center gap-0.5 rounded border px-1 py-0.2 font-mono text-[8.5px] font-bold shrink-0"
                                                          >
                                                            <Link2 className="h-2 w-2" />
                                                            {kombisAtNode[0].replace('KOMBI-', 'K')}
                                                          </span>
                                                        )}
                                                      </div>
                                                    </div>

                                                    {/* Stufe 2 & 3 (Standard / Deep Dive): Zustandsbeschreibung, Begründung & Soll-/Ist-Kennwert (Fotos NUR im Deep Dive!) */}
                                                    <div className="mt-1.5 space-y-1.5 border-t border-slate-100 pt-1.5 dark:border-slate-800">
                                                      {(() => {
                                                        const descText =
                                                          activeEv.stateDescription &&
                                                          activeEv.stateDescription !== cardTitle
                                                            ? activeEv.stateDescription
                                                            : activeEv.rationale ||
                                                              rse.functionSummary;
                                                        if (!descText) return null;
                                                        return (
                                                          <p className="line-clamp-2 text-[10.5px] leading-snug text-slate-600 dark:text-slate-300">
                                                            {descText}
                                                          </p>
                                                        );
                                                      })()}

                                                      {activeEv.rationale &&
                                                        activeEv.stateDescription &&
                                                        activeEv.stateDescription !== cardTitle && (
                                                          <p className="line-clamp-1 text-[10px] italic text-slate-500 dark:text-slate-400">
                                                            Begründung: {activeEv.rationale}
                                                          </p>
                                                        )}

                                                      {(activeEv.plannedValue ||
                                                        activeEv.actualValue) && (
                                                        <div className="flex items-center justify-between gap-1 rounded-md bg-slate-50 px-1.5 py-0.5 font-mono text-[9.5px] text-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
                                                          <span className="truncate font-sans font-medium text-slate-500">
                                                            {activeEv.metricLabel || 'Kennwert'}
                                                          </span>
                                                          <span className="shrink-0 font-bold">
                                                            Soll {activeEv.plannedValue || '—'} →
                                                            Ist {activeEv.actualValue || '—'}{' '}
                                                            {activeEv.metricUnit || ''}
                                                          </span>
                                                        </div>
                                                      )}
                                                    </div>
                                                  </>
                                                )}

                                                {/* DEEP DIVE ONLY: Multi-Foto-Karussell (1 Foto + < 1 / N > Pfeile) */}
                                                {rowDetailLevel === 3 &&
                                                  (eventPhotos.length > 0 || isEdit) && (
                                                    <div className="mt-2">
                                                      <EventMediaCarousel
                                                        eventId={activeEv.eventId}
                                                        mediaRef={activeEv.mediaRef}
                                                        title={`${rse.rseId} (${formatSgeCodeUnicode(col.labelTop)}) – ${cardTitle}`}
                                                        mediaMap={mediaMap}
                                                        appMode={appMode}
                                                        compact
                                                        onUploadFile={onUploadMedia}
                                                        onUpdateCaption={onUpdateMediaCaption}
                                                        onDelete={onDeleteMedia}
                                                        onOpenLightbox={onOpenLightbox}
                                                      />
                                                    </div>
                                                  )}

                                                {/* STAGE 2: EXPANDED CARD BODY (Dashed divider, numbered Causes/Tests/Findings OR Reference Table) */}
                                                {isExpanded && (
                                                  <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="mt-2.5 border-t border-dashed border-slate-300 pt-2 dark:border-slate-700"
                                                  >
                                                    {/* Mini Tab Switcher: Ursachen/Befunde vs Referenzen */}
                                                    <div className="flex items-center justify-between gap-1">
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          setCardActiveTab((prev) => ({
                                                            ...prev,
                                                            [nodeKey]: 'causes',
                                                          }))
                                                        }
                                                        className={`text-[9px] font-extrabold uppercase tracking-wider transition-colors ${
                                                          activeSubTab === 'causes'
                                                            ? 'text-slate-800 dark:text-white'
                                                            : 'text-slate-400 hover:text-slate-600'
                                                        }`}
                                                      >
                                                        Verknüpfte Ursachen, Tests & Befunde ·{' '}
                                                        {linkedCauses.length}
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          setCardActiveTab((prev) => ({
                                                            ...prev,
                                                            [nodeKey]:
                                                              activeSubTab === 'refs'
                                                                ? 'causes'
                                                                : 'refs',
                                                          }))
                                                        }
                                                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold transition-colors shrink-0 ${
                                                          activeSubTab === 'refs'
                                                            ? 'bg-slate-900 text-white dark:bg-blue-600'
                                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                                                        }`}
                                                      >
                                                        Ref ({refCounts.total})
                                                      </button>
                                                    </div>

                                                    {activeSubTab === 'refs' ? (
                                                      <div className="mt-1.5">
                                                        <ReferenceBarAndTable
                                                          eventId={activeEv.eventId}
                                                          references={activeEv.references}
                                                          rseList={dataset.rseList}
                                                          appMode={appMode}
                                                          lang={lang}
                                                          defaultExpanded
                                                          onAddReference={onAddEventReference}
                                                          onUpdateReference={onUpdateEventReference}
                                                          onDeleteReference={onDeleteEventReference}
                                                          onSelectRse={(targetId) =>
                                                            onSelectRse(targetId)
                                                          }
                                                        />
                                                      </div>
                                                    ) : (
                                                      <div className="mt-1.5 space-y-1">
                                                        {linkedCauses.length > 0 ? (
                                                          linkedCauses.map((cause, idx) => (
                                                            <button
                                                              key={cause.id}
                                                              type="button"
                                                              onClick={() => openStage3(idx)}
                                                              className="group/item flex w-full items-center gap-2 rounded-lg border border-slate-200/90 bg-slate-50/80 px-2 py-1.5 text-left transition-all hover:border-blue-400 hover:bg-blue-50/50 dark:border-slate-700/80 dark:bg-slate-800/70 dark:hover:border-blue-500"
                                                            >
                                                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white font-mono text-[10px] font-extrabold text-slate-700 ring-1 ring-slate-300 group-hover/item:bg-blue-600 group-hover/item:text-white group-hover/item:ring-blue-600 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-600">
                                                                {idx + 1}
                                                              </span>
                                                              <div className="min-w-0 flex-1">
                                                                <div className="truncate text-[9px] font-semibold text-slate-500 dark:text-slate-400">
                                                                  {cause.category || 'Befund'}
                                                                  {cause.triggeredStepId
                                                                    ? ` · Ausgelöster Schritt ${cause.triggeredStepId}`
                                                                    : ''}
                                                                </div>
                                                                <div className="line-clamp-1 text-[10.5px] font-bold text-slate-800 dark:text-slate-100">
                                                                  {cause.title}
                                                                </div>
                                                                {cause.learnings.length > 0 && (
                                                                  <div className="mt-0.5 flex flex-wrap gap-1">
                                                                    {cause.learnings.map((lid) => (
                                                                      <span
                                                                        key={lid}
                                                                        className="rounded bg-indigo-100/80 px-1 py-0.2 font-mono text-[8.5px] font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
                                                                      >
                                                                        {lid}
                                                                      </span>
                                                                    ))}
                                                                  </div>
                                                                )}
                                                              </div>
                                                              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-hover/item:translate-x-0.5 group-hover/item:text-blue-600" />
                                                            </button>
                                                          ))
                                                        ) : (
                                                          <button
                                                            type="button"
                                                            onClick={() => openStage3(0)}
                                                            className="group/item flex w-full items-center gap-2 rounded-lg border border-slate-200/90 bg-slate-50/80 px-2 py-1.5 text-left transition-all hover:border-blue-400 hover:bg-blue-50/50 dark:border-slate-700/80 dark:bg-slate-800/70"
                                                          >
                                                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white font-mono text-[10px] font-extrabold text-slate-700 ring-1 ring-slate-300 dark:bg-slate-900 dark:text-slate-200">
                                                              1
                                                            </span>
                                                            <div className="min-w-0 flex-1">
                                                              <div className="text-[9px] font-semibold text-slate-500">
                                                                Dokumentierter Entwicklungsschritt ·{' '}
                                                                {activeEv.eventId}
                                                              </div>
                                                              <div className="truncate text-[10.5px] font-bold text-slate-800 dark:text-slate-100">
                                                                {activeEv.rationale ||
                                                                  activeEv.stateDescription ||
                                                                  'Detailansicht öffnen'}
                                                              </div>
                                                            </div>
                                                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover/item:text-blue-600" />
                                                          </button>
                                                        )}

                                                        {isEdit && (
                                                          <button
                                                            type="button"
                                                            onClick={() =>
                                                              onOpenModal({
                                                                kind: 'upsert-cause',
                                                                attachToEventId: activeEv.eventId,
                                                              })
                                                            }
                                                            className="mt-1 inline-flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-amber-300 bg-amber-50/60 py-1 text-[10px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300"
                                                          >
                                                            <Plus className="h-3 w-3" />
                                                            <span>Ursache / Befund verknüpfen</span>
                                                          </button>
                                                        )}
                                                      </div>
                                                    )}
                                                  </div>
                                                )}
                                              </div>

                                              {/* DETACHED REGISTER-TABS DIRECTLY DOCKED BELOW CARD BODY */}
                                              <div
                                                data-interactive-node="true"
                                                onClick={(e) => e.stopPropagation()}
                                                className="relative z-0 -mt-[2px] flex items-start justify-between gap-1 px-1.5"
                                              >
                                                {/* LEFT TAB: RSE Register-Tab (N RSE | +added | ×removed) */}
                                                <div
                                                  title={`${rseTab.totalRse} betroffene RSE${rseTab.addedCount ? `, +${rseTab.addedCount} neu` : ''}${rseTab.removedCount ? `, ×${rseTab.removedCount} entfallen` : ''}`}
                                                  className="inline-flex items-center gap-1 rounded-b-md border border-t-0 border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-700 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                                >
                                                  <span>{rseTab.totalRse} RSE</span>
                                                  {rseTab.addedCount > 0 && (
                                                    <span className="border-l border-slate-300 pl-1 text-emerald-700 dark:border-slate-600 dark:text-emerald-400">
                                                      +{rseTab.addedCount}
                                                    </span>
                                                  )}
                                                  {rseTab.removedCount > 0 && (
                                                    <span className="border-l border-slate-300 pl-1 text-red-600 dark:border-slate-600 dark:text-red-400">
                                                      ×{rseTab.removedCount}
                                                    </span>
                                                  )}
                                                </div>

                                                {/* CENTER TABS: Three compact individual variation register tabs (CV, AV, PV) */}
                                                <div className="flex items-center gap-0.5">
                                                  {(
                                                    [
                                                      { kind: 'CV' as const, count: refCounts.CV },
                                                      { kind: 'AV' as const, count: refCounts.AV },
                                                      { kind: 'PV' as const, count: refCounts.PV },
                                                    ]
                                                  ).map(({ kind, count }) => {
                                                    const vc = VARIATION_MARKER_COLORS[kind];
                                                    const hasVal = count > 0;
                                                    return (
                                                      <button
                                                        key={kind}
                                                        type="button"
                                                        onClick={() => {
                                                          setExpandedCards((prev) =>
                                                            new Set(prev).add(nodeKey)
                                                          );
                                                          setCardActiveTab((prev) => ({
                                                            ...prev,
                                                            [nodeKey]: 'refs',
                                                          }));
                                                        }}
                                                        title={`${formatVariationCode(kind, lang)}: ${count} Referenz(en) – klicken für Referenztabelle`}
                                                        style={
                                                          hasVal
                                                            ? {
                                                                backgroundColor: vc.bg,
                                                                borderColor: vc.border,
                                                                color: vc.text,
                                                              }
                                                            : undefined
                                                        }
                                                        className={`rounded-b-md border border-t-0 px-1.5 py-0.5 font-mono text-[9px] font-bold leading-none transition-opacity ${
                                                          hasVal
                                                            ? 'opacity-100'
                                                            : 'border-slate-200 bg-white text-slate-400 opacity-70 dark:border-slate-700 dark:bg-slate-900'
                                                        }`}
                                                      >
                                                        {formatVariationCode(kind, lang)} {count}
                                                      </button>
                                                    );
                                                  })}
                                                </div>

                                                {/* RIGHT FLAP: Status-colored Expand Flap ([Layers] N ▾ / ▴) */}
                                                <button
                                                  type="button"
                                                  onClick={() => toggleCardExpanded(nodeKey)}
                                                  aria-expanded={isExpanded}
                                                  style={{
                                                    backgroundColor: cardStyle.tabBg,
                                                    color: cardStyle.tabText,
                                                  }}
                                                  title={
                                                    isExpanded
                                                      ? 'Karte einklappen (Stufe 1)'
                                                      : 'Ursachen, Tests, Befunde & Referenzen aufklappen (Stufe 2)'
                                                  }
                                                  className="inline-flex items-center gap-0.5 rounded-b-md px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold shadow-xs transition-all hover:brightness-110 shrink-0"
                                                >
                                                  <Layers className="h-2.5 w-2.5" />
                                                  <span className="tabular-nums">{flapCount}</span>
                                                  {isExpanded ? (
                                                    <ChevronUp className="h-2.5 w-2.5" />
                                                  ) : (
                                                    <ChevronDown className="h-2.5 w-2.5" />
                                                  )}
                                                </button>
                                              </div>
                                            </div>

                                            {/* Hover Gap Handle in Edit Mode: Quick Add Causal Arrow */}
                                            {isEdit && (
                                              <button
                                                type="button"
                                                data-interactive-node="true"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  onOpenModal({
                                                    kind: 'upsert-arrow',
                                                    defaultFromRse: rse.rseId,
                                                    defaultFromVer: col.primaryVersion.versionKey,
                                                  });
                                                }}
                                                title="Kausalpfeil ab diesem Entwicklungsschritt hinzufügen"
                                                className="absolute -right-2.5 top-1/2 z-30 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border border-violet-400 bg-white text-violet-700 opacity-0 shadow transition-opacity hover:bg-violet-600 hover:text-white group-hover/cell:opacity-100"
                                              >
                                                <Plus className="h-3 w-3" />
                                              </button>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Stage 3: Focused Side Detail Panel with Dimmed Backdrop */}
      {syncedStage3Focus && (
        <SgeStage3DetailPanel
          focus={syncedStage3Focus}
          appMode={appMode}
          lang={lang}
          mediaMap={mediaMap}
          onChangeIndex={(nextIdx) =>
            setStage3Focus((prev) => (prev ? { ...prev, activeIndex: nextIdx } : prev))
          }
          onClose={() => setStage3Focus(null)}
          onOpenFullRseDrawer={(rseId) => onSelectRse(rseId)}
          onOpenModal={onOpenModal}
          onUploadMedia={onUploadMedia}
          onUpdateMediaCaption={onUpdateMediaCaption}
          onDeleteMedia={onDeleteMedia}
          onOpenLightbox={onOpenLightbox}
        />
      )}

      {/* Quick Photo Upload Input + Crop/Rotate Modal for individual steps in Edit Mode */}
      {isEdit && (
        <input
          ref={quickPhotoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && quickPhotoEventId && file.type.match(/^image\/(png|jpeg|jpg|webp)$/i)) {
              setPendingQuickCrop({ eventId: quickPhotoEventId, file });
            }
            e.target.value = '';
          }}
        />
      )}

      <ImageCropModal
        file={pendingQuickCrop?.file ?? null}
        onCancel={() => {
          setPendingQuickCrop(null);
          setQuickPhotoEventId(null);
        }}
        onConfirm={(croppedFile) => {
          if (pendingQuickCrop) {
            const nextKey = getNextEventMediaRefKey(pendingQuickCrop.eventId, mediaMap);
            onUploadMedia(nextKey, croppedFile);
          }
          setPendingQuickCrop(null);
          setQuickPhotoEventId(null);
        }}
      />

      <HoverTooltip data={tooltip} />
    </div>
  );
};
