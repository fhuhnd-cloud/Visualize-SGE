import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Camera,
  ChevronDown,
  ChevronRight,
  Edit3,
  FlaskConical,
  GitBranch,
  Layers,
  Lightbulb,
  Link2,
  Minimize2,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppMode,
  ArrowDisplayMode,
  ColorMode,
  ConnectionArrow,
  CustomPalette,
  DetailLevel,
  DrawerDisplayMode,
  DrawerFocusSection,
  EdgeCategory,
  FocusDetailMode,
  LabelDisplayMode,
  MediaAttachment,
  NomenclatureLang,
  PhaseVersionConfig,
  RsePhaseEvent,
  RseReferenceLink,
  SgeDataset,
  SgeVariationFilterGroup,
  SgeVariationKind,
  StatusCode,
  StatusColorGroup,
  SystemDomainId,
} from '../types/sge';
import {
  computeColumnPerspectiveShares,
  computeRseStatesAtVersion,
  countEventIsemCategories,
  countReferencesByVariation,
  getCausalNodeKeys,
  getCausesForEvent,
  getLearningsForEvent,
  getRseTabCountsForEvent,
  getStepsForEvent,
  groupVersionsByGeneration,
  isEventFinalState,
  isSpecialCvTile,
} from '../utils/sgeAnalytics';
import {
  ALL_EDGE_CATEGORIES,
  ALL_STATUS_CODES,
  CAUSAL_EDGE_CATEGORIES,
  EDGE_STYLES,
  FLOW_EDGE_CATEGORIES,
  VARIATION_MARKER_COLORS,
  buildKombiColorMap,
  buildKombiOutlineBoxShadow,
  computeArrowGeometry,
  formatLaneCodeAndLabel,
  formatSgeCodeUnicode,
  formatStatusCodeDisplay,
  formatVariationCode,
  getCardBorderStyle,
  getEdgeStyle,
  getIsemLegendItems,
  getKombiColor,
  getLaneDisplayName,
  getModelSgeLegendItems,
  getOverallSystemName,
  getPerspectiveMarker,
  getSwatchForStatus,
  getSystemDomains,
  makeCompactHeadline,
  normalizeSgeCodeKey,
  resolveLaneSystemDomain,
  statusCodeToColorGroup,
  statusCodeToSgeFilterGroup,
  stripRsePrefix,
  stripVersionPrefix,
} from '../utils/sgeVisualConfig';
import { getLifecycleLabel, tr } from '../utils/i18n';
import { CompactBarLegend } from './CompactBarLegend';
import {
  DirectConnectionsStage,
  FocusConnectionItem,
  FocusNodeDescriptor,
} from './DirectConnectionsStage';
import { ModalState } from './EntityEditModals';
import { EventMediaCarousel } from './EventMediaCarousel';
import { HoverTooltip, HoverTooltipData } from './HoverTooltip';
import { ImageCropModal } from './ImageCropModal';
import { LightboxPayload } from './LightboxModal';
import { ScrollToTopButton } from './ScrollToTopButton';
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
  colorMode: ColorMode;
  onChangeColorMode: (mode: ColorMode) => void;
  labelMode: LabelDisplayMode;
  tileNumberByNodeKey: Map<string, number>;
  showPhotos: boolean;
  onToggleShowPhotos: () => void;
  showMinimalColors: boolean;
  showKombiLines: boolean;
  columnWidthScale?: number;
  initialTopAnchorRseId?: string | null;
  onTopAnchorRseChange?: (rseId: string | null) => void;
  drawerDisplayMode: DrawerDisplayMode;
  focusDetailMode?: FocusDetailMode;
  selectedVersionKey?: string;
  onClearSelection?: () => void;
  arrowMode: ArrowDisplayMode;
  onChangeArrowMode: (mode: ArrowDisplayMode) => void;
  filtersOpen: boolean;
  filtersOpenNonce: number;
  onCloseAllFilters: () => void;
  onActiveArrowFilterCountChange: (count: number) => void;
  showCvCards: boolean;
  showLaneSummary: boolean;
  showVariationBars: boolean;
  toggleAllLanesSignal: { action: 'collapse' | 'expand'; nonce: number } | null;
  onAllLanesCollapsedChange: (collapsed: boolean) => void;
  collapseDeepDivesNonce: number;
  onHasAnyDeepDiveChange: (hasAny: boolean) => void;
  zoom: number;
  isFitMode: boolean;
  fitZoomRequestNonce: number;
  onZoomSync: (nextZoom: number) => void;
  onFitModeChange: (isFit: boolean) => void;
  lang: NomenclatureLang;
  palette: CustomPalette;
  activeColorFilters: StatusColorGroup[];
  onToggleColorFilter: (group: StatusColorGroup) => void;
  onSetColorFilters: (groups: StatusColorGroup[]) => void;
  activeVariationFilters: SgeVariationFilterGroup[];
  onToggleVariationFilter: (group: SgeVariationFilterGroup) => void;
  onSetVariationFilters: (groups: SgeVariationFilterGroup[]) => void;
  searchQuery: string;
  darkMode: boolean;
  mediaMap: Record<string, MediaAttachment>;
  selectedRseId: string | null;
  selectedArrowId: string | null;
  topMenuCollapsed?: boolean;
  onToggleTopMenu?: () => void;
  onCollapseGlobalDeepDive?: () => void;
  onReorderVersion?: (versionKey: string, dir: 'left' | 'right') => void;
  onReorderGeneration?: (genId: string, dir: 'left' | 'right') => void;
  onDeleteVersion?: (versionKey: string) => void;
  onDeleteGeneration?: (genId: string) => void;
  onSelectRse: (
    rseId: string,
    versionIndex?: number,
    focusSection?: DrawerFocusSection
  ) => void;
  onSelectArrow: (arrowId: string) => void;
  onQuickStatusChange: (rseId: string, versionKey: string, nextStatus: StatusCode) => void;
  onAddEventReference: (eventId: string, ref: Omit<RseReferenceLink, 'id'>) => void;
  onUpdateEventReference: (
    eventId: string,
    refId: string,
    patch: Partial<Omit<RseReferenceLink, 'id'>>
  ) => void;
  onDeleteEventReference: (eventId: string, refId: string) => void;
  onAddMicroIteration?: (input: {
    id?: string;
    rseId: string;
    versionKey: string;
    detailBox: string;
    subVersionId: string;
    variationType?: SgeVariationKind;
    change: string;
    result: string;
    evaluation: string;
  }) => void;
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
  fromColId: string;
  toColId: string;
  fromLabel: string;
  toLabel: string;
  sameColumn: boolean;
  sameNode: boolean;
  sameRow: boolean;
  colSpan: number;
  /** True when a 'carriedOver' (übernommen) arrow connects two directly adjacent tiles in the same RSE row -> styled gray like 'revised' */
  isMutedCarriedOver: boolean;
}

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 2.0;

export const Swimlane2DGraphView: React.FC<Swimlane2DGraphViewProps> = ({
  dataset,
  appMode,
  detailLevel,
  colorMode,
  labelMode,
  tileNumberByNodeKey,
  showPhotos,
  showMinimalColors,
  showKombiLines,
  columnWidthScale = 1,
  initialTopAnchorRseId = null,
  onTopAnchorRseChange,
  drawerDisplayMode,
  focusDetailMode = 'fixed',
  selectedVersionKey,
  onClearSelection,
  arrowMode,
  onChangeArrowMode,
  filtersOpen,
  filtersOpenNonce,
  onCloseAllFilters,
  onActiveArrowFilterCountChange,
  showCvCards,
  showLaneSummary,
  showVariationBars,
  toggleAllLanesSignal,
  onAllLanesCollapsedChange,
  collapseDeepDivesNonce,
  onHasAnyDeepDiveChange,
  zoom,
  isFitMode,
  fitZoomRequestNonce,
  onZoomSync,
  onFitModeChange,
  lang,
  palette,
  activeColorFilters,
  onToggleColorFilter,
  onSetColorFilters,
  activeVariationFilters,
  onToggleVariationFilter,
  onSetVariationFilters,
  searchQuery,
  darkMode,
  mediaMap,
  selectedRseId,
  selectedArrowId,
  topMenuCollapsed = false,
  onCollapseGlobalDeepDive,
  onReorderVersion,
  onReorderGeneration,
  onDeleteVersion,
  onDeleteGeneration,
  onSelectRse,
  onSelectArrow,
  onQuickStatusChange,
  onAddEventReference,
  onUpdateEventReference,
  onDeleteEventReference,
  onAddMicroIteration,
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
  const quickPhotoInputRef = useRef<HTMLInputElement>(null);

  // Active Anlagenteil filter in Gesamtsystem bar (Default: only 'sortiermodul')
  const [domainFilter, setDomainFilter] = useState<'all' | 'waschanlage' | 'sortiermodul'>(
    'sortiermodul'
  );
  // Collapsible Domains ("Waschanlage" / "Sortiermodul"), Lanes, Generations, & Per-Lane / Per-RSE Deep Dive
  const [collapsedDomains, setCollapsedDomains] = useState<Set<SystemDomainId>>(new Set());
  const [collapsedLanes, setCollapsedLanes] = useState<Set<string>>(new Set());
  const [deepDiveLanes, setDeepDiveLanes] = useState<Set<string>>(new Set());
  const [deepDiveRses, setDeepDiveRses] = useState<Set<string>>(new Set());
  const [collapsedGenerations, setCollapsedGenerations] = useState<Set<string>>(
    () => new Set(['G_1'])
  );

  // Individual close states for the two Filter Rows (Row A: Arrows, Row B: Categories & Status)
  const [arrowFilterRowOpen, setArrowFilterRowOpen] = useState(true);
  const [categoryFilterRowOpen, setCategoryFilterRowOpen] = useState(true);
  const [activeLifecycleFilters, setActiveLifecycleFilters] = useState<
    ('final' | 'revised' | 'removed')[]
  >([]);

  useEffect(() => {
    if (filtersOpenNonce > 0) {
      setArrowFilterRowOpen(true);
      setCategoryFilterRowOpen(true);
    }
  }, [filtersOpenNonce]);

  const closeArrowFilterRow = () => {
    setArrowFilterRowOpen(false);
    if (!categoryFilterRowOpen) onCloseAllFilters();
  };

  const closeCategoryFilterRow = () => {
    setCategoryFilterRowOpen(false);
    if (!arrowFilterRowOpen) onCloseAllFilters();
  };

  // Sync Header "Alle Spuren ein-/ausklappen" signal
  useEffect(() => {
    if (!toggleAllLanesSignal) return;
    if (toggleAllLanesSignal.action === 'collapse') {
      setCollapsedLanes(new Set(dataset.lanes));
    } else {
      setCollapsedLanes(new Set());
    }
  }, [toggleAllLanesSignal, dataset.lanes]);

  useEffect(() => {
    onAllLanesCollapsedChange(dataset.lanes.length > 0 && collapsedLanes.size >= dataset.lanes.length);
  }, [collapsedLanes, dataset.lanes.length, onAllLanesCollapsedChange]);

  // Targeted column-scoped KOMBI-xx tile-only hover highlight (keyed as `${colId}::${kombiId}`)
  const [hoveredKombiIds, setHoveredKombiIds] = useState<string[]>([]);
  // Clicked tile nodeKey (`${rseId}::${colId}`) for right-sidebar DirectConnectionsStage
  const [selectedNodeKey, setSelectedNodeKey] = useState<string | null>(null);
  // Clicked combined tile nodeKey (all detail levels 0–3) for inline "Kombiniert mit:" menu directly beneath the tile
  const [kombiMenuNodeKey, setKombiMenuNodeKey] = useState<string | null>(null);

  // Quick photo upload directly from any card in Edit Mode (opens Crop + Rotate modal)
  const [quickPhotoEventId, setQuickPhotoEventId] = useState<string | null>(null);
  const [pendingQuickCrop, setPendingQuickCrop] = useState<{ eventId: string; file: File } | null>(
    null
  );

  // Enabled arrow categories (controlled via Filter Row A)
  const [enabledArrowTypes, setEnabledArrowTypes] = useState<EdgeCategory[]>(ALL_EDGE_CATEGORIES);

  useEffect(() => {
    const disabledArrowCount = ALL_EDGE_CATEGORIES.length - enabledArrowTypes.length;
    const modeFilterCount = arrowMode === 'causal' || arrowMode === 'flow' ? 1 : 0;
    onActiveArrowFilterCountChange(
      disabledArrowCount + modeFilterCount + activeLifecycleFilters.length
    );
  }, [enabledArrowTypes, arrowMode, activeLifecycleFilters, onActiveArrowFilterCountChange]);

  // Stage 2 (Expanded Cards) & Stage 3 (Focused Side Detail Panel)
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const [cardActiveTab, setCardActiveTab] = useState<Record<string, 'causes' | 'refs'>>({});
  const [stage3Focus, setStage3Focus] = useState<Stage3FocusContext | null>(null);

  // Viewport-aware Fit-to-Screen Zoom & native scroll-synced panning
  const [viewportWidth, setViewportWidth] = useState(1280);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; scrollLeft: number; scrollTop: number } | null>(
    null
  );
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  // Anchor-based vertical scroll preservation across detailLevel & view switches (pins exact top visible RSE row!)
  const topAnchorRseIdRef = useRef<string | null>(initialTopAnchorRseId);
  const lastReportedAnchorRef = useRef<string | null>(initialTopAnchorRseId);
  const prevDetailLevelRef = useRef<DetailLevel>(detailLevel);
  const pendingAnchorRseRef = useRef<string | null>(initialTopAnchorRseId);
  const isRestoringScrollRef = useRef<boolean>(false);

  if (prevDetailLevelRef.current !== detailLevel) {
    pendingAnchorRseRef.current = topAnchorRseIdRef.current;
    prevDetailLevelRef.current = detailLevel;
  }

  // First-column (RSE labels) drag-resizable width (persisted in localStorage)
  const [customLabelWidthPx, setCustomLabelWidthPx] = useState<number | null>(() => {
    try {
      const saved = Number(window.localStorage.getItem('sge_label_col_width_v1'));
      if (Number.isFinite(saved) && saved >= 120 && saved <= 520) return saved;
    } catch {
      // Ignore storage errors
    }
    return null;
  });
  const [isResizingLabelCol, setIsResizingLabelCol] = useState(false);

  useEffect(() => {
    try {
      if (customLabelWidthPx === null) {
        window.localStorage.removeItem('sge_label_col_width_v1');
      } else {
        window.localStorage.setItem('sge_label_col_width_v1', String(Math.round(customLabelWidthPx)));
      }
    } catch {
      // Ignore storage errors
    }
  }, [customLabelWidthPx]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const updateW = () => {
      if (vp.clientWidth > 0) setViewportWidth(vp.clientWidth);
    };
    updateW();
    const obs = new ResizeObserver(updateW);
    obs.observe(vp);
    return () => obs.disconnect();
  }, []);

  const syncStickyHeader = useCallback(() => {
    const track = headerTrackRef.current;
    const vp = viewportRef.current;
    if (vp && !isRestoringScrollRef.current) {
      let detectedRseId: string | null = null;
      if (vp.scrollTop > 4) {
        const vpTop = vp.getBoundingClientRect().top;
        const rows = vp.querySelectorAll<HTMLElement>('[data-rse-row]');
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i].getBoundingClientRect();
          if (r.bottom > vpTop + 2) {
            detectedRseId = rows[i].dataset.rseRow || null;
            break;
          }
        }
      }
      topAnchorRseIdRef.current = detectedRseId;
      if (lastReportedAnchorRef.current !== detectedRseId) {
        lastReportedAnchorRef.current = detectedRseId;
        onTopAnchorRseChange?.(detectedRseId);
      }
    }
    if (!track) return;
    const scrollLeft = vp?.scrollLeft ?? 0;
    track.style.transform = `translateX(${-scrollLeft}px)`;
  }, [onTopAnchorRseChange]);

  useLayoutEffect(() => {
    syncStickyHeader();
  }, [syncStickyHeader, zoom, viewportWidth]);

  // Apply preserved anchor RSE row whenever detailLevel/view switches and content settles
  const [nodeBoxes, setNodeBoxes] = useState<Map<string, BoxRect>>(new Map());
  const [contentSize, setContentSize] = useState({ width: 1800, height: 1200 });

  useLayoutEffect(() => {
    const anchorRseId = pendingAnchorRseRef.current;
    if (!anchorRseId) return;
    const applyAnchorScroll = () => {
      const vp = viewportRef.current;
      if (!vp) return;
      const escaped =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(anchorRseId)
          : anchorRseId.replace(/"/g, '\\"');
      const rowEl = vp.querySelector<HTMLElement>(`[data-rse-row="${escaped}"]`);
      if (!rowEl) return;
      isRestoringScrollRef.current = true;
      const vpTop = vp.getBoundingClientRect().top;
      const rowTop = rowEl.getBoundingClientRect().top;
      const maxScrollY = Math.max(0, vp.scrollHeight - vp.clientHeight);
      const targetScrollTop = Math.min(maxScrollY, Math.max(0, vp.scrollTop + (rowTop - vpTop)));
      vp.scrollTop = Math.round(targetScrollTop);
      topAnchorRseIdRef.current = anchorRseId;
      window.requestAnimationFrame(() => {
        isRestoringScrollRef.current = false;
      });
    };
    applyAnchorScroll();
    const raf1 = window.requestAnimationFrame(() => {
      applyAnchorScroll();
      window.requestAnimationFrame(applyAnchorScroll);
    });
    const timer = window.setTimeout(() => {
      applyAnchorScroll();
      pendingAnchorRseRef.current = null;
    }, 240);
    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
    };
  }, [detailLevel, contentSize.height, zoom]);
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
          labelTop: lastVer.engineeringGenId || grp.generationId,
          labelSub: stripVersionPrefix(lastVer.phaseName) || grp.generationName,
          milestoneLabel: lastVer.milestoneLabel || lastVer.milestoneBadge || grp.milestoneLabel,
          isMilestone: Boolean(lastVer.isMilestone || grp.milestoneLabel),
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

  const colMetaById = useMemo(() => {
    const map = new Map<string, { col: VisibleColumn; index: number }>();
    visibleColumns.forEach((col, index) => map.set(col.colId, { col, index }));
    return map;
  }, [visibleColumns]);

  const matrixByRse = useMemo(
    () => new Map(dataset.matrix.map((m) => [m.rseId, m])),
    [dataset.matrix]
  );

  const kombiById = useMemo(
    () => new Map(dataset.kombis.map((k) => [k.kombiId, k])),
    [dataset.kombis]
  );

  // Deterministic KOMBI color palette: distinct within each generation, identical across all generations
  const kombiColorMap = useMemo(() => {
    const allIds: string[] = [];
    for (const k of dataset.kombis) allIds.push(k.kombiId);
    for (const ev of dataset.events) {
      for (const kId of ev.kombiPartIds) allIds.push(kId);
    }
    return buildKombiColorMap(allIds);
  }, [dataset.kombis, dataset.events]);

  useEffect(() => {
    if (!selectedRseId) {
      setSelectedNodeKey(null);
      setKombiMenuNodeKey(null);
    }
  }, [selectedRseId]);

  // Close "Kombiniert mit:" menu on Escape (works across all views 0–3)
  useEffect(() => {
    if (!kombiMenuNodeKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setKombiMenuNodeKey(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [kombiMenuNodeKey]);

  // Targeted KOMBI-xx IDs highlighted ONLY on hover of a combined tile / KOMBI tag in the same column
  const hoveredKombiSet = useMemo(() => new Set(hoveredKombiIds), [hoveredKombiIds]);

  // Precompute RSE states per visible column (for dynamic perspective % bars + lane summaries)
  const rseStatesByColId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeRseStatesAtVersion>>();
    for (const col of visibleColumns) {
      map.set(col.colId, computeRseStatesAtVersion(dataset, col.primaryVersion));
    }
    return map;
  }, [visibleColumns, dataset]);

  // Dynamic percentage breakdown per visible column matching active perspective (ISEM vs Model of SGE)
  // Special rule: BASE may ONLY appear in column 0 (G_1), never in subsequent columns!
  const perspectiveSharesByColId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeColumnPerspectiveShares>>();
    visibleColumns.forEach((col, colIdx) => {
      map.set(
        col.colId,
        computeColumnPerspectiveShares(
          rseStatesByColId.get(col.colId),
          colorMode,
          palette,
          undefined,
          colIdx === 0
        )
      );
    });
    return map;
  }, [visibleColumns, rseStatesByColId, colorMode, palette]);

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

  // Precompute all `${rseId}::${versionKey}` endpoints participating in causal Wirkbeziehungen (problemFor / enables)
  const causalNodeKeys = useMemo(() => getCausalNodeKeys(dataset), [dataset]);

  // Unified cell-event resolver for both expanded columns and collapsed generations (representing final E_{n,last}, e.g., E_2,6)
  const resolveCellForColumn = useCallback(
    (
      rse: SgeDataset['rseList'][number],
      col: VisibleColumn
    ): { activeEv: RsePhaseEvent | null; isSyntheticCv: boolean; hasAnyChangeInGen: boolean } => {
      const colNonCvEvents = col.versions
        .map((v) => eventByVerKey.get(`${rse.rseId}::${v.versionKey}`))
        .filter((e): e is RsePhaseEvent => e !== undefined && e.statusCode !== 'CV');

      const hasAnyChangeInGen = col.versions.some((v) => {
        const ev = eventByVerKey.get(`${rse.rseId}::${v.versionKey}`);
        if (ev && ev.statusCode !== 'CV' && ev.statusCode !== 'BASE') return true;
        const ms = matrixByRse.get(rse.rseId)?.statusByVersionKey[v.versionKey] ?? '';
        return Boolean(ms && ms !== 'CV' && ms !== 'BASE');
      });

      const buildSyntheticCv = (): RsePhaseEvent => ({
        eventId: `CV_${rse.rseId}_${col.colId}`,
        rseId: rse.rseId,
        spur: rse.spur,
        version: col.primaryVersion.phaseName,
        versionNr: col.primaryVersion.sortOrder,
        lookupKey: `${rse.rseId}|${col.primaryVersion.sortOrder}`,
        statusCode: 'CV',
        sgeVariation: 'CV',
        isPlanned: true,
        planningCategoryFig2: 'Carryover Variation (Blau)',
        variationType: 'CV (Carryover Variation)',
        kombiPartIdRaw: rse.currentKombiIdRaw,
        kombiPartIds: rse.currentKombiIds,
        stateDescription: `Unveränderte Übernahme (CV) · ${rse.name}`,
        rationale: '',
        causeIdRaw: '',
        causeIds: [],
        stepIdRaw: '',
        stepIds: [],
        reviewStatus: '',
        mediaRef: '',
        references: [
          {
            id: `cv_ref_${rse.rseId}_${col.colId}`,
            refRseId: rse.rseId,
            refName: rse.name,
            originGeneration: col.generationId,
            variationType: 'CV',
            rationale: 'Unveränderte Übernahme',
          },
        ],
        rowIndex: 0,
      });

      if (col.isCondensedGen) {
        // Collapsed generation (e.g. G_2 -> E_2,6): represent the final development generation's state
        const evAtLast = eventByVerKey.get(`${rse.rseId}::${col.primaryVersion.versionKey}`);
        if (evAtLast && evAtLast.statusCode !== 'CV') {
          return { activeEv: evAtLast, isSyntheticCv: false, hasAnyChangeInGen };
        }
        if (colNonCvEvents.length > 0) {
          return {
            activeEv: colNonCvEvents[colNonCvEvents.length - 1],
            isSyntheticCv: false,
            hasAnyChangeInGen,
          };
        }
        // Unchanged throughout the entire generation (e.g. R2.2): still show final E_2,6 CV state so G_1 -> E_2,6 connects via 'übernommen'
        if (evAtLast) {
          return { activeEv: evAtLast, isSyntheticCv: false, hasAnyChangeInGen: false };
        }
        const matAtLast =
          matrixByRse.get(rse.rseId)?.statusByVersionKey[col.primaryVersion.versionKey] ?? '';
        if (matAtLast === 'CV') {
          return { activeEv: buildSyntheticCv(), isSyntheticCv: true, hasAnyChangeInGen: false };
        }
        return { activeEv: null, isSyntheticCv: false, hasAnyChangeInGen };
      }

      // Expanded column: standard active event, or CV tile when:
      // 1) showCvCards is ON, OR
      // 2) CV tile participates in causal Wirkbeziehungen (NEVER hide!), OR
      // 3) detailLevel >= 1 AND CV tile has Micro-Iterations, Causes/Findings, or Learnings
      const activeNonCv = colNonCvEvents[colNonCvEvents.length - 1] ?? null;
      if (activeNonCv) {
        return { activeEv: activeNonCv, isSyntheticCv: false, hasAnyChangeInGen };
      }
      const explicitCv = col.versions
        .map((v) => eventByVerKey.get(`${rse.rseId}::${v.versionKey}`))
        .find((e): e is RsePhaseEvent => e?.statusCode === 'CV');
      const matStatus =
        matrixByRse.get(rse.rseId)?.statusByVersionKey[col.primaryVersion.versionKey] ?? '';
      const isCvPresent = Boolean(explicitCv) || matStatus === 'CV';

      if (isCvPresent) {
        const mustShowCv =
          showCvCards ||
          col.versions.some((v) => {
            const evV = eventByVerKey.get(`${rse.rseId}::${v.versionKey}`) ?? null;
            return isSpecialCvTile(dataset, rse.rseId, v, evV, causalNodeKeys, detailLevel);
          });
        if (mustShowCv) {
          if (explicitCv) {
            return { activeEv: explicitCv, isSyntheticCv: false, hasAnyChangeInGen };
          }
          return { activeEv: buildSyntheticCv(), isSyntheticCv: true, hasAnyChangeInGen };
        }
      }
      return { activeEv: null, isSyntheticCv: false, hasAnyChangeInGen };
    },
    [dataset, eventByVerKey, matrixByRse, showCvCards, causalNodeKeys, detailLevel]
  );

  // Resolve explicit + derived two-layer arrows onto visible column IDs
  const resolvedArrows = useMemo<ResolvedArrow[]>(() => {
    const stepMap = new Map(dataset.steps.map((s) => [s.id, s]));
    const list: ResolvedArrow[] = [];
    const seenPairs = new Set<string>();

    const isRseCollapsed = (rseId: string): boolean => {
      const rse = rseById.get(rseId);
      if (!rse) return false;
      const dom =
        dashboardBySpur.get(rse.spur)?.systemDomain ?? resolveLaneSystemDomain(rse.spur);
      return collapsedLanes.has(rse.spur) || collapsedDomains.has(dom);
    };

    // Helper: resolve any version key / engineeringGenId / phaseName string (e.g. "G_1", "E_2,1", "E_{2,1}") to canonical versionKey + colId
    const resolveVersionKeyToCol = (rawKey?: string): { verKey: string; colId: string } | null => {
      if (!rawKey) return null;
      const directCol = colIdByVersionKey.get(rawKey);
      if (directCol) return { verKey: rawKey, colId: directCol };
      const targetNorm = normalizeSgeCodeKey(rawKey);
      const prefixMatch = rawKey.trim().match(/^([GE]_?\{?\d+(?:,\d+)?\}?)(?:\s|[-–:]|$)/i);
      const prefixNorm = prefixMatch ? normalizeSgeCodeKey(prefixMatch[1]) : '';
      for (const v of dataset.versions) {
        const vkNorm = normalizeSgeCodeKey(v.versionKey);
        const engNorm = normalizeSgeCodeKey(v.engineeringGenId);
        if (
          v.versionKey === rawKey ||
          v.engineeringGenId === rawKey ||
          v.phaseName === rawKey ||
          vkNorm === targetNorm ||
          engNorm === targetNorm ||
          (prefixNorm && (vkNorm === prefixNorm || engNorm === prefixNorm))
        ) {
          const cid = colIdByVersionKey.get(v.versionKey);
          if (cid) return { verKey: v.versionKey, colId: cid };
        }
      }
      return null;
    };

    // 1. Explicit arrows from Verbindungen_Pfeile
    // - KOMBI ('combinedWith') relations are NEVER rendered as arrows.
    // - When a generation is collapsed (isCondensedGen, e.g., G_2 -> E_2,6), ONLY keep arrows whose endpoints
    //   belong directly to the representative final version (e.g., G_1 <-> E_2,6 or same-column within G_1 / E_2,6).
    for (const arrow of dataset.arrows) {
      if (arrow.category === 'combinedWith') continue;
      if (!enabledArrowTypes.includes(arrow.category)) continue;
      const sFrom = arrow.from ? stepMap.get(arrow.from) : undefined;
      const sTo = arrow.to ? stepMap.get(arrow.to) : undefined;

      const fromRseId = arrow.fromRseId?.trim() || sFrom?.rseIds[0] || '';
      const toRseId = arrow.toRseId?.trim() || sTo?.rseIds[0] || '';
      const rawFromVer =
        arrow.fromVersionKey?.trim() ||
        (sFrom?.versionNr ? versionKeyByNr.get(sFrom.versionNr) : '') ||
        '';
      const rawToVer =
        arrow.toVersionKey?.trim() ||
        (sTo?.versionNr ? versionKeyByNr.get(sTo.versionNr) : '') ||
        '';

      if (!fromRseId || !toRseId || !rawFromVer || !rawToVer) continue;

      const resolvedFrom = resolveVersionKeyToCol(rawFromVer);
      const resolvedTo = resolveVersionKeyToCol(rawToVer);
      if (!resolvedFrom || !resolvedTo) continue;

      const fromVerKey = resolvedFrom.verKey;
      const toVerKey = resolvedTo.verKey;
      const fromCol = resolvedFrom.colId;
      const toCol = resolvedTo.colId;

      const fromColMeta = colMetaById.get(fromCol);
      const toColMeta = colMetaById.get(toCol);
      if (!fromColMeta || !toColMeta) continue;

      // Requirement 7: When a generation is collapsed, only keep direct arrows to/from its final representative (e.g. E_2,6)
      if (
        fromColMeta.col.isCondensedGen &&
        fromVerKey !== fromColMeta.col.primaryVersion.versionKey
      ) {
        continue;
      }
      if (
        toColMeta.col.isCondensedGen &&
        toVerKey !== toColMeta.col.primaryVersion.versionKey
      ) {
        continue;
      }

      if (isRseCollapsed(fromRseId) || isRseCollapsed(toRseId)) continue;

      // Ensure explicit arrows only connect actually rendered tiles (so arrows into hidden CV tiles stay hidden when showCvCards is OFF,
      // while cross-row Spur-Transfer 'carriedOver' arrows into visible non-CV tiles remain visible in blue!)
      const fromRseObj = rseById.get(fromRseId);
      const toRseObj = rseById.get(toRseId);
      if (fromRseObj && !resolveCellForColumn(fromRseObj, fromColMeta.col).activeEv) continue;
      if (toRseObj && !resolveCellForColumn(toRseObj, toColMeta.col).activeEv) continue;

      const fromKey = `${fromRseId}::${fromCol}`;
      const toKey = `${toRseId}::${toCol}`;
      if (
        fromKey === toKey &&
        (fromColMeta.col.isCondensedGen || toColMeta.col.isCondensedGen)
      ) {
        continue;
      }

      seenPairs.add(`${fromKey}->${toKey}`);

      const sameRow = fromRseId === toRseId;
      const colSpan = Math.abs(toColMeta.index - fromColMeta.index);
      const isMutedCarriedOver = arrow.category === 'carriedOver' && sameRow && colSpan === 1;

      list.push({
        arrow,
        fromKey,
        toKey,
        fromRseId,
        toRseId,
        fromColId: fromCol,
        toColId: toCol,
        fromLabel: formatSgeCodeUnicode(
          versionByKey.get(fromVerKey)?.engineeringGenId ?? fromVerKey
        ),
        toLabel: formatSgeCodeUnicode(versionByKey.get(toVerKey)?.engineeringGenId ?? toVerKey),
        sameColumn: fromCol === toCol,
        sameNode: fromKey === toKey,
        sameRow,
        colSpan,
        isMutedCarriedOver,
      });
    }

    // 2. Derived Layer-A flow arrows between consecutive rendered columns of the same RSE:
    //    - Collapsed generation target (e.g. G_1 -> E_2,6): 'revised' if ANY change occurred during the generation,
    //      else 'carriedOver' (übernommen, e.g., R2.2 with zero changes across the entire course).
    //    - Expanded column target: 'carriedOver' if visible CV tile, else 'revised'.
    const hasCondensedCol = visibleColumns.some((c) => c.isCondensedGen);
    if (
      enabledArrowTypes.includes('revised') ||
      ((showCvCards || hasCondensedCol) && enabledArrowTypes.includes('carriedOver'))
    ) {
      for (const rse of dataset.rseList) {
        if (isRseCollapsed(rse.rseId)) continue;
        const colSequence: {
          col: VisibleColumn;
          colIdx: number;
          verKey: string;
          isCv: boolean;
          hasAnyChangeInGen: boolean;
        }[] = [];

        visibleColumns.forEach((col, colIdx) => {
          const { activeEv, hasAnyChangeInGen } = resolveCellForColumn(rse, col);
          if (!activeEv) return;
          colSequence.push({
            col,
            colIdx,
            verKey: col.primaryVersion.versionKey,
            isCv: activeEv.statusCode === 'CV',
            hasAnyChangeInGen,
          });
        });

        for (let i = 0; i < colSequence.length - 1; i++) {
          const a = colSequence[i];
          const b = colSequence[i + 1];
          const useCarriedOver = b.col.isCondensedGen ? !b.hasAnyChangeInGen : b.isCv;
          const cat: EdgeCategory = useCarriedOver ? 'carriedOver' : 'revised';
          if (!enabledArrowTypes.includes(cat)) continue;

          const fromKey = `${rse.rseId}::${a.col.colId}`;
          const toKey = `${rse.rseId}::${b.col.colId}`;
          if (seenPairs.has(`${fromKey}->${toKey}`)) continue;
          seenPairs.add(`${fromKey}->${toKey}`);

          const colSpan = Math.abs(b.colIdx - a.colIdx);
          const isMutedCarriedOver = cat === 'carriedOver' && colSpan === 1;

          const syntheticArrow: ConnectionArrow = {
            id: useCarriedOver
              ? `FLOW_CV_${rse.rseId}_${a.col.colId}_${b.col.colId}`
              : `FLOW_${rse.rseId}_${a.col.colId}_${b.col.colId}`,
            from: fromKey,
            to: toKey,
            fromRseId: rse.rseId,
            fromVersionKey: a.verKey,
            toRseId: rse.rseId,
            toVersionKey: b.verKey,
            arrowType: useCarriedOver ? 'übernommen' : 'überarbeitet',
            category: cat,
            causeIdRaw: '',
            causeIds: [],
            laneRef: rse.spur,
            rationale: useCarriedOver
              ? `Unveränderte Übernahme (CV) für ${rse.rseId} (${rse.name}).`
              : `Regulärer Iterationsfortschritt für ${rse.rseId} (${rse.name}).`,
            layoutDirection: 'horizontal',
            rowIndex: 0,
          };
          list.push({
            arrow: syntheticArrow,
            fromKey,
            toKey,
            fromRseId: rse.rseId,
            toRseId: rse.rseId,
            fromColId: a.col.colId,
            toColId: b.col.colId,
            fromLabel: formatSgeCodeUnicode(
              versionByKey.get(a.verKey)?.engineeringGenId ?? a.verKey
            ),
            toLabel: formatSgeCodeUnicode(
              versionByKey.get(b.verKey)?.engineeringGenId ?? b.verKey
            ),
            sameColumn: a.col.colId === b.col.colId,
            sameNode: false,
            sameRow: true,
            colSpan,
            isMutedCarriedOver,
          });
        }
      }
    }

    // Sort so Layer A (flow) paints subtly behind Layer B (causal)
    list.sort((a, b) => {
      const la = EDGE_STYLES[a.arrow.category].layer === 'flow' ? 0 : 1;
      const lb = EDGE_STYLES[b.arrow.category].layer === 'flow' ? 0 : 1;
      return la - lb;
    });

    return list;
  }, [
    dataset.arrows,
    dataset.steps,
    dataset.rseList,
    visibleColumns,
    colMetaById,
    resolveCellForColumn,
    showCvCards,
    enabledArrowTypes,
    versionKeyByNr,
    versionByKey,
    colIdByVersionKey,
    rseById,
    dashboardBySpur,
    collapsedLanes,
    collapsedDomains,
  ]);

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
    // Use offsetHeight/offsetWidth (flow content only) instead of scrollHeight/scrollWidth
    // so absolutely-positioned SVG layers from taller views (1-3) never prevent shrinking in View 0!
    setContentSize({
      width: contentEl.offsetWidth || contentEl.scrollWidth,
      height: contentEl.offsetHeight,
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
    colorMode,
    showPhotos,
    showMinimalColors,
    showKombiLines,
    showCvCards,
    showLaneSummary,
    labelMode,
    zoom,
    searchQuery,
    isEdit,
    showVariationBars,
    domainFilter,
    topMenuCollapsed,
    columnWidthScale,
    customLabelWidthPx,
  ]);

  useEffect(() => {
    const contentEl = contentRef.current;
    if (!contentEl) return;
    const obs = new ResizeObserver(() => requestAnimationFrame(measureBoxes));
    obs.observe(contentEl);
    return () => obs.disconnect();
  }, [measureBoxes]);

  // Index rendered tile metadata per nodeKey (`${rseId}::${colId}`) for KOMBI vertical lines, hover connections & Focus Stage
  const renderedNodeMetaByKey = useMemo(() => {
    const map = new Map<
      string,
      {
        descriptor: FocusNodeDescriptor;
        kombiIds: string[];
      }
    >();
    const visibleDomainIds = new Set<SystemDomainId>(
      getSystemDomains(lang)
        .filter((d) => domainFilter === 'all' || d.id === domainFilter)
        .map((d) => d.id)
    );

    for (const rse of dataset.rseList) {
      const dom =
        dashboardBySpur.get(rse.spur)?.systemDomain ?? resolveLaneSystemDomain(rse.spur);
      if (!visibleDomainIds.has(dom)) continue;
      if (collapsedDomains.has(dom) || collapsedLanes.has(rse.spur)) continue;

      visibleColumns.forEach((col, colIdx) => {
        const nodeKey = `${rse.rseId}::${col.colId}`;
        const { activeEv } = resolveCellForColumn(rse, col);
        if (!activeEv) return;

        const verIdx = versionIndexByKey.get(col.primaryVersion.versionKey) ?? 0;
        map.set(nodeKey, {
          descriptor: {
            nodeKey,
            rse,
            colId: col.colId,
            colLabelTop: col.labelTop,
            version: col.primaryVersion,
            versionIndex: verIdx,
            event: activeEv,
            isFirstCol: colIdx === 0,
          },
          kombiIds: activeEv.kombiPartIds,
        });
      });
    }
    return map;
  }, [
    dataset.rseList,
    domainFilter,
    dashboardBySpur,
    collapsedDomains,
    collapsedLanes,
    visibleColumns,
    resolveCellForColumn,
    versionIndexByKey,
  ]);

  // Direct incoming/outgoing connected tiles + same-column KOMBI partners for the hovered tile (all views)
  const hoveredDirectConnectedKeys = useMemo(() => {
    if (!hoveredNodeKey) return null;
    const set = new Set<string>([hoveredNodeKey]);
    for (const ra of resolvedArrows) {
      if (ra.fromKey === hoveredNodeKey || ra.toKey === hoveredNodeKey) {
        set.add(ra.fromKey);
        set.add(ra.toKey);
      }
    }
    if (hoveredKombiSet.size > 0) {
      for (const [nk, meta] of renderedNodeMetaByKey.entries()) {
        if (meta.kombiIds.some((kId) => hoveredKombiSet.has(`${meta.descriptor.colId}::${kId}`))) {
          set.add(nk);
        }
      }
    }
    return set;
  }, [hoveredNodeKey, resolvedArrows, hoveredKombiSet, renderedNodeMetaByKey]);

  // Determine which arrows are visible according to two-layer preset ('causal' | 'all' | 'flow' | 'focus' | 'off')
  // Plus Requirement 3.1: Hovering ANY tile in ANY view shows its directly incoming & outgoing arrows!
  const visibleArrows = useMemo(() => {
    if (arrowMode === 'off') {
      if (!hoveredNodeKey) return [];
      return resolvedArrows.filter(
        (ra) => ra.fromKey === hoveredNodeKey || ra.toKey === hoveredNodeKey
      );
    }
    if (arrowMode === 'all') return resolvedArrows;
    if (arrowMode === 'causal') {
      return resolvedArrows.filter(
        (ra) =>
          EDGE_STYLES[ra.arrow.category].layer === 'causal' ||
          (hoveredNodeKey && (ra.fromKey === hoveredNodeKey || ra.toKey === hoveredNodeKey))
      );
    }
    if (arrowMode === 'flow') {
      return resolvedArrows.filter(
        (ra) =>
          EDGE_STYLES[ra.arrow.category].layer === 'flow' ||
          (hoveredNodeKey && (ra.fromKey === hoveredNodeKey || ra.toKey === hoveredNodeKey))
      );
    }

    // 'focus' mode: show arrows connected to hovered node, expanded cards, selected node/RSE, or hovered/selected arrow
    const focusKeys = new Set<string>();
    if (hoveredNodeKey) focusKeys.add(hoveredNodeKey);
    if (selectedNodeKey) focusKeys.add(selectedNodeKey);
    if (stage3Focus?.nodeKey) focusKeys.add(stage3Focus.nodeKey);
    expandedCards.forEach((k) => focusKeys.add(k));

    return resolvedArrows.filter((ra) => {
      if (hoveredArrowId && ra.arrow.id === hoveredArrowId) return true;
      if (selectedArrowId && ra.arrow.id === selectedArrowId) return true;
      if (focusKeys.has(ra.fromKey) || focusKeys.has(ra.toKey)) return true;
      if (
        !selectedNodeKey &&
        selectedRseId &&
        (ra.fromRseId === selectedRseId || ra.toRseId === selectedRseId)
      ) {
        return true;
      }
      return false;
    });
  }, [
    arrowMode,
    resolvedArrows,
    hoveredNodeKey,
    selectedNodeKey,
    stage3Focus,
    expandedCards,
    hoveredArrowId,
    selectedArrowId,
    selectedRseId,
  ]);

  const computedArrowPaths = useMemo(() => {
    if (visibleArrows.length === 0) return [];

    // Filter to arrows whose endpoints currently have measured bounding boxes
    const measured: { resolved: ResolvedArrow; src: BoxRect; dst: BoxRect }[] = [];
    for (const resolved of visibleArrows) {
      const src = nodeBoxes.get(resolved.fromKey);
      const dst = nodeBoxes.get(resolved.toKey);
      if (src && dst) measured.push({ resolved, src, dst });
    }
    if (measured.length === 0) return [];

    const colIndexById = new Map<string, number>();
    visibleColumns.forEach((c, idx) => colIndexById.set(c.colId, idx));

    const isFlowArrow = (idx: number): boolean =>
      EDGE_STYLES[measured[idx].resolved.arrow.category].layer === 'flow';

    // Group 1: Parallel arrows sharing the exact same unordered node pair (only when >=2 visible)
    const pairGroups = new Map<string, number[]>();
    // Group 2: Same-column arrows in the same column (only stagger those whose vertical intervals actually overlap!)
    const sameColGroups = new Map<string, number[]>();
    // Group 3: Same-row horizontal arrows per RSE row (only arch when an intermediate rendered tile OR another visible same-row arrow actually overlaps!)
    const sameRowByRse = new Map<
      string,
      { idx: number; minCol: number; maxCol: number; span: number; isFlow: boolean }[]
    >();
    // Group 4: Shared source/target edges fan-out grouped by exact side (L/R)
    const outPortGroups = new Map<string, number[]>();
    const inPortGroups = new Map<string, number[]>();

    measured.forEach((item, idx) => {
      const { resolved, src, dst } = item;
      const pairKey = [resolved.fromKey, resolved.toKey].sort().join('<->');
      const pg = pairGroups.get(pairKey) ?? [];
      pg.push(idx);
      pairGroups.set(pairKey, pg);

      if (resolved.sameColumn && !resolved.sameNode) {
        const scg = sameColGroups.get(resolved.fromColId) ?? [];
        scg.push(idx);
        sameColGroups.set(resolved.fromColId, scg);
      }
      if (resolved.sameRow && !resolved.sameColumn) {
        const c1 = colIndexById.get(resolved.fromColId);
        const c2 = colIndexById.get(resolved.toColId);
        if (c1 !== undefined && c2 !== undefined) {
          const minCol = Math.min(c1, c2);
          const maxCol = Math.max(c1, c2);
          const arr = sameRowByRse.get(resolved.fromRseId) ?? [];
          arr.push({ idx, minCol, maxCol, span: maxCol - minCol, isFlow: isFlowArrow(idx) });
          sameRowByRse.set(resolved.fromRseId, arr);
        }
      }
      if (!resolved.sameNode) {
        const goingRight = resolved.sameColumn ? true : src.cx <= dst.cx;
        const outSide = goingRight ? 'R' : 'L';
        const inSide = resolved.sameColumn ? 'L' : goingRight ? 'L' : 'R';
        const outKey = `${resolved.fromKey}::${outSide}`;
        const inKey = `${resolved.toKey}::${inSide}`;
        const og = outPortGroups.get(outKey) ?? [];
        og.push(idx);
        outPortGroups.set(outKey, og);
        const ig = inPortGroups.get(inKey) ?? [];
        ig.push(idx);
        inPortGroups.set(inKey, ig);
      }
    });

    // 1. Parallel pair slots: prefer Flow arrow in flat/centered slot 0; causal arrows dodge above/below
    const pairSlotByIdx = new Map<number, number>();
    for (const indices of pairGroups.values()) {
      if (indices.length <= 1) continue;
      const hasFlow = indices.some((i) => isFlowArrow(i));
      if (hasFlow) {
        const sorted = [...indices].sort((a, b) => {
          const fa = isFlowArrow(a) ? 0 : 1;
          const fb = isFlowArrow(b) ? 0 : 1;
          if (fa !== fb) return fa - fb;
          return measured[a].resolved.colSpan - measured[b].resolved.colSpan;
        });
        sorted.forEach((idx, pos) => {
          if (pos === 0) {
            pairSlotByIdx.set(idx, 0);
          } else {
            const tier = Math.ceil(pos / 2);
            const sign = pos % 2 === 1 ? -1 : 1;
            pairSlotByIdx.set(idx, sign * tier);
          }
        });
      } else {
        indices.forEach((idx, pos) => pairSlotByIdx.set(idx, pos - (indices.length - 1) / 2));
      }
    }

    // 2. Same-column S-curve slots: ONLY stagger arrows whose vertical spans actually overlap!
    const sameColSlotByIdx = new Map<number, number>();
    for (const indices of sameColGroups.values()) {
      if (indices.length <= 1) continue;
      const spans = indices.map((idx) => ({
        idx,
        yMin: Math.min(measured[idx].src.cy, measured[idx].dst.cy) - 8,
        yMax: Math.max(measured[idx].src.cy, measured[idx].dst.cy) + 8,
      }));
      // Build connected components of overlapping vertical intervals
      const visited = new Set<number>();
      for (let i = 0; i < spans.length; i++) {
        if (visited.has(i)) continue;
        const cluster: number[] = [];
        const stack = [i];
        visited.add(i);
        while (stack.length > 0) {
          const cur = stack.pop()!;
          cluster.push(spans[cur].idx);
          for (let j = 0; j < spans.length; j++) {
            if (visited.has(j)) continue;
            if (spans[cur].yMin <= spans[j].yMax && spans[j].yMin <= spans[cur].yMax) {
              visited.add(j);
              stack.push(j);
            }
          }
        }
        if (cluster.length <= 1) continue;
        cluster.sort((a, b) => measured[a].src.cy - measured[b].src.cy);
        cluster.forEach((idx, pos) => {
          sameColSlotByIdx.set(idx, pos - (cluster.length - 1) / 2);
        });
      }
    }

    // 3. Same-row horizontal overlap detection:
    //    - If NO intermediate rendered tile AND NO other visible overlapping same-row arrow exists -> archOffset = 0 (regular straight horizontal!)
    //    - If overlap DOES occur -> prefer short Flow arrows flat at tier 0; longer / causal arrows arch above/below
    const rowArchTierByIdx = new Map<number, number>();
    for (const [rseId, rowArrows] of sameRowByRse.entries()) {
      // Collect rendered tile column indices in this RSE row
      const renderedColsInRow: number[] = [];
      visibleColumns.forEach((col, cIdx) => {
        if (renderedNodeMetaByKey.has(`${rseId}::${col.colId}`)) {
          renderedColsInRow.push(cIdx);
        }
      });

      // Sort so short Flow arrows get first pick of the flat horizontal track (tier 0)
      const sorted = [...rowArrows].sort((a, b) => {
        if (a.isFlow !== b.isFlow) return a.isFlow ? -1 : 1;
        if (a.span !== b.span) return a.span - b.span;
        return a.minCol - b.minCol;
      });

      const placedFlat: { minCol: number; maxCol: number }[] = [];
      let archCounter = 0;

      for (const item of sorted) {
        // Already separated by exact parallel pair? Still check intermediate tiles if colSpan >= 2
        const hasIntermediateTile =
          item.span >= 2 &&
          renderedColsInRow.some((c) => c > item.minCol && c < item.maxCol);
        const overlapsFlatArrow = placedFlat.some(
          (p) => Math.max(p.minCol, item.minCol) < Math.min(p.maxCol, item.maxCol)
        );

        if (!hasIntermediateTile && !overlapsFlatArrow) {
          // Completely free horizontal corridor -> keep flat!
          placedFlat.push({ minCol: item.minCol, maxCol: item.maxCol });
        } else {
          const dir = archCounter % 2 === 0 ? -1 : 1;
          const tier = Math.floor(archCounter / 2) + 1;
          rowArchTierByIdx.set(item.idx, dir * tier);
          archCounter++;
        }
      }
    }

    // 4. Shared port fan-out: prefer keeping a single straight horizontal Flow arrow centered at 0
    const assignPortFan = (
      groups: Map<string, number[]>,
      sortKey: (idx: number) => number
    ): Map<number, number> => {
      const fanMap = new Map<number, number>();
      for (const indices of groups.values()) {
        if (indices.length <= 1) continue;
        // Exclude arrows already separated as parallel pairs from double-shifting
        const sorted = [...indices].sort((a, b) => sortKey(a) - sortKey(b));
        const flatFlowIdx = sorted.find(
          (idx) =>
            isFlowArrow(idx) &&
            measured[idx].resolved.sameRow &&
            !measured[idx].resolved.sameColumn &&
            !rowArchTierByIdx.has(idx)
        );
        if (flatFlowIdx !== undefined) {
          fanMap.set(flatFlowIdx, 0);
          const others = sorted.filter((i) => i !== flatFlowIdx);
          let above = 1;
          let below = 1;
          for (const idx of others) {
            const diff = sortKey(idx) - sortKey(flatFlowIdx);
            if (diff < -1) {
              fanMap.set(idx, -(above++));
            } else if (diff > 1) {
              fanMap.set(idx, below++);
            } else {
              fanMap.set(idx, above <= below ? -(above++) : below++);
            }
          }
        } else {
          sorted.forEach((idx, pos) => fanMap.set(idx, pos - (sorted.length - 1) / 2));
        }
      }
      return fanMap;
    };

    const outFanByIdx = assignPortFan(outPortGroups, (idx) => measured[idx].dst.cy);
    const inFanByIdx = assignPortFan(inPortGroups, (idx) => measured[idx].src.cy);

    return measured.map(({ resolved, src, dst }, idx) => {
      const pairSlot = pairSlotByIdx.get(idx) ?? 0;
      const sameColSlot = sameColSlotByIdx.get(idx) ?? 0;
      const rowArchTier = rowArchTierByIdx.get(idx) ?? 0;
      const outFan = outFanByIdx.get(idx) ?? 0;
      const inFan = inFanByIdx.get(idx) ?? 0;

      const isCompactBox = Math.min(src.height, dst.height) < 26;
      const fanStep = isCompactBox ? 3 : 5.5;
      const pairStep = isCompactBox ? 4.5 : 8;

      const yOffsetSrc =
        pairSlot * pairStep + (pairSlot === 0 ? outFan * fanStep : 0) + sameColSlot * 4;
      const yOffsetDst =
        pairSlot * pairStep + (pairSlot === 0 ? inFan * fanStep : 0) + sameColSlot * 4;
      const lateralOffset = pairSlot * 10 + sameColSlot * 10;

      // Conditional arch ONLY when an actual visible overlap exists in this RSE row
      let archOffset = 0;
      if (rowArchTier !== 0) {
        const dir = Math.sign(rowArchTier);
        const absTier = Math.abs(rowArchTier);
        archOffset = dir * ((isCompactBox ? 14 : 24) + (absTier - 1) * 12);
      }

      const style = EDGE_STYLES[resolved.arrow.category];
      const effStrokeW = resolved.isMutedCarriedOver
        ? EDGE_STYLES.revised.strokeWidth
        : style.strokeWidth;
      const headLength = 6.2 + effStrokeW * 1.1;
      const headHalfWidth = headLength * 0.44;

      const geom = computeArrowGeometry(src, dst, {
        sameNode: resolved.sameNode,
        sameColumn: resolved.sameColumn,
        yOffsetSrc,
        yOffsetDst,
        lateralOffset,
        archOffset,
        headLength,
        headHalfWidth,
      });

      return {
        resolved,
        path: geom.path,
        hitPath: geom.hitPath,
        headPoints: geom.headPoints,
        yOffsetSrc,
        yOffsetDst,
        lateralOffset,
        archOffset,
        headLength,
        headHalfWidth,
      };
    });
  }, [visibleArrows, nodeBoxes, visibleColumns, renderedNodeMetaByKey]);

  // Optional subtle vertical dashed KOMBI lines + anchor markers on participating tiles
  const kombiVerticalTracks = useMemo(() => {
    if (!showKombiLines) return [];
    // Group rendered tiles by column -> kombiId
    const byColKombi = new Map<
      string,
      Map<string, { nodeKey: string; rseId: string; box: BoxRect }[]>
    >();

    for (const [nodeKey, meta] of renderedNodeMetaByKey.entries()) {
      if (meta.kombiIds.length === 0) continue;
      const box = nodeBoxes.get(nodeKey);
      if (!box || box.width < 10 || box.height < 6) continue;
      const colId = meta.descriptor.colId;
      let colMap = byColKombi.get(colId);
      if (!colMap) {
        colMap = new Map();
        byColKombi.set(colId, colMap);
      }
      for (const kId of meta.kombiIds) {
        const arr = colMap.get(kId) ?? [];
        arr.push({ nodeKey, rseId: meta.descriptor.rse.rseId, box });
        colMap.set(kId, arr);
      }
    }

    const tracks: {
      trackKey: string;
      colId: string;
      kombiId: string;
      color: string;
      railX: number;
      topY: number;
      bottomY: number;
      members: { nodeKey: string; rseId: string; box: BoxRect }[];
    }[] = [];

    for (const [colId, colMap] of byColKombi.entries()) {
      const validGroups = Array.from(colMap.entries())
        .filter(([, members]) => members.length >= 2)
        .sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true }));

      validGroups.forEach(([kombiId, members], slotIdx) => {
        const sorted = [...members].sort((a, b) => a.box.cy - b.box.cy);
        const minLeft = Math.min(...sorted.map((m) => m.box.left));
        const baseOffset = detailLevel === 0 ? 7 : 6;
        const step = detailLevel === 0 ? 6 : 5;
        const railX = Math.max(4, minLeft - baseOffset - slotIdx * step);
        const swatch = getKombiColor(kombiId, kombiColorMap);
        tracks.push({
          trackKey: `${colId}::${kombiId}`,
          colId,
          kombiId,
          color: darkMode ? swatch.darkStroke : swatch.stroke,
          railX,
          topY: sorted[0].box.cy,
          bottomY: sorted[sorted.length - 1].box.cy,
          members: sorted,
        });
      });
    }

    return tracks;
  }, [showKombiLines, renderedNodeMetaByKey, nodeBoxes, detailLevel, kombiColorMap, darkMode]);

  // Resolve active clicked nodeKey & directly connected nodes for Right-Sidebar DirectConnectionsStage
  const effectiveSelectedNodeKey = useMemo(() => {
    if (!selectedRseId) return null;
    if (selectedNodeKey && selectedNodeKey.startsWith(`${selectedRseId}::`)) {
      if (renderedNodeMetaByKey.has(selectedNodeKey)) return selectedNodeKey;
    }
    if (selectedVersionKey) {
      const colId = colIdByVersionKey.get(selectedVersionKey);
      if (colId && renderedNodeMetaByKey.has(`${selectedRseId}::${colId}`)) {
        return `${selectedRseId}::${colId}`;
      }
    }
    // Fallback to the latest visible rendered tile of selectedRseId
    let fallback: string | null = null;
    for (const col of visibleColumns) {
      const nk = `${selectedRseId}::${col.colId}`;
      if (renderedNodeMetaByKey.has(nk)) fallback = nk;
    }
    return fallback;
  }, [
    selectedRseId,
    selectedNodeKey,
    selectedVersionKey,
    colIdByVersionKey,
    renderedNodeMetaByKey,
    visibleColumns,
  ]);

  const sidebarFocusData = useMemo(() => {
    if (drawerDisplayMode !== 'sidebar' || !selectedRseId || !effectiveSelectedNodeKey) {
      return null;
    }
    const centerMeta = renderedNodeMetaByKey.get(effectiveSelectedNodeKey);
    if (!centerMeta) return null;

    const colOrder = new Map(visibleColumns.map((c, idx) => [c.colId, idx]));
    const incomingMap = new Map<string, FocusConnectionItem>();
    const outgoingMap = new Map<string, FocusConnectionItem>();

    for (const ra of resolvedArrows) {
      if (ra.sameNode) continue;
      if (ra.toKey === effectiveSelectedNodeKey) {
        const srcMeta = renderedNodeMetaByKey.get(ra.fromKey);
        if (!srcMeta) continue;
        const existing = incomingMap.get(ra.fromKey);
        if (existing) existing.arrows.push(ra.arrow);
        else incomingMap.set(ra.fromKey, { node: srcMeta.descriptor, arrows: [ra.arrow] });
      }
      if (ra.fromKey === effectiveSelectedNodeKey) {
        const dstMeta = renderedNodeMetaByKey.get(ra.toKey);
        if (!dstMeta) continue;
        const existing = outgoingMap.get(ra.toKey);
        if (existing) existing.arrows.push(ra.arrow);
        else outgoingMap.set(ra.toKey, { node: dstMeta.descriptor, arrows: [ra.arrow] });
      }
    }

    const sortConn = (a: FocusConnectionItem, b: FocusConnectionItem) => {
      const ca = colOrder.get(a.node.colId) ?? 0;
      const cb = colOrder.get(b.node.colId) ?? 0;
      if (ca !== cb) return ca - cb;
      return a.node.rse.rseId.localeCompare(b.node.rse.rseId, 'de', { numeric: true });
    };

    return {
      centerNode: centerMeta.descriptor,
      incoming: Array.from(incomingMap.values()).sort(sortConn),
      outgoing: Array.from(outgoingMap.values()).sort(sortConn),
    };
  }, [
    drawerDisplayMode,
    selectedRseId,
    effectiveSelectedNodeKey,
    renderedNodeMetaByKey,
    visibleColumns,
    resolvedArrows,
  ]);

  const isSidebarFocusActive = Boolean(sidebarFocusData);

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

  useEffect(() => {
    onHasAnyDeepDiveChange(hasAnyDeepDive);
  }, [hasAnyDeepDive, onHasAnyDeepDiveChange]);

  useEffect(() => {
    if (collapseDeepDivesNonce === 0) return;
    setDeepDiveLanes(new Set());
    setDeepDiveRses(new Set());
    setExpandedCards(new Set());
    onCollapseGlobalDeepDive?.();
  }, [collapseDeepDivesNonce, onCollapseGlobalDeepDive]);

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

  // 0 - Minimal mirrors RseMatrixView (wide RSE ID + Name column, omitting KOMBI/It. and distributing freed space evenly to generation columns)
  const defaultLabelWidthPx =
    detailLevel === 0
      ? Math.min(360, Math.max(296, Math.round(viewportWidth * 0.26)))
      : 212;
  const labelWidthPx = customLabelWidthPx ?? defaultLabelWidthPx;
  const baseColWidthPx =
    detailLevel === 0
      ? Math.max(
          118,
          Math.floor((viewportWidth - labelWidthPx - 18) / Math.max(1, visibleColumns.length))
        )
      : detailLevel === 1
        ? 286
        : detailLevel === 2
          ? 302
          : 326;
  const colWidthPx = Math.max(
    detailLevel === 0 ? 54 : 130,
    Math.round(baseColWidthPx * columnWidthScale)
  );

  const handleStartLabelColResize = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startWidth = labelWidthPx;
      setIsResizingLabelCol(true);
      const prevCursor = document.body.style.cursor;
      const prevSelect = document.body.style.userSelect;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';

      const onMove = (ev: PointerEvent) => {
        const z = Math.max(0.35, zoomRef.current || 1);
        const delta = (ev.clientX - startX) / z;
        const nextW = Math.round(Math.min(520, Math.max(120, startWidth + delta)));
        setCustomLabelWidthPx(nextW);
      };

      const onUp = () => {
        setIsResizingLabelCol(false);
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevSelect;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [labelWidthPx]
  );
  const naturalGridWidth = labelWidthPx + Math.max(1, visibleColumns.length) * colWidthPx;
  const fitZoom = Math.min(
    1,
    Math.max(MIN_ZOOM, Number(((viewportWidth - 18) / Math.max(1, naturalGridWidth)).toFixed(3)))
  );

  // Keep canvas fitted to screen width by default (Fit-to-Screen) and when toggling Minimal/Columns while in Fit Mode
  useEffect(() => {
    if (isFitMode) {
      onZoomSync(fitZoom);
      if (viewportRef.current) viewportRef.current.scrollLeft = 0;
    }
  }, [isFitMode, fitZoom, onZoomSync]);

  // Re-fit when user clicks Fit in Header
  useEffect(() => {
    if (fitZoomRequestNonce > 0) {
      onFitModeChange(true);
      onZoomSync(fitZoom);
      if (viewportRef.current) {
        viewportRef.current.scrollLeft = 0;
        viewportRef.current.scrollTop = 0;
      }
    }
  }, [fitZoomRequestNonce, fitZoom, onFitModeChange, onZoomSync]);

  // Auto-re-fit when switching to 0 - Minimal so the compact structure fills the viewport cleanly
  useEffect(() => {
    if (detailLevel === 0) {
      onFitModeChange(true);
      onZoomSync(fitZoom);
    }
  }, [detailLevel, fitZoom, onFitModeChange, onZoomSync]);

  // Native non-passive Ctrl/Meta + Wheel zoom handler: blocks browser page zoom (Header stays fixed at 100%)
  // and zooms ONLY the Swimlane canvas content.
  useEffect(() => {
    const onNativeWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      // Do not zoom the background canvas when wheeling inside an open modal/drawer or focus stage
      const target = e.target as HTMLElement | null;
      if (target?.closest('[role="dialog"], aside, [data-focus-stage-root="true"]')) return;
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      onFitModeChange(false);
      onZoomSync(
        Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((zoomRef.current + delta).toFixed(2))))
      );
    };
    window.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => window.removeEventListener('wheel', onNativeWheel);
  }, [onFitModeChange, onZoomSync]);

  const handleMouseDownBg = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, select, input, table, [data-interactive-node]')) return;
    const vp = viewportRef.current;
    if (!vp) return;
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: vp.scrollLeft,
      scrollTop: vp.scrollTop,
    };
  };
  const handleMouseMoveBg = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isPanning || !panStartRef.current || !viewportRef.current) return;
    viewportRef.current.scrollLeft =
      panStartRef.current.scrollLeft - (e.clientX - panStartRef.current.x);
    viewportRef.current.scrollTop =
      panStartRef.current.scrollTop - (e.clientY - panStartRef.current.y);
    syncStickyHeader();
  };
  const handleMouseUpBg = () => {
    setIsPanning(false);
    panStartRef.current = null;
  };

  const gridTemplateColumns = `${labelWidthPx}px repeat(${visibleColumns.length}, ${colWidthPx}px)`;
  const headerGridTemplateColumns = `${Math.round(labelWidthPx * zoom)}px repeat(${visibleColumns.length}, ${Math.round(colWidthPx * zoom)}px)`;

  // Category counts for Swimlane Filter Chip Bar (both ISEM and Model of SGE)
  const swimlaneFilterCounts = useMemo(() => {
    const isem: Record<StatusColorGroup, number> = {
      BASE: 0,
      CV: 0,
      EC: 0,
      UD: 0,
      NEW: 0,
      REM: 0,
      KOMBI: 0,
    };
    const sge: Record<SgeVariationFilterGroup, number> = {
      BASE: 0,
      CV: 0,
      AV: 0,
      PV: 0,
      REM: 0,
    };
    for (const ev of dataset.events) {
      const grp = statusCodeToColorGroup(ev.statusCode);
      isem[grp]++;
      if (ev.kombiPartIds.length > 0) isem.KOMBI++;
      const sgeGrp = statusCodeToSgeFilterGroup(ev.statusCode);
      sge[sgeGrp]++;
    }
    return { isem, sge };
  }, [dataset.events]);

  const hasActivePerspectiveFilters =
    colorMode === 'planning'
      ? activeColorFilters.length > 0
      : activeVariationFilters.length > 0 || activeColorFilters.includes('KOMBI');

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

  const toggleLifecycleFilter = (lf: 'final' | 'revised' | 'removed') => {
    setActiveLifecycleFilters((prev) =>
      prev.includes(lf) ? prev.filter((x) => x !== lf) : [...prev, lf]
    );
  };

  return (
    <div className="flex w-full max-w-full flex-1 flex-col overflow-hidden bg-[#F8FAFC] dark:bg-[#0B1120]">
      {/* Edit Mode quick-add actions (NO separate bar for Deep Dives — Deep Dives collapse sits directly left of Zoom!) */}
      {isEdit && (
        <div className="flex w-full flex-wrap items-center gap-1.5 border-b border-slate-200 bg-white px-3 py-1 text-xs dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => onOpenModal({ kind: 'add-rse' })}
            className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-3 w-3" />
            <span>{tr(lang, 'TSE', 'SSE')}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal({ kind: 'upsert-arrow' })}
            className="inline-flex items-center gap-1 rounded-md bg-violet-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-violet-700"
          >
            <GitBranch className="h-3 w-3" />
            <span>{tr(lang, 'Pfeil', 'Arrow')}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenModal({ kind: 'add-version', isNewProductGeneration: true })
            }
            title={tr(lang, 'Neue Produktgeneration (Gₙ) hinzufügen', 'Add new product generation (Gₙ)')}
            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3 w-3" />
            <span>Gₙ</span>
          </button>
        </div>
      )}

      {/* FILTER ROW A — Arrow Filters (same chip styling as ISEM/SGE row, with individual × close) */}
      {filtersOpen && arrowFilterRowOpen && (
        <div className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-3 py-1 text-xs dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {tr(lang, 'Pfeilfilter:', 'Arrow Filters:')}
            </span>

            {/* Layer Presets: Nur Wirkbeziehungen | Nur Entwicklungsfluss */}
            <button
              type="button"
              onClick={() => {
                if (arrowMode === 'causal') {
                  onChangeArrowMode('all');
                } else {
                  onChangeArrowMode('causal');
                  setEnabledArrowTypes((prev) =>
                    prev.some((c) => CAUSAL_EDGE_CATEGORIES.includes(c))
                      ? prev
                      : ALL_EDGE_CATEGORIES
                  );
                }
              }}
              aria-pressed={arrowMode === 'causal'}
              title={tr(
                lang,
                'Nur kausale Wirkbeziehungen anzeigen (Problem für / ermöglicht)',
                'Show only causal relationships (problem for / enables)'
              )}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition-all whitespace-nowrap ${
                arrowMode === 'causal'
                  ? 'border-orange-500 bg-orange-50 text-orange-900 ring-2 ring-slate-900 ring-offset-1 dark:border-orange-600 dark:bg-orange-950/70 dark:text-orange-200 dark:ring-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <span>{tr(lang, 'Nur Wirkbeziehungen', 'Causal Relations Only')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (arrowMode === 'flow') {
                  onChangeArrowMode('all');
                } else {
                  onChangeArrowMode('flow');
                  setEnabledArrowTypes((prev) =>
                    prev.some((c) => FLOW_EDGE_CATEGORIES.includes(c))
                      ? prev
                      : ALL_EDGE_CATEGORIES
                  );
                }
              }}
              aria-pressed={arrowMode === 'flow'}
              title={tr(
                lang,
                'Nur Entwicklungsfluss anzeigen (überarbeitet / übernommen)',
                'Show only development flow (revised / carried over)'
              )}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition-all whitespace-nowrap ${
                arrowMode === 'flow'
                  ? 'border-blue-500 bg-blue-50 text-blue-900 ring-2 ring-slate-900 ring-offset-1 dark:border-blue-600 dark:bg-blue-950/70 dark:text-blue-200 dark:ring-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <span>{tr(lang, 'Nur Entwicklungsfluss', 'Development Flow Only')}</span>
            </button>

            <span className="mx-0.5 h-3.5 w-px bg-slate-300 dark:bg-slate-700" />

            {/* 5 Individual Arrow Category Chips */}
            {ALL_EDGE_CATEGORIES.map((cat) => {
              const st = getEdgeStyle(cat, lang);
              const layerAllowed =
                arrowMode === 'all' ||
                arrowMode === 'focus' ||
                (arrowMode === 'causal' && st.layer === 'causal') ||
                (arrowMode === 'flow' && st.layer === 'flow');
              const active = arrowMode !== 'off' && layerAllowed && enabledArrowTypes.includes(cat);
              const stroke = darkMode ? st.strokeDark : st.strokeLight;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    if (arrowMode === 'off' || !layerAllowed) {
                      onChangeArrowMode('all');
                      if (!enabledArrowTypes.includes(cat)) toggleArrowCategory(cat);
                    } else {
                      toggleArrowCategory(cat);
                    }
                  }}
                  aria-pressed={active}
                  title={`${st.layerLabel}: ${st.label}`}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition-all whitespace-nowrap ${
                    active
                      ? 'border-slate-300 bg-white text-slate-800 shadow-2xs hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
                      : 'border-slate-200 bg-slate-100 text-slate-400 opacity-45 hover:opacity-80 dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <svg width="14" height="8" aria-hidden="true">
                    <line
                      x1="0"
                      y1="4"
                      x2="9"
                      y2="4"
                      stroke={stroke}
                      strokeWidth={Math.min(3, st.strokeWidth)}
                      strokeDasharray={st.dashArray}
                    />
                    <polygon points="8,1.5 14,4 8,6.5" fill={stroke} />
                  </svg>
                  <span>{st.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(enabledArrowTypes.length < ALL_EDGE_CATEGORIES.length ||
              arrowMode === 'causal' ||
              arrowMode === 'flow') && (
              <button
                type="button"
                onClick={() => {
                  setEnabledArrowTypes(ALL_EDGE_CATEGORIES);
                  if (arrowMode === 'causal' || arrowMode === 'flow') {
                    onChangeArrowMode(detailLevel === 0 ? 'all' : 'focus');
                  }
                }}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-950/60"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{tr(lang, 'Zurücksetzen', 'Reset')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={closeArrowFilterRow}
              title={tr(lang, 'Pfeilfilter-Zeile schließen', 'Close arrow filter row')}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* FILTER ROW B — Category & Status Filters (ISEM or SGE + KOMBI, Final, Überarbeitet, Entfernt; replaces separate Legend!) */}
      {filtersOpen && categoryFilterRowOpen && (
        <div className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-3 py-1 text-xs dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {colorMode === 'planning' ? 'ISEM:' : 'SGE:'}
            </span>
            {colorMode === 'planning'
              ? getIsemLegendItems(lang)
                  .filter((item) => showCvCards || item.group !== 'CV')
                  .map((item) => {
                  const sw = palette[item.group];
                  const isActive = activeColorFilters.includes(item.group);
                  const count = swimlaneFilterCounts.isem[item.group] ?? 0;
                  const dimmed = activeColorFilters.length > 0 && !isActive;
                  return (
                    <button
                      key={item.group}
                      type="button"
                      onClick={() => onToggleColorFilter(item.group)}
                      aria-pressed={isActive}
                      title={`${item.codeLabel} – ${item.title}: ${item.subtitle}`}
                      style={{
                        backgroundColor: sw.bg,
                        borderColor: sw.border,
                        color: sw.text,
                        borderStyle: sw.dashed ? 'dashed' : 'solid',
                      }}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition-all whitespace-nowrap ${
                        isActive
                          ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white'
                          : dimmed
                            ? 'opacity-40 hover:opacity-85'
                            : 'hover:brightness-95'
                      }`}
                    >
                      <span className="font-mono text-[10px] font-bold">{item.codeLabel}</span>
                      <span className="hidden xl:inline font-medium opacity-90">{item.title}</span>
                      <span className="rounded bg-white/75 px-1 font-mono text-[9.5px] font-bold tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })
              : getModelSgeLegendItems(lang)
                  .filter((item) => showCvCards || item.group !== 'CV')
                  .map((item) => {
                  const vc = VARIATION_MARKER_COLORS[item.group];
                  const isActive = activeVariationFilters.includes(item.group);
                  const count = swimlaneFilterCounts.sge[item.group] ?? 0;
                  const dimmed = activeVariationFilters.length > 0 && !isActive;
                  return (
                    <button
                      key={item.group}
                      type="button"
                      onClick={() => onToggleVariationFilter(item.group)}
                      aria-pressed={isActive}
                      title={`${item.codeLabel} – ${item.title}: ${item.subtitle}`}
                      style={{
                        backgroundColor: vc.bg,
                        borderColor: vc.border,
                        color: vc.text,
                        borderStyle: item.dashed ? 'dashed' : 'solid',
                      }}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition-all whitespace-nowrap ${
                        isActive
                          ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white'
                          : dimmed
                            ? 'opacity-40 hover:opacity-85'
                            : 'hover:brightness-95'
                      }`}
                    >
                      <span className="font-mono text-[10px] font-bold">{item.codeLabel}</span>
                      <span className="hidden xl:inline font-medium opacity-90">{item.title}</span>
                      <span className="rounded bg-white/75 px-1 font-mono text-[9.5px] font-bold tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })}

            <span className="mx-0.5 h-3.5 w-px bg-slate-300 dark:bg-slate-700" />

            {/* Built-in Status & KOMBI Legend/Filter Chips: KOMBI, Final, Überarbeitet, Entfernt */}
            <button
              type="button"
              onClick={() => onToggleColorFilter('KOMBI')}
              aria-pressed={activeColorFilters.includes('KOMBI')}
              title={tr(
                lang,
                'KOMBI-Integration (Funktionsintegration mehrerer TSE in einem Bauteil)',
                'KOMBI integration (function integration of multiple SSEs into one component)'
              )}
              style={{
                backgroundColor: palette.KOMBI.bg,
                borderColor: palette.KOMBI.border,
                color: palette.KOMBI.text,
              }}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-extrabold transition-all whitespace-nowrap ${
                activeColorFilters.includes('KOMBI')
                  ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white'
                  : 'hover:brightness-95'
              }`}
            >
              <span>KOMBI</span>
              <span className="rounded bg-white/75 px-1 text-[9.5px] font-bold tabular-nums">
                {swimlaneFilterCounts.isem.KOMBI}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleLifecycleFilter('final')}
              aria-pressed={activeLifecycleFilters.includes('final')}
              title={tr(lang, 'Finale Kacheln (grüner Rahmen + hellgrüne Füllung)', 'Final tiles (green border + light green fill)')}
              className={`inline-flex items-center gap-1 rounded-md border-[1.5px] border-emerald-600 bg-emerald-50/85 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-950 transition-all whitespace-nowrap dark:bg-emerald-950/40 dark:text-emerald-200 ${
                activeLifecycleFilters.includes('final')
                  ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white'
                  : activeLifecycleFilters.length > 0
                    ? 'opacity-45 hover:opacity-85'
                    : 'hover:brightness-95'
              }`}
            >
              <span>{getLifecycleLabel('final', lang)}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleLifecycleFilter('revised')}
              aria-pressed={activeLifecycleFilters.includes('revised')}
              title={tr(lang, 'Überarbeitete Zwischenstände (dunkelgrauer Rahmen)', 'Revised intermediate states (dark gray border)')}
              className={`inline-flex items-center gap-1 rounded-md border-[1.5px] border-slate-500 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-800 transition-all whitespace-nowrap dark:bg-slate-900 dark:text-slate-200 ${
                activeLifecycleFilters.includes('revised')
                  ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white'
                  : activeLifecycleFilters.length > 0
                    ? 'opacity-45 hover:opacity-85'
                    : 'hover:bg-slate-50'
              }`}
            >
              <span>{getLifecycleLabel('revised', lang)}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleLifecycleFilter('removed')}
              aria-pressed={activeLifecycleFilters.includes('removed')}
              title={tr(lang, 'Entfernte / abgelöste Elemente (gestrichelter Rahmen)', 'Removed / superseded elements (dashed border)')}
              className={`inline-flex items-center gap-1 rounded-md border-[1.5px] border-dashed border-slate-500 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-800 transition-all whitespace-nowrap dark:bg-slate-900 dark:text-slate-200 ${
                activeLifecycleFilters.includes('removed')
                  ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white'
                  : activeLifecycleFilters.length > 0
                    ? 'opacity-45 hover:opacity-85'
                    : 'hover:bg-slate-50'
              }`}
            >
              <span>{getLifecycleLabel('removed', lang)}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(hasActivePerspectiveFilters || activeLifecycleFilters.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  onSetColorFilters([]);
                  onSetVariationFilters([]);
                  setActiveLifecycleFilters([]);
                }}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-950/60"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{tr(lang, 'Zurücksetzen', 'Reset')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={closeCategoryFilterRow}
              title={tr(lang, 'Kategorie-Filterzeile schließen', 'Close category filter row')}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* VIEWPORT-BOUND OVERALL SYSTEM BAR ("Wasch- und Sortieranlage" + Anlagenteil-Auswahl; hidden when menu bar is minimized) */}
      {!topMenuCollapsed && (
        <div
          data-export-swimlane-banner="true"
          className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-3.5 py-1 text-white dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="flex items-center gap-2.5">
            <span className="rounded bg-blue-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-blue-300 ring-1 ring-blue-400/40">
              {tr(lang, 'Gesamtsystem', 'Overall System')}
            </span>
            <span className="text-sm font-bold tracking-tight">{getOverallSystemName(lang)}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Anlagenteil-Auswahl: Alle | Waschanlage | Sortiermodul (Standard: Sortiermodul) */}
            <div
              role="group"
              data-export-hide="true"
              aria-label={tr(lang, 'Anlagenteil auswählen', 'Select system domain')}
              className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-800/90 p-0.5 text-[11px]"
            >
              {(
                [
                  { id: 'all' as const, label: tr(lang, 'Alle', 'All') },
                  {
                    id: 'waschanlage' as const,
                    label: `${tr(lang, 'Waschanlage', 'Washing System')} (${lanesByDomain.waschanlage.length})`,
                  },
                  {
                    id: 'sortiermodul' as const,
                    label: `${tr(lang, 'Sortiermodul', 'Sorting Module')} (${lanesByDomain.sortiermodul.length})`,
                  },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDomainFilter(opt.id)}
                  aria-pressed={domainFilter === opt.id}
                  className={`rounded-md px-2 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                    domainFilter === opt.id
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-300 hover:bg-slate-700/70 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <span className="hidden sm:inline font-mono text-[10.5px] text-slate-400">
              {dataset.rseList.length} {tr(lang, 'TSE', 'SSE')}
            </span>
          </div>
        </div>
      )}

      {/* VIEWPORT-BOUND STICKY GENERATION & COLUMN HEADER (w-full overflow-hidden, exact column width sync) */}
      <div className="relative z-20 w-full shrink-0 overflow-hidden border-b border-slate-300 bg-white shadow-xs dark:border-slate-700 dark:bg-slate-900">
        <div
          ref={headerTrackRef}
          data-export-swimlane-header="true"
          style={{ width: Math.ceil(naturalGridWidth * zoom) }}
          className="will-change-transform"
        >
          {/* Level 1: System Generations Band (hidden when menu bar is minimized; NO "G_1 · G_2" subline!) */}
          {!topMenuCollapsed && (
            <div
              data-export-grid-cols={gridTemplateColumns}
              style={{ gridTemplateColumns: headerGridTemplateColumns }}
              className="grid border-b border-slate-200 bg-slate-100/95 dark:border-slate-800 dark:bg-slate-950/80"
            >
              <div className="relative flex items-center justify-between gap-1 border-r border-slate-200 px-2.5 py-0.5 dark:border-slate-800">
                <div className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Generation
                </div>
                {isEdit && (
                  <button
                    type="button"
                    data-export-hide="true"
                    onClick={() =>
                      onOpenModal({ kind: 'add-version', isNewProductGeneration: true })
                    }
                    title={tr(lang, 'Neue Produktgeneration (Gₙ) anlegen', 'Create new product generation (Gₙ)')}
                    className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[9.5px] font-bold text-white hover:bg-emerald-700"
                  >
                    <Plus className="h-2.5 w-2.5" />
                    <span>Gₙ</span>
                  </button>
                )}
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={tr(lang, 'Breite der ersten Spalte anpassen', 'Resize first column width')}
                  data-export-hide="true"
                  onPointerDown={handleStartLabelColResize}
                  onDoubleClick={() => setCustomLabelWidthPx(null)}
                  title={tr(lang, 'Spaltenbreite ziehen (Doppelklick zum Zurücksetzen)', 'Drag column width (double-click to reset)')}
                  className={`absolute -right-[4px] top-0 z-30 h-full w-[8px] cursor-col-resize transition-colors ${
                    isResizingLabelCol ? 'bg-blue-500/40' : 'hover:bg-blue-500/30'
                  }`}
                />
              </div>

              {generationGroups.map((grp, grpIdx) => {
                const isCollapsed =
                  collapsedGenerations.has(grp.generationId) && grp.versions.length > 1;
                const spanCols = isCollapsed ? 1 : grp.versions.length;
                const canCollapse = grp.versions.length > 1;
                const isRefGen = grp.generationId === 'G_1';

                return (
                  <div
                    key={grp.generationId}
                    style={{ gridColumn: `span ${spanCols} / span ${spanCols}` }}
                    className="flex items-center justify-between gap-1.5 border-r border-slate-200 px-2.5 py-0.5 last:border-r-0 dark:border-slate-800"
                  >
                    <div
                      className="flex items-center gap-1.5 min-w-0"
                      title={
                        grp.generationName
                          ? `${formatSgeCodeUnicode(grp.generationId)} – ${grp.generationName}`
                          : formatSgeCodeUnicode(grp.generationId)
                      }
                    >
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
                          isRefGen
                            ? 'bg-slate-700 text-white'
                            : 'bg-slate-900 text-white dark:bg-blue-600'
                        }`}
                      >
                        <SgeIndexSpan code={grp.generationId} />
                      </span>
                      {detailLevel !== 0 && (
                        <div className="truncate text-[10.5px] font-bold text-slate-900 dark:text-white">
                          {grp.generationName}
                        </div>
                      )}
                    </div>

                    <div data-export-hide="true" className="flex items-center gap-0.5 shrink-0">
                      {isEdit && (
                        <>
                          {grpIdx > 0 && onReorderGeneration && (
                            <button
                              type="button"
                              onClick={() => onReorderGeneration(grp.generationId, 'left')}
                              title={tr(lang, 'Produktgeneration nach links verschieben', 'Move product generation left')}
                              className="rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:hover:bg-slate-700"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                          )}
                          {grpIdx < generationGroups.length - 1 && onReorderGeneration && (
                            <button
                              type="button"
                              onClick={() => onReorderGeneration(grp.generationId, 'right')}
                              title={tr(lang, 'Produktgeneration nach rechts verschieben', 'Move product generation right')}
                              className="rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:hover:bg-slate-700"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onOpenModal({
                                kind: 'add-version',
                                defaultGenerationId: grp.generationId,
                                defaultGenerationName: grp.generationName,
                              })
                            }
                            title={tr(
                              lang,
                              `Neue Engineering-Generation (Eₙ,ₘ) in ${formatSgeCodeUnicode(grp.generationId)} hinzufügen`,
                              `Add new engineering generation (Eₙ,ₘ) in ${formatSgeCodeUnicode(grp.generationId)}`
                            )}
                            className="inline-flex items-center gap-0.5 rounded bg-blue-600 px-1 py-0.5 font-mono text-[9px] font-bold text-white hover:bg-blue-700"
                          >
                            <Plus className="h-2.5 w-2.5" />
                            <span>E</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenModal({
                                kind: 'edit-generation',
                                generationId: grp.generationId,
                                generationName: grp.generationName,
                                milestoneLabel: grp.milestoneLabel,
                                columnCount: grp.versions.length,
                              })
                            }
                            title={tr(
                              lang,
                              `Produktgeneration ${formatSgeCodeUnicode(grp.generationId)} bearbeiten`,
                              `Edit product generation ${formatSgeCodeUnicode(grp.generationId)}`
                            )}
                            className="rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:hover:bg-slate-700"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                          {generationGroups.length > 1 && onDeleteGeneration && (
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    tr(
                                      lang,
                                      `Gesamte Produktgeneration "${formatSgeCodeUnicode(grp.generationId)}" (${grp.versions.length} Spalten) inkl. zugehöriger Events wirklich entfernen?`,
                                      `Really remove entire product generation "${formatSgeCodeUnicode(grp.generationId)}" (${grp.versions.length} columns) incl. associated events?`
                                    )
                                  )
                                ) {
                                  onDeleteGeneration(grp.generationId);
                                }
                              }}
                              title={tr(
                                lang,
                                `Produktgeneration ${formatSgeCodeUnicode(grp.generationId)} entfernen`,
                                `Remove product generation ${formatSgeCodeUnicode(grp.generationId)}`
                              )}
                              className="rounded p-0.5 text-red-500 hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-950/60"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </>
                      )}

                      {canCollapse && (
                        <button
                          type="button"
                          onClick={() => toggleGeneration(grp.generationId)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 shrink-0 whitespace-nowrap"
                          title={
                            isCollapsed
                              ? tr(
                                  lang,
                                  `Entwicklungsgenerationen (${grp.versions.map((v) => formatSgeCodeUnicode(v.engineeringGenId)).join(', ')}) einblenden`,
                                  `Show engineering generations (${grp.versions.map((v) => formatSgeCodeUnicode(v.engineeringGenId)).join(', ')})`
                                )
                              : tr(lang, 'Entwicklungsgenerationen ausblenden', 'Hide engineering generations')
                          }
                        >
                          {isCollapsed ? (
                            <>
                              <ChevronRight className="h-3 w-3 shrink-0" />
                              <span>{tr(lang, 'Entwicklungsgenerationen einblenden', 'Show Engineering Generations')}</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3 w-3 shrink-0" />
                              <span>{tr(lang, 'Entwicklungsgenerationen ausblenden', 'Hide Engineering Generations')}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Level 2: Compact Single-Line Engineering Generations E_{n,m} + Dynamic Perspective Stacked Bar (pale tinted header row!) */}
          <div
            data-export-grid-cols={gridTemplateColumns}
            data-sge-tile="true"
            style={{ gridTemplateColumns: headerGridTemplateColumns }}
            className="grid items-stretch border-t border-slate-200 bg-sky-50/75 dark:border-slate-700 dark:bg-slate-800/80"
          >
            <div className="relative flex items-start border-r border-slate-200/90 px-2.5 py-1 text-xs font-bold leading-tight text-slate-800 dark:border-slate-700 dark:text-slate-100">
              <span className="truncate">{tr(lang, 'Teilsystem / TSE', 'Subsystem / SSE')}</span>
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label={tr(lang, 'Breite der ersten Spalte (TSE-Bezeichnungen) anpassen', 'Resize first column (SSE labels)')}
                data-export-hide="true"
                onPointerDown={handleStartLabelColResize}
                onDoubleClick={() => setCustomLabelWidthPx(null)}
                title={tr(lang, 'Spaltenbreite ziehen (Doppelklick zum Zurücksetzen)', 'Drag column width (double-click to reset)')}
                className={`group/resizer absolute -right-[4px] top-0 z-30 flex h-full w-[9px] cursor-col-resize items-center justify-center transition-colors ${
                  isResizingLabelCol ? 'bg-blue-500/35' : 'hover:bg-blue-500/25'
                }`}
              >
                <span
                  className={`h-4 w-[2px] rounded-full transition-colors ${
                    isResizingLabelCol
                      ? 'bg-blue-600'
                      : 'bg-slate-400/70 group-hover/resizer:bg-blue-600 dark:bg-slate-500'
                  }`}
                />
              </div>
            </div>

            {visibleColumns.map((col, colIdx) => {
              const colShare = perspectiveSharesByColId.get(col.colId) ?? {
                segments: [],
                total: 0,
              };
              const nonZeroSegs = colShare.segments.filter((s) => s.count > 0);
              const shareTitle = nonZeroSegs.map((s) => `${s.label} ${s.pct}% (${s.count})`).join(' · ');

              return (
                <div
                  key={col.colId}
                  className="flex flex-col justify-start border-r border-slate-200 px-2 py-1 last:border-r-0 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-1 min-w-0">
                    <div
                      className="truncate text-[11px] leading-tight text-slate-900 dark:text-white"
                      title={
                        col.labelSub
                          ? `${formatSgeCodeUnicode(col.labelTop)} – ${col.labelSub}`
                          : formatSgeCodeUnicode(col.labelTop)
                      }
                    >
                      <span className="font-bold">
                        <SgeIndexSpan code={col.labelTop} />
                      </span>
                      {detailLevel !== 0 && col.labelSub && (
                        <span className="font-medium text-slate-500 dark:text-slate-400">
                          {' '}– {col.labelSub}
                        </span>
                      )}
                    </div>
                    <div data-export-hide="true" className="flex items-center gap-0.5 min-w-0 shrink-0">
                      {isEdit && !col.isCondensedGen && (
                        <>
                          {colIdx > 0 && onReorderVersion && (
                            <button
                              type="button"
                              onClick={() =>
                                onReorderVersion(col.primaryVersion.versionKey, 'left')
                              }
                              title={tr(lang, 'Spalte nach links verschieben', 'Move column left')}
                              className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-800"
                            >
                              <ArrowLeft className="h-2.5 w-2.5" />
                            </button>
                          )}
                          {colIdx < visibleColumns.length - 1 && onReorderVersion && (
                            <button
                              type="button"
                              onClick={() =>
                                onReorderVersion(col.primaryVersion.versionKey, 'right')
                              }
                              title={tr(lang, 'Spalte nach rechts verschieben', 'Move column right')}
                              className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-800"
                            >
                              <ArrowRight className="h-2.5 w-2.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onOpenModal({ kind: 'edit-version', version: col.primaryVersion })
                            }
                            title={tr(lang, 'Spalte bearbeiten', 'Edit column')}
                            className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-800"
                          >
                            <Edit3 className="h-2.5 w-2.5" />
                          </button>
                          {dataset.versions.length > 1 && onDeleteVersion && (
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    tr(
                                      lang,
                                      `Spalte "${formatSgeCodeUnicode(col.labelTop)} (${col.labelSub})" inkl. zugehöriger Events wirklich entfernen?`,
                                      `Really remove column "${formatSgeCodeUnicode(col.labelTop)} (${col.labelSub})" incl. associated events?`
                                    )
                                  )
                                ) {
                                  onDeleteVersion(col.primaryVersion.versionKey);
                                }
                              }}
                              title={tr(lang, 'Spalte entfernen', 'Remove column')}
                              className="rounded p-0.5 text-red-400 hover:bg-red-100 hover:text-red-700"
                            >
                              <Trash2 className="h-2.5 w-2.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {showVariationBars && colShare.total > 0 && (
                    <div className={detailLevel === 0 ? 'mt-0.5' : 'mt-1'}>
                      <div
                        className={`flex w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800 ${
                          detailLevel === 0 ? 'h-2' : 'h-2.5'
                        }`}
                        title={shareTitle}
                      >
                        {nonZeroSegs.map((seg, idx) => (
                          <div
                            key={seg.key}
                            style={{
                              width: `${(seg.count / Math.max(1, colShare.total)) * 100}%`,
                              backgroundColor: seg.bg,
                              borderRight:
                                idx < nonZeroSegs.length - 1
                                  ? '1px solid rgba(255,255,255,0.65)'
                                  : undefined,
                            }}
                          />
                        ))}
                      </div>
                      <CompactBarLegend
                        segments={nonZeroSegs}
                        className={detailLevel === 0 ? 'text-[7.5px]' : ''}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2D Zoom/Pan Engineering Canvas (only content scales on zoom; native scrollbars + drag-pan!) */}
      <div className="relative flex min-h-0 w-full flex-1 overflow-hidden">
      <div
        ref={viewportRef}
        data-main-scroll-container="true"
        onScroll={syncStickyHeader}
        onMouseDown={handleMouseDownBg}
        onMouseMove={handleMouseMoveBg}
        onMouseUp={handleMouseUpBg}
        onMouseLeave={() => {
          handleMouseUpBg();
          setTooltip(null);
        }}
        className={`engineering-grid-bg relative w-full flex-1 overflow-auto ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          style={{
            width: Math.ceil(naturalGridWidth * zoom),
            height: Math.max(0, Math.ceil(contentSize.height * zoom)),
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            ref={contentRef}
            data-export-swimlane-content="true"
            data-export-natural-width={naturalGridWidth}
            style={{
              width: naturalGridWidth,
              transform: `scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className={`relative pb-0 transition-opacity duration-200 ${
              isSidebarFocusActive ? 'opacity-25' : 'opacity-100'
            }`}
          >
          {/* SVG Layer 1 (z-[1]): Optional VERY SUBTLE vertical dashed KOMBI lines behind cards/rows */}
          {showKombiLines && kombiVerticalTracks.length > 0 && (
            <svg
              data-export-kombi-lines-svg="true"
              width={contentSize.width}
              height={contentSize.height}
              className="pointer-events-none absolute left-0 top-0 z-[1] overflow-visible"
            >
              {kombiVerticalTracks.map((track) => {
                const isTrackHovered = hoveredKombiSet.has(track.trackKey);
                return (
                  <line
                    key={`kombi-line-${track.trackKey}`}
                    data-export-kombi-track={track.trackKey}
                    data-export-kombi-members={track.members.map((m) => m.nodeKey).join(',')}
                    x1={track.railX}
                    y1={track.topY}
                    x2={track.railX}
                    y2={track.bottomY}
                    stroke={track.color}
                    strokeWidth={isTrackHovered ? 2 : 1.25}
                    strokeDasharray="3.5 3.5"
                    strokeLinecap="round"
                    opacity={isTrackHovered ? 0.92 : 0.42}
                  />
                );
              })}
            </svg>
          )}

          {/* SVG Causal & Flow Arrow Overlay (BEHIND cards by default: z-[2] < card z-10) */}
          {computedArrowPaths.length > 0 && (
            <svg
              width={contentSize.width}
              height={contentSize.height}
              className="pointer-events-none absolute left-0 top-0 z-[2] overflow-visible"
            >
              {computedArrowPaths.map(
                ({
                  resolved,
                  path,
                  hitPath,
                  headPoints,
                  yOffsetSrc,
                  yOffsetDst,
                  lateralOffset,
                  archOffset,
                  headLength,
                  headHalfWidth,
                }) => {
                  const { arrow, isMutedCarriedOver } = resolved;
                  const baseStyle = EDGE_STYLES[arrow.category];
                  const mutedStyle = EDGE_STYLES.revised;
                  const stroke = isMutedCarriedOver
                    ? darkMode
                      ? mutedStyle.strokeDark
                      : mutedStyle.strokeLight
                    : darkMode
                      ? baseStyle.strokeDark
                      : baseStyle.strokeLight;
                  const baseStrokeW = isMutedCarriedOver
                    ? mutedStyle.strokeWidth
                    : baseStyle.strokeWidth;
                  const isSelected = selectedArrowId === arrow.id;
                  const isHovered = hoveredArrowId === arrow.id;
                  const isHighlighted = !activeArrowIds || activeArrowIds.has(arrow.id);
                  const strokeW = isSelected
                    ? baseStrokeW + 1.4
                    : isHovered
                      ? baseStrokeW + 1
                      : hoveredNodeKey && isHighlighted
                        ? baseStrokeW + 0.5
                        : baseStrokeW;
                  const firstCause =
                    arrow.causeIds.length > 0 ? causeById.get(arrow.causeIds[0]) : undefined;
                  const defaultOpacity = isMutedCarriedOver
                    ? mutedStyle.defaultOpacity
                    : baseStyle.defaultOpacity;
                  const baseOpacity =
                    isSelected || isHovered || (hoveredNodeKey && isHighlighted)
                      ? 0.96
                      : defaultOpacity;

                  return (
                    <g
                      key={arrow.id}
                      data-export-arrow-group="true"
                      data-export-arrow-cat={arrow.category}
                      data-export-arrow-from={resolved.fromKey}
                      data-export-arrow-to={resolved.toKey}
                      data-export-arrow-same-node={resolved.sameNode ? '1' : '0'}
                      data-export-arrow-same-col={resolved.sameColumn ? '1' : '0'}
                      data-export-arrow-ysrc={String(yOffsetSrc)}
                      data-export-arrow-ydst={String(yOffsetDst)}
                      data-export-arrow-lat={String(lateralOffset)}
                      data-export-arrow-arch={String(archOffset)}
                      data-export-arrow-hlen={String(headLength)}
                      data-export-arrow-hhw={String(headHalfWidth)}
                      className="pointer-events-auto cursor-pointer"
                      style={{
                        opacity: isHighlighted ? baseOpacity : 0.12,
                        transition: 'opacity 140ms',
                      }}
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
                        setTooltip((prev) =>
                          prev ? { ...prev, x: e.clientX, y: e.clientY } : prev
                        )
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
                      <path
                        data-export-arrow-hit="true"
                        d={hitPath}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={14}
                      />
                      <path
                        data-export-arrow-stroke="true"
                        d={path}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={strokeW}
                        strokeDasharray={baseStyle.dashArray}
                        strokeLinecap="butt"
                      />
                      <polygon data-export-arrow-head="true" points={headPoints} fill={stroke} />
                    </g>
                  );
                }
              )}
            </svg>
          )}

          {/* SVG Foreground KOMBI Anchor Layer (z-[25]): explicit Ansatz-Markierung ONLY on tiles that belong to the combination */}
          {showKombiLines && kombiVerticalTracks.length > 0 && (
            <svg
              width={contentSize.width}
              height={contentSize.height}
              className="pointer-events-none absolute left-0 top-0 z-[25] overflow-visible"
            >
              {kombiVerticalTracks.map((track) => {
                const isTrackHovered = hoveredKombiSet.has(track.trackKey);
                const kombiMeta = kombiById.get(track.kombiId);
                return (
                  <g key={`kombi-anchors-${track.trackKey}`}>
                    {track.members.map((m) => (
                      <g
                        key={`anchor-${track.trackKey}-${m.nodeKey}`}
                        data-export-kombi-anchor-track={track.trackKey}
                        data-export-kombi-anchor-node={m.nodeKey}
                        className="pointer-events-auto cursor-pointer"
                        onMouseEnter={(e) => {
                          setHoveredKombiIds([track.trackKey]);
                          setTooltip({
                            x: e.clientX,
                            y: e.clientY,
                            badge: track.kombiId,
                            title: kombiMeta?.partName || `Funktionsintegration ${track.kombiId}`,
                            subtitle: tr(
                              lang,
                              `Kombiniert ${track.members.length} TSE in dieser Generation`,
                              `Combines ${track.members.length} SSEs in this generation`
                            ),
                            description: kombiMeta?.rationale || undefined,
                          });
                        }}
                        onMouseMove={(e) =>
                          setTooltip((prev) =>
                            prev ? { ...prev, x: e.clientX, y: e.clientY } : prev
                          )
                        }
                        onMouseLeave={() => {
                          setHoveredKombiIds([]);
                          setTooltip(null);
                        }}
                      >
                        {/* Solid horizontal Ansatz-Steg from vertical rail to exact participating tile edge */}
                        <line
                          x1={track.railX}
                          y1={m.box.cy}
                          x2={m.box.left}
                          y2={m.box.cy}
                          stroke={track.color}
                          strokeWidth={isTrackHovered ? 2.4 : 1.75}
                          strokeLinecap="round"
                          opacity={isTrackHovered ? 1 : 0.88}
                        />
                        {/* Haloed anchor node directly on the vertical dashed line */}
                        <circle
                          cx={track.railX}
                          cy={m.box.cy}
                          r={isTrackHovered ? 4 : 3.2}
                          fill={track.color}
                          stroke={darkMode ? '#0F172A' : '#FFFFFF'}
                          strokeWidth={1.3}
                        />
                        {/* Attachment contact marker right at the participating tile border */}
                        <circle
                          cx={m.box.left}
                          cy={m.box.cy}
                          r={isTrackHovered ? 2.6 : 2.1}
                          fill={track.color}
                        />
                      </g>
                    ))}
                  </g>
                );
              })}
            </svg>
          )}

          {/* SVG Foreground Layer (z-30): lifts ONLY the hovered or clicked arrow above all cards */}
          {computedArrowPaths.length > 0 && (hoveredArrowId || selectedArrowId) && (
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
                .map(({ resolved, path, headPoints }) => {
                  const { arrow, isMutedCarriedOver } = resolved;
                  const baseStyle = EDGE_STYLES[arrow.category];
                  const mutedStyle = EDGE_STYLES.revised;
                  const stroke = isMutedCarriedOver
                    ? darkMode
                      ? mutedStyle.strokeDark
                      : mutedStyle.strokeLight
                    : darkMode
                      ? baseStyle.strokeDark
                      : baseStyle.strokeLight;
                  const baseStrokeW = isMutedCarriedOver
                    ? mutedStyle.strokeWidth
                    : baseStyle.strokeWidth;
                  const isSelected = selectedArrowId === arrow.id;
                  const strokeW = isSelected ? baseStrokeW + 1.6 : baseStrokeW + 1.2;
                  const haloStroke = darkMode
                    ? 'rgba(15, 23, 42, 0.85)'
                    : 'rgba(255, 255, 255, 0.92)';

                  return (
                    <g key={`fg-${arrow.id}`}>
                      <path
                        d={path}
                        fill="none"
                        stroke={haloStroke}
                        strokeWidth={strokeW + 3.5}
                        strokeLinecap="butt"
                      />
                      <path
                        d={path}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={strokeW}
                        strokeDasharray={baseStyle.dashArray}
                        strokeLinecap="butt"
                      />
                      <polygon
                        points={headPoints}
                        fill={stroke}
                        stroke={haloStroke}
                        strokeWidth={1.2}
                        strokeLinejoin="round"
                        paintOrder="stroke"
                      />
                    </g>
                  );
                })}
            </svg>
          )}

          {/* Y-AXIS: TWO-LEVEL SYSTEM HIERARCHY (Filtered by domainFilter: Alle | Waschanlage | Sortiermodul) */}
          <div className="divide-y-2 divide-slate-300 rounded-b-xl border-x border-b border-slate-300 bg-white/95 dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900/95">
            {getSystemDomains(lang).filter(
              (domain) => domainFilter === 'all' || domain.id === domainFilter
            ).map((domain) => {
              const domainLanes = lanesByDomain[domain.id];
              const showDomainBanner = !topMenuCollapsed || domainFilter === 'all';
              const isDomainCollapsed = showDomainBanner && collapsedDomains.has(domain.id);
              const domainRseCount = domainLanes.reduce(
                (sum, lane) => sum + (visibleRseByLane.get(lane)?.length ?? 0),
                0
              );

              return (
                <div key={domain.id}>
                  {/* Level-1 Domain Collapsible Banner (hidden when menu bar is minimized & only 1 domain is active!) */}
                  {showDomainBanner && (
                    <div
                      style={{ gridTemplateColumns }}
                      className={`grid items-center border-b border-slate-200 dark:border-slate-800 ${
                        domain.id === 'waschanlage'
                          ? 'bg-sky-50/80 dark:bg-sky-950/30'
                          : 'bg-indigo-50/60 dark:bg-indigo-950/25'
                      }`}
                    >
                      <div
                        className={`col-span-full flex items-center justify-between gap-3 ${
                          detailLevel === 0 ? 'px-2.5 py-0.5' : 'px-3 py-1.5'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleDomain(domain.id)}
                          className="flex items-center gap-2 text-left"
                        >
                          <span data-export-hide="true" className="inline-flex shrink-0">
                            {isDomainCollapsed ? (
                              <ChevronRight className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                            )}
                          </span>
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
                            {domainLanes.length} {tr(lang, 'Teilsysteme', 'Subsystems')} · {domainRseCount} {tr(lang, 'TSE', 'SSE')}
                          </span>
                        </button>

                        {isEdit && (
                          <button
                            type="button"
                            data-export-hide="true"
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
                            <span>{`${tr(lang, 'TSE', 'SSE')} in ${domain.title}`}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Empty Waschanlage Placeholder when no W* lanes exist yet */}
                  {!isDomainCollapsed && domainLanes.length === 0 && (
                    <div className="flex items-center justify-between gap-3 bg-sky-50/25 px-5 py-3 text-xs text-slate-500 dark:bg-sky-950/10 dark:text-slate-400">
                      <span>
                        {tr(lang, 'Bereich', 'Domain')} <strong>{domain.title}</strong> ({domain.subtitle}){' '}
                        {tr(
                          lang,
                          'ist im Datenmodell und Excel-Template (Systembereich = Waschanlage, z. B. W1_Waschmodul) vorgesehen. Importieren Sie entsprechende Teilsysteme oder legen Sie im Bearbeitungsmodus neue TSE an.',
                          'is supported in the data model and Excel template (System Domain = Washing System, e.g., W1_Waschmodul). Import matching subsystems or add new SSEs in edit mode.'
                        )}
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
                          <span>{tr(lang, 'Erstes Waschanlagen-TSE', 'First Washing System SSE')}</span>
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
                        const { code } = formatLaneCodeAndLabel(spurId, lang);
                        const laneName = getLaneDisplayName(spurId, dash?.name, lang);
                        const isLaneDeepDive = deepDiveLanes.has(spurId);
                        const laneDetailLevel: DetailLevel = isLaneDeepDive ? 3 : detailLevel;
                        const isLaneTight = laneDetailLevel <= 1;

                        return (
                          <div key={spurId}>
                            {/* Spur Swimlane Header Row (with optional inline Spurzusammenfassungen directly in the generation columns!) */}
                            <div
                              style={{ gridTemplateColumns }}
                              className={`grid border-b border-slate-200 dark:border-slate-800 ${
                                showLaneSummary
                                  ? 'items-stretch bg-indigo-50/35 dark:bg-indigo-950/20'
                                  : 'items-center bg-slate-100/90 dark:bg-slate-800/80'
                              }`}
                            >
                              <div
                                data-sge-tile="true"
                                className={`flex flex-col justify-center gap-0.5 border-r border-slate-200 dark:border-slate-700 ${
                                  showLaneSummary
                                    ? 'px-2 py-1.5'
                                    : detailLevel === 0
                                      ? 'px-1.5 py-[1px]'
                                      : isLaneTight
                                        ? 'px-2 py-1'
                                        : 'px-2 py-1.5'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <button
                                    type="button"
                                    onClick={() => toggleLane(spurId)}
                                    className="flex items-center gap-1 min-w-0 text-left"
                                  >
                                    <span data-export-hide="true" className="inline-flex shrink-0">
                                      {isCollapsed ? (
                                        <ChevronRight className={detailLevel === 0 ? 'h-3 w-3 text-slate-500' : 'h-3.5 w-3.5 text-slate-500'} />
                                      ) : (
                                        <ChevronDown className={detailLevel === 0 ? 'h-3 w-3 text-slate-500' : 'h-3.5 w-3.5 text-slate-500'} />
                                      )}
                                    </span>
                                    <span
                                      className={`rounded bg-slate-900 font-mono font-bold text-white dark:bg-slate-700 shrink-0 ${
                                        detailLevel === 0
                                          ? 'px-1 py-0 text-[9.5px] leading-tight'
                                          : 'px-1.5 py-0.5 text-[11px]'
                                      }`}
                                    >
                                      {code}
                                    </span>
                                    <span
                                      className={`truncate font-bold text-slate-900 dark:text-white ${
                                        detailLevel === 0
                                          ? 'text-[10px] leading-tight'
                                          : isLaneTight
                                            ? 'text-[11px]'
                                            : 'text-[11.5px]'
                                      }`}
                                    >
                                      {laneName}
                                    </span>
                                  </button>

                                  <div data-export-hide="true" className="flex items-center gap-1 shrink-0">
                                    {/* Per-Lane Deep Dive Toggle (Icon ONLY, no "DD" letters!) */}
                                    <button
                                      type="button"
                                      onClick={() => toggleLaneDeepDive(spurId)}
                                      aria-pressed={isLaneDeepDive}
                                      aria-label={
                                        isLaneDeepDive
                                          ? tr(lang, 'Deep Dive für dieses Teilsystem beenden', 'Exit deep dive for this subsystem')
                                          : tr(lang, 'Nur dieses Teilsystem in den Deep Dive ausklappen', 'Expand only this subsystem into deep dive')
                                      }
                                      title={
                                        isLaneDeepDive
                                          ? tr(lang, 'Deep Dive für dieses Teilsystem beenden', 'Exit deep dive for this subsystem')
                                          : tr(lang, 'Nur dieses Teilsystem in den Deep Dive ausklappen', 'Expand only this subsystem into deep dive')
                                      }
                                      className={`inline-flex items-center justify-center rounded border transition-colors ${
                                        detailLevel === 0 ? 'h-4 w-4' : 'h-5 w-5'
                                      } ${
                                        isLaneDeepDive
                                          ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                                          : 'border-slate-300 bg-white text-slate-600 hover:border-indigo-400 hover:text-indigo-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                      }`}
                                    >
                                      <Layers className={detailLevel === 0 ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
                                    </button>

                                    {isEdit && dash && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenModal({ kind: 'edit-spur', spur: dash })}
                                        title={tr(lang, 'Teilsystem bearbeiten', 'Edit subsystem')}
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
                                        title={tr(lang, `Neues TSE in ${laneName} anlegen`, `Create new SSE in ${laneName}`)}
                                        className="rounded bg-blue-600 p-0.5 text-white hover:bg-blue-700"
                                      >
                                        <Plus className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {showLaneSummary && (
                                  <span className="pl-5 truncate text-[10px] font-medium text-indigo-800/80 dark:text-indigo-300/80">
                                    {tr(lang, 'Zusammenfassung', 'Summary')} ({laneRses.length} {tr(lang, 'TSE', 'SSE')})
                                  </span>
                                )}
                              </div>

                              {visibleColumns.map((col, colIdx) => {
                                if (showLaneSummary) {
                                  const isFirstCol = colIdx === 0;
                                  const colStates = rseStatesByColId.get(col.colId);
                                  const laneRseIdSet = new Set(laneRses.map((r) => r.rseId));
                                  const laneShare = computeColumnPerspectiveShares(
                                    colStates,
                                    colorMode,
                                    palette,
                                    laneRseIdSet,
                                    isFirstCol
                                  );
                                  const nonZero = laneShare.segments.filter((s) => s.count > 0);
                                  const shareTitle = nonZero
                                    .map((s) => `${s.label} ${s.pct}% (${s.count})`)
                                    .join(' · ');

                                  let changedInLane = 0;
                                  let cvInLane = 0;
                                  let sumAdded = 0;
                                  let sumRemoved = 0;
                                  let sumFindings = 0;
                                  let sumMicros = 0;
                                  const sumIsem = { CV: 0, EC: 0, UD: 0, NEW: 0, REM: 0 };
                                  const sumSge = { CV: 0, AV: 0, PV: 0 };

                                  for (const r of laneRses) {
                                    const st = colStates?.get(r.rseId);
                                    if (st?.presence === 'active' && st.statusCode) {
                                      if (st.statusCode === 'CV') cvInLane++;
                                      else if (st.statusCode !== 'BASE') changedInLane++;
                                    }

                                    const colMicros = col.versions.flatMap(
                                      (v) => microByVerKey.get(`${r.rseId}::${v.versionKey}`) ?? []
                                    );
                                    sumMicros += colMicros.length;

                                    const evs = col.versions
                                      .map((v) => eventByVerKey.get(`${r.rseId}::${v.versionKey}`))
                                      .filter(
                                        (e): e is RsePhaseEvent =>
                                          e !== undefined && (showCvCards || e.statusCode !== 'CV')
                                      );
                                    const ev = evs[evs.length - 1];
                                    if (ev) {
                                      const tab = getRseTabCountsForEvent(ev, dataset);
                                      sumAdded += tab.addedCount;
                                      sumRemoved += tab.removedCount;
                                      const ic = countEventIsemCategories(ev);
                                      sumIsem.CV += ic.CV;
                                      sumIsem.EC += ic.EC;
                                      sumIsem.UD += ic.UD;
                                      sumIsem.NEW += ic.NEW;
                                      sumIsem.REM += ic.REM;
                                      sumFindings += getCausesForEvent(ev, dataset).length;
                                    } else if (st?.presence === 'active' && st.statusCode === 'CV') {
                                      sumIsem.CV += 1;
                                    }
                                  }

                                  if (colorMode === 'variation') {
                                    for (const seg of laneShare.segments) {
                                      if (seg.key === 'CV') sumSge.CV = seg.count;
                                      if (seg.key === 'AV') sumSge.AV = seg.count;
                                      if (seg.key === 'PV') sumSge.PV = seg.count;
                                    }
                                  }

                                  const activeInLane = laneShare.activeCount;
                                  const summaryLine =
                                    laneShare.total === 0
                                      ? tr(lang, 'Noch keine aktiven Elemente', 'No active elements yet')
                                      : changedInLane > 0
                                        ? tr(lang, `${changedInLane} Änderungen · ${cvInLane} Übernahmen`, `${changedInLane} changes · ${cvInLane} carryovers`)
                                        : col.generationId === 'G_1'
                                          ? tr(lang, `Referenzstand (${activeInLane} TSE)`, `Baseline (${activeInLane} SSEs)`)
                                          : tr(lang, `${activeInLane} unverändert übernommen`, `${activeInLane} carried over unchanged`);

                                  return (
                                    <div
                                      key={`sum-${spurId}-${col.colId}`}
                                      data-node-key={
                                        isCollapsed ? `LANE::${spurId}::${col.colId}` : undefined
                                      }
                                      className="flex flex-col justify-center border-r border-slate-200/80 px-2 py-1.5 last:border-r-0 dark:border-slate-800"
                                    >
                                      {/* Top count tags (> 0 only) aligned with 5-slot card design */}
                                      {(activeInLane > 0 || sumMicros > 0 || sumFindings > 0) && (
                                        <div className="relative z-10 -mb-[1px] grid grid-cols-5 items-end gap-1 px-1.5 whitespace-nowrap">
                                          <div className="flex justify-start">
                                            {activeInLane > 0 && (
                                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-slate-300 bg-slate-50 px-1.5 py-[2px] font-mono text-[8.5px] font-bold leading-none text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                                <Box className="h-2.5 w-2.5 text-slate-500" />
                                                <span>{activeInLane}</span>
                                                {colorMode === 'variation' && sumAdded > 0 && (
                                                  <span className="text-emerald-700 dark:text-emerald-400">
                                                    +{sumAdded}
                                                  </span>
                                                )}
                                                {colorMode === 'variation' && sumRemoved > 0 && (
                                                  <span className="text-red-600 dark:text-red-400">
                                                    ×{sumRemoved}
                                                  </span>
                                                )}
                                              </span>
                                            )}
                                          </div>
                                          <div className="flex justify-center">
                                            {sumMicros > 0 && (
                                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-blue-300 bg-blue-50 px-1.5 py-[2px] font-mono text-[8.5px] font-bold leading-none text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                                                <RefreshCw className="h-2.5 w-2.5 text-blue-600 dark:text-blue-400" />
                                                <span>{sumMicros}</span>
                                              </span>
                                            )}
                                          </div>
                                          <div className="flex justify-center">
                                            {sumFindings > 0 && (
                                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-slate-300 bg-white px-1.5 py-[2px] font-mono text-[8.5px] font-extrabold leading-none text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
                                                <FlaskConical className="h-2.5 w-2.5 text-slate-950 dark:text-slate-100" />
                                                <span>{sumFindings}</span>
                                              </span>
                                            )}
                                          </div>
                                          <div />
                                          <div />
                                        </div>
                                      )}

                                      {/* Same z-10 plane as regular cards so SVG arrows stay behind */}
                                      <div className="relative z-10 rounded-lg border-[1.5px] border-indigo-300/90 bg-white px-2 py-1.5 shadow-2xs dark:border-indigo-800 dark:bg-slate-900">
                                        <div className="flex items-center gap-1 text-[10px]">
                                          <span className="truncate font-bold text-slate-800 dark:text-slate-100">
                                            {summaryLine}
                                          </span>
                                        </div>

                                        {laneShare.total > 0 && (
                                          <div className="mt-1">
                                            <div
                                              className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
                                              title={shareTitle}
                                            >
                                              {nonZero.map((seg, idx) => (
                                                <div
                                                  key={seg.key}
                                                  style={{
                                                    width: `${(seg.count / Math.max(1, laneShare.total)) * 100}%`,
                                                    backgroundColor: seg.bg,
                                                    borderRight:
                                                      idx < nonZero.length - 1
                                                        ? '1px solid rgba(255,255,255,0.65)'
                                                        : undefined,
                                                  }}
                                                />
                                              ))}
                                            </div>
                                            <CompactBarLegend segments={nonZero} />
                                          </div>
                                        )}
                                      </div>

                                      {/* Bottom register tags: BASE centered alone ONLY in Column 1 (G_1); fixed >0 slots in subsequent columns */}
                                      {isFirstCol ? (
                                        <div className="relative z-10 -mt-[1px] flex items-start justify-center px-1 whitespace-nowrap">
                                          {(() => {
                                            const baseCount =
                                              laneShare.segments.find((s) => s.key === 'BASE')
                                                ?.count ?? activeInLane;
                                            if (baseCount <= 0) return null;
                                            const sw = palette.BASE;
                                            return (
                                              <span
                                                style={{
                                                  backgroundColor: sw.bg,
                                                  borderColor: sw.border,
                                                  color: sw.text,
                                                }}
                                                className="rounded-b-md border border-t-0 px-2.5 py-[3.5px] font-mono text-[8.5px] font-bold leading-none whitespace-nowrap"
                                              >
                                                {colorMode === 'variation'
                                                  ? tr(lang, `G₁ Referenz ${baseCount}`, `G₁ Reference ${baseCount}`)
                                                  : `BASE ${baseCount}`}
                                              </span>
                                            );
                                          })()}
                                        </div>
                                      ) : colorMode === 'planning' ? (
                                        <div className="relative z-10 -mt-[1px] grid grid-cols-5 items-start gap-1 px-1 whitespace-nowrap">
                                          {(
                                            [
                                              { key: 'CV' as const, count: sumIsem.CV },
                                              { key: 'EC' as const, count: sumIsem.EC },
                                              { key: 'UD' as const, count: sumIsem.UD },
                                              { key: 'NEW' as const, count: sumIsem.NEW },
                                              { key: 'REM' as const, count: sumIsem.REM },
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
                                                      borderStyle: sw.dashed
                                                        ? 'dashed'
                                                        : 'solid',
                                                    }}
                                                    className="rounded-b-md border border-t-0 px-1.5 py-[3.5px] font-mono text-[8.5px] font-bold leading-none whitespace-nowrap"
                                                  >
                                                    {key} {count}
                                                  </span>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      ) : (
                                        <div className="relative z-10 -mt-[1px] grid grid-cols-3 items-start gap-1 px-2 whitespace-nowrap">
                                          {(
                                            [
                                              { kind: 'CV' as const, count: sumSge.CV },
                                              { kind: 'AV' as const, count: sumSge.AV },
                                              { kind: 'PV' as const, count: sumSge.PV },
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
                                                    className="rounded-b-md border border-t-0 px-2.5 py-[3.5px] font-mono text-[9.5px] font-bold leading-none whitespace-nowrap"
                                                  >
                                                    {kind} {count}
                                                  </span>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  );
                                }

                                if (!isCollapsed) {
                                  return (
                                    <div
                                      key={col.colId}
                                      className="border-r border-slate-200/60 px-2 py-1 last:border-r-0 dark:border-slate-700/60"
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
                                    className="border-r border-slate-200/70 px-2 py-1 text-center last:border-r-0 dark:border-slate-700/70"
                                  >
                                    {devCount > 0 ? (
                                      <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700 shadow-2xs dark:bg-slate-900 dark:text-slate-200">
                                        <span>{devCount} {tr(lang, 'Änderungen', 'Changes')}</span>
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
                                  const isRowMinimal = rowDetailLevel === 0;
                                  const isRowCompact = rowDetailLevel === 1;

                                  return (
                                    <div
                                      key={rse.rseId}
                                      data-rse-row={rse.rseId}
                                      style={{ gridTemplateColumns }}
                                      className={`grid items-stretch transition-colors ${
                                        isSelectedRow
                                          ? 'bg-blue-50/40 dark:bg-blue-950/20'
                                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/25'
                                      }`}
                                    >
                                      {/* RSE Row Label (no row-wide KOMBI highlight — KOMBI highlights ONLY directly participating tiles; shares tile font size & scaling!) */}
                                      <div
                                        data-sge-tile="true"
                                        className={`flex items-center justify-between gap-1 border-r border-slate-200 dark:border-slate-800 ${
                                          isRowMinimal
                                            ? 'px-1.5 py-[1px]'
                                            : isRowCompact
                                              ? 'px-2.5 py-1'
                                              : 'px-3 py-2'
                                        }`}
                                      >
                                        <button
                                          type="button"
                                          data-interactive-node="true"
                                          onClick={() => onSelectRse(rse.rseId)}
                                          className="min-w-0 flex-1 text-left"
                                        >
                                          {isRowMinimal ? (
                                            <div className="flex items-center gap-1.5 min-w-0">
                                              <span className="w-[38px] font-mono text-[10px] font-bold leading-tight text-slate-900 dark:text-white shrink-0">
                                                {rse.rseId}
                                              </span>
                                              <span
                                                className="min-w-0 flex-1 truncate text-[10px] font-medium leading-tight text-slate-700 dark:text-slate-300"
                                                title={rse.name}
                                              >
                                                {rse.name}
                                              </span>
                                            </div>
                                          ) : (
                                            <>
                                              <div className="flex items-center gap-1.5">
                                                <span
                                                  className={`font-mono font-bold text-slate-900 dark:text-white ${
                                                    isRowCompact ? 'text-[11px]' : 'text-[11.5px]'
                                                  }`}
                                                >
                                                  {rse.rseId}
                                                </span>
                                                {rse.currentKombiIds.map((kId) => {
                                                  const kCol = getKombiColor(kId, kombiColorMap);
                                                  return (
                                                    <span
                                                      key={kId}
                                                      style={{
                                                        backgroundColor: kCol.bg,
                                                        borderColor: kCol.stroke,
                                                        color: kCol.text,
                                                      }}
                                                      title={`${kId} – Funktionsintegration`}
                                                      className="rounded border px-1 py-0.2 font-mono text-[9px] font-bold"
                                                    >
                                                      {kId.replace('KOMBI-', 'K')}
                                                    </span>
                                                  );
                                                })}
                                              </div>
                                              <div
                                                className={`mt-0.5 line-clamp-2 font-medium leading-tight text-slate-700 dark:text-slate-300 ${
                                                  isRowCompact ? 'text-[11px]' : 'text-[11.5px]'
                                                }`}
                                                title={rse.name}
                                              >
                                                {rse.name}
                                              </div>
                                            </>
                                          )}
                                        </button>

                                        <div data-export-hide="true" className="flex items-center gap-0.5 shrink-0">
                                          {/* Per-RSE Deep Dive Toggle (Icon ONLY, no "DD" letters!) */}
                                          <button
                                            type="button"
                                            data-interactive-node="true"
                                            onClick={() => toggleRseDeepDive(rse.rseId)}
                                            aria-pressed={isRseDeepDive}
                                            aria-label={
                                              isRseDeepDive
                                                ? tr(lang, `Deep Dive für ${rse.rseId} beenden`, `Exit deep dive for ${rse.rseId}`)
                                                : tr(lang, `${rse.rseId} in den Deep Dive ausklappen`, `Expand ${rse.rseId} into deep dive`)
                                            }
                                            title={
                                              isRseDeepDive
                                                ? tr(lang, `Deep Dive für ${rse.rseId} beenden`, `Exit deep dive for ${rse.rseId}`)
                                                : tr(lang, `${rse.rseId} in den Deep Dive ausklappen`, `Expand ${rse.rseId} into deep dive`)
                                            }
                                            className={`inline-flex items-center justify-center rounded border transition-colors ${
                                              isRowMinimal ? 'h-[15px] w-[15px]' : 'h-5 w-5'
                                            } ${
                                              isRseDeepDive
                                                ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                                                : 'border-slate-200 bg-white text-slate-500 hover:border-indigo-400 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                            }`}
                                          >
                                            <Layers className={isRowMinimal ? 'h-2 w-2' : 'h-2.5 w-2.5'} />
                                          </button>

                                          {isEdit && (
                                            <button
                                              type="button"
                                              data-interactive-node="true"
                                              onClick={() => onOpenModal({ kind: 'edit-rse', rse })}
                                              title={tr(lang, `TSE ${rse.rseId} bearbeiten`, `Edit SSE ${rse.rseId}`)}
                                              className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 shrink-0"
                                            >
                                              <Edit3 className="h-3 w-3" />
                                            </button>
                                          )}
                                        </div>
                                      </div>

                                      {/* Version / Generation Cells: optional CV cards when showCvCards is ON; final E_{n,last} when generation collapsed */}
                                      {visibleColumns.map((col, colIdx) => {
                                        const isFirstCol = colIdx === 0;
                                        const nodeKey = `${rse.rseId}::${col.colId}`;
                                        const { activeEv, isSyntheticCv } = resolveCellForColumn(
                                          rse,
                                          col
                                        );

                                        // Pure CV (when toggle OFF in expanded view) or inactive -> CLEAN EMPTY CELL!
                                        if (!activeEv) {
                                          return (
                                            <div
                                              key={col.colId}
                                              className={`group/cell relative flex items-center justify-center border-r border-slate-100 last:border-r-0 dark:border-slate-800/70 ${
                                                isRowMinimal ? 'px-0.5 py-0 min-h-[19px]' : 'p-2'
                                              }`}
                                            >
                                              <span
                                                data-node-key={nodeKey}
                                                className="pointer-events-none h-1 w-1"
                                              />
                                              {isEdit && (
                                                <button
                                                  type="button"
                                                  data-interactive-node="true"
                                                  data-export-hide="true"
                                                  onClick={() =>
                                                    onOpenModal({
                                                      kind: 'upsert-event',
                                                      rseId: rse.rseId,
                                                      versionKey: col.primaryVersion.versionKey,
                                                    })
                                                  }
                                                  title={`Neuen Entwicklungsschritt für ${rse.rseId} in ${formatSgeCodeUnicode(col.labelTop)} anlegen`}
                                                  className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-slate-500 opacity-0 transition-opacity hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 group-hover/cell:opacity-100 dark:border-slate-700 dark:bg-slate-900"
                                                >
                                                  <Plus className="h-3 w-3" />
                                                  <span>+</span>
                                                </button>
                                              )}
                                            </div>
                                          );
                                        }

                                        // Active development tile (or CV tile when showCvCards is ON)
                                        const statusCode = activeEv.statusCode;
                                        const perspMarker = getPerspectiveMarker(
                                          statusCode,
                                          colorMode,
                                          palette
                                        );

                                        const linkedSteps = isSyntheticCv
                                          ? []
                                          : getStepsForEvent(activeEv, dataset);
                                        const primaryStep = linkedSteps[0];
                                        const isRemoved =
                                          statusCode === 'REM' ||
                                          (primaryStep?.stand || '')
                                            .toLowerCase()
                                            .includes('entfall');
                                        const isFinal = isSyntheticCv
                                          ? col.primaryVersion.sortOrder ===
                                              dataset.versions[dataset.versions.length - 1]
                                                ?.sortOrder && !isRemoved
                                          : isEventFinalState(activeEv, allRseEvents, primaryStep);
                                        const borderVisual = getCardBorderStyle(isFinal, isRemoved);

                                        const linkedCauses = isSyntheticCv
                                          ? []
                                          : getCausesForEvent(activeEv, dataset);
                                        const linkedLearnings = isSyntheticCv
                                          ? []
                                          : getLearningsForEvent(activeEv, dataset);
                                        const micros = col.versions.flatMap(
                                          (v) => microByVerKey.get(`${rse.rseId}::${v.versionKey}`) ?? []
                                        );
                                        const eventPhotos = isSyntheticCv
                                          ? []
                                          : getEventMediaList(
                                              activeEv.eventId,
                                              activeEv.mediaRef,
                                              mediaMap
                                            );
                                        const kombisAtNode = activeEv.kombiPartIds;
                                        const scopedKombiKeys = kombisAtNode.map(
                                          (k) => `${col.colId}::${k}`
                                        );
                                        // Column-scoped multi-color KOMBI hover highlight: each combination gets its own distinct color
                                        const matchedHoveredKombiColors = kombisAtNode
                                          .filter((k) => hoveredKombiSet.has(`${col.colId}::${k}`))
                                          .map((k) => {
                                            const kc = getKombiColor(k, kombiColorMap);
                                            return darkMode ? kc.darkStroke : kc.stroke;
                                          });
                                        const isKombiHighlighted =
                                          matchedHoveredKombiColors.length > 0;
                                        const kombiOutlineShadow = buildKombiOutlineBoxShadow(
                                          matchedHoveredKombiColors,
                                          isRowMinimal
                                        );
                                        const isHoverFaded =
                                          Boolean(hoveredDirectConnectedKeys) &&
                                          !hoveredDirectConnectedKeys!.has(nodeKey);

                                        // Same-column partner elements combined with this RSE (for Kompakt "Kombiniert mit:" menu & Deep Dive line)
                                        const kombiPartners: {
                                          rseId: string;
                                          rseName: string;
                                          laufnr: string;
                                          kombiId: string;
                                          kombiName: string;
                                        }[] = [];
                                        if (kombisAtNode.length > 0) {
                                          const colStates = rseStatesByColId.get(col.colId);
                                          const seenPartnerPairs = new Set<string>();
                                          for (const kId of kombisAtNode) {
                                            const kMeta = kombiById.get(kId);
                                            const candidateIds = new Set<string>();
                                            // 1) Any RSE with an event in this column carrying kId
                                            for (const otherRse of dataset.rseList) {
                                              if (otherRse.rseId === rse.rseId) continue;
                                              const hasColEv = col.versions.some((v) =>
                                                eventByVerKey
                                                  .get(`${otherRse.rseId}::${v.versionKey}`)
                                                  ?.kombiPartIds.includes(kId)
                                              );
                                              if (hasColEv) {
                                                candidateIds.add(otherRse.rseId);
                                                continue;
                                              }
                                              const st = colStates?.get(otherRse.rseId);
                                              if (
                                                st &&
                                                (st.presence === 'active' ||
                                                  st.presence === 'removed_here') &&
                                                st.kombiIdsAtVersion.includes(kId)
                                              ) {
                                                candidateIds.add(otherRse.rseId);
                                              }
                                            }
                                            // 2) Fallback from KOMBI master involvedRseIds if active in this column
                                            if (kMeta) {
                                              for (const pId of kMeta.involvedRseIds) {
                                                if (pId === rse.rseId) continue;
                                                const st = colStates?.get(pId);
                                                if (
                                                  !st ||
                                                  st.presence === 'active' ||
                                                  st.presence === 'removed_here'
                                                ) {
                                                  candidateIds.add(pId);
                                                }
                                              }
                                            }
                                            for (const pId of Array.from(candidateIds).sort((a, b) =>
                                              a.localeCompare(b, 'de', { numeric: true })
                                            )) {
                                              const pairKey = `${kId}::${pId}`;
                                              if (seenPartnerPairs.has(pairKey)) continue;
                                              seenPartnerPairs.add(pairKey);
                                              const pSeq = tileNumberByNodeKey.get(
                                                `${pId}::${col.primaryVersion.versionKey}`
                                              );
                                              const pMaster = rseById.get(pId);
                                              kombiPartners.push({
                                                rseId: pId,
                                                rseName: pMaster?.name || pId,
                                                laufnr:
                                                  pSeq !== undefined
                                                    ? String(pSeq)
                                                    : stripRsePrefix(pId),
                                                kombiId: kId,
                                                kombiName: kMeta?.partName || kId,
                                              });
                                            }
                                          }
                                        }
                                        const matrixSwatch = getSwatchForStatus(
                                          statusCode,
                                          colorMode,
                                          palette,
                                          rse.currentLifecycle
                                        );

                                        // Unique micro-iteration boxes for Deep Dive "Mikro-Iteration Box A_n" line
                                        const uniqueMicroBoxLabels = Array.from(
                                          new Set(
                                            micros
                                              .map((m) => (m.detailBox || m.subVersionId || m.id).trim())
                                              .filter(Boolean)
                                          )
                                        );

                                        const refCounts = countReferencesByVariation(activeEv.references);
                                        const isemCounts = countEventIsemCategories(activeEv);
                                        const rseTab = getRseTabCountsForEvent(activeEv, dataset);
                                        const incomingArrow = primaryIncomingArrowByNodeKey.get(nodeKey);

                                        const isIndividuallyExpanded =
                                          expandedCards.has(nodeKey) ||
                                          (detailLevel < 3 && (isRseDeepDive || isLaneDeepDive));
                                        const isExpanded =
                                          !isRowMinimal &&
                                          (expandedCards.has(nodeKey) || rowDetailLevel === 3);
                                        const activeSubTab = cardActiveTab[nodeKey] ?? 'causes';

                                        const explicitShortTitle = activeEv.shortTitle?.trim() || '';
                                        const fullCardTitle =
                                          explicitShortTitle ||
                                          primaryStep?.title ||
                                          activeEv.stateDescription ||
                                          rse.name;
                                        const compactCardTitle =
                                          explicitShortTitle ||
                                          makeCompactHeadline(
                                            primaryStep?.title ||
                                              activeEv.stateDescription ||
                                              rse.name,
                                            rse.name
                                          );
                                        const sublineLeft =
                                          primaryStep?.stepType ||
                                          (incomingArrow
                                            ? getEdgeStyle(incomingArrow.category, lang).shortLabel
                                            : perspMarker.shortCode);
                                        const tileSeqNum = tileNumberByNodeKey.get(
                                          `${rse.rseId}::${col.primaryVersion.versionKey}`
                                        );
                                        const seqLabel =
                                          tileSeqNum !== undefined ? `#${tileSeqNum}` : stripRsePrefix(rse.rseId);

                                        const renderKennungOrLaufnr = () =>
                                          labelMode === 'laufnummer' ? (
                                            <span className="font-mono font-extrabold leading-none tabular-nums">
                                              {tileSeqNum ?? '—'}
                                            </span>
                                          ) : (
                                            <SgeIndexSpan
                                              code={col.labelTop}
                                              sup={stripRsePrefix(rse.rseId)}
                                            />
                                          );

                                        const matchesCategoryFilter =
                                          colorMode === 'planning'
                                            ? activeColorFilters.length === 0 ||
                                              activeColorFilters.some((g) =>
                                                g === 'KOMBI'
                                                  ? kombisAtNode.length > 0
                                                  : statusCodeToColorGroup(statusCode) === g
                                              )
                                            : (activeVariationFilters.length === 0 ||
                                                activeVariationFilters.includes(
                                                  statusCodeToSgeFilterGroup(statusCode)
                                                )) &&
                                              (!activeColorFilters.includes('KOMBI') ||
                                                kombisAtNode.length > 0);

                                        const matchesLifecycleFilter =
                                          activeLifecycleFilters.length === 0 ||
                                          activeLifecycleFilters.some((lf) => {
                                            if (lf === 'removed') return isRemoved;
                                            if (lf === 'final') return isFinal && !isRemoved;
                                            return !isFinal && !isRemoved;
                                          });

                                        const matchesFilter =
                                          matchesCategoryFilter && matchesLifecycleFilter;

                                        const verIdx = versionIndexByKey.get(
                                          col.primaryVersion.versionKey
                                        );
                                        const flapCount = linkedCauses.length;

                                        const collapseSingleCard = () => {
                                          setExpandedCards((prev) => {
                                            if (!prev.has(nodeKey)) return prev;
                                            const next = new Set(prev);
                                            next.delete(nodeKey);
                                            return next;
                                          });
                                          if (isRseDeepDive) {
                                            setDeepDiveRses((prev) => {
                                              const next = new Set(prev);
                                              next.delete(rse.rseId);
                                              return next;
                                            });
                                          }
                                          if (isLaneDeepDive) {
                                            setDeepDiveLanes((prev) => {
                                              const next = new Set(prev);
                                              next.delete(spurId);
                                              return next;
                                            });
                                          }
                                        };

                                        const openStage3 = (causeIdx: number) => {
                                          setTooltip(null);
                                          setStage3Focus({
                                            nodeKey,
                                            rse,
                                            event: activeEv!,
                                            version: col.primaryVersion,
                                            primaryStep,
                                            causes: linkedCauses,
                                            learnings: linkedLearnings,
                                            micros,
                                            activeIndex: causeIdx,
                                          });
                                        };

                                        // DETAIL LEVEL 0 (MINIMAL): Ultra-compact row with Matrix-colored Kennung/Laufnummer badge (toggleable)
                                        // + uniform "Kombiniert mit:" menu directly below the clicked combined tile (same across all views 0–3)
                                        if (isRowMinimal) {
                                          const isMinimalKombiMenuOpen =
                                            kombiMenuNodeKey === nodeKey && kombiPartners.length > 0;
                                          return (
                                            <div
                                              key={col.colId}
                                              className="group/cell relative flex items-center justify-center border-r border-slate-100 px-1 py-[1px] min-h-[19px] last:border-r-0 dark:border-slate-800/70"
                                            >
                                              <button
                                                type="button"
                                                data-node-key={nodeKey}
                                                data-interactive-node="true"
                                                data-sge-tile="true"
                                                onClick={() => {
                                                  setSelectedNodeKey(nodeKey);
                                                  if (kombiPartners.length > 0) {
                                                    setKombiMenuNodeKey((prev) =>
                                                      prev === nodeKey ? null : nodeKey
                                                    );
                                                  } else {
                                                    setKombiMenuNodeKey(null);
                                                  }
                                                  onSelectRse(rse.rseId, verIdx, 'overview');
                                                }}
                                                onMouseEnter={(e) => {
                                                  setHoveredNodeKey(nodeKey);
                                                  if (scopedKombiKeys.length > 0) {
                                                    setHoveredKombiIds(scopedKombiKeys);
                                                  }
                                                  const c0 = linkedCauses[0];
                                                  setTooltip({
                                                    x: e.clientX,
                                                    y: e.clientY,
                                                    badge: perspMarker.shortCode,
                                                    badgeSwatch: {
                                                      bg: perspMarker.bg,
                                                      border: perspMarker.border,
                                                      text: perspMarker.text,
                                                      dashed: isRemoved,
                                                    },
                                                    title: `${stripRsePrefix(rse.rseId)} · ${fullCardTitle}`,
                                                    subtitle: `${formatSgeCodeUnicode(col.labelTop)} · ${laneName} (${seqLabel})`,
                                                    description:
                                                      activeEv?.stateDescription ||
                                                      rse.functionSummary,
                                                    rationale: activeEv?.rationale || undefined,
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
                                                  setHoveredKombiIds([]);
                                                  setTooltip(null);
                                                }}
                                                style={{
                                                  ...(showMinimalColors
                                                    ? {
                                                        backgroundColor: matrixSwatch.bg,
                                                        borderColor: matrixSwatch.border,
                                                        color: matrixSwatch.text,
                                                        borderWidth: '1.25px',
                                                        borderStyle:
                                                          isRemoved || matrixSwatch.dashed
                                                            ? 'dashed'
                                                            : 'solid',
                                                      }
                                                    : {
                                                        borderColor: borderVisual.borderColor,
                                                        borderWidth: '1.25px',
                                                        borderStyle: borderVisual.borderStyle,
                                                      }),
                                                  ...(kombiOutlineShadow
                                                    ? { boxShadow: kombiOutlineShadow }
                                                    : {}),
                                                }}
                                                className={`relative z-10 inline-flex min-h-[16px] items-center justify-center rounded-[4px] px-1.5 py-[1.5px] font-mono text-[9.5px] font-extrabold leading-none shadow-2xs transition-all ${
                                                  !showMinimalColors
                                                    ? `${borderVisual.bgClass} text-slate-900 dark:text-white`
                                                    : ''
                                                } ${
                                                  !matchesFilter
                                                    ? 'opacity-20 hover:opacity-85'
                                                    : isHoverFaded
                                                      ? 'opacity-[0.68]'
                                                      : 'opacity-100'
                                                } ${
                                                  isKombiHighlighted
                                                    ? 'shadow-sm'
                                                    : hoveredNodeKey === nodeKey ||
                                                        stage3Focus?.nodeKey === nodeKey
                                                      ? 'ring-2 ring-slate-900/80 ring-offset-1 dark:ring-white'
                                                      : 'hover:shadow-sm'
                                                }`}
                                              >
                                                {renderKennungOrLaufnr()}
                                              </button>
                                              {isMinimalKombiMenuOpen && (
                                                <div
                                                  data-interactive-node="true"
                                                  onClick={(e) => e.stopPropagation()}
                                                  className="absolute left-1/2 top-full z-40 mt-1 min-w-[210px] -translate-x-1/2 rounded-lg border border-slate-300 bg-white/98 p-2 shadow-xl dark:border-slate-600 dark:bg-slate-900/98"
                                                >
                                                  <div className="mb-1 flex items-center justify-between gap-1 border-b border-slate-200/80 pb-1 dark:border-slate-700/80">
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                                      <Link2 className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                                                      <span>{tr(lang, 'Kombiniert mit:', 'Combined with:')}</span>
                                                    </span>
                                                    <button
                                                      type="button"
                                                      data-export-hide="true"
                                                      onClick={() => setKombiMenuNodeKey(null)}
                                                      title={tr(lang, 'Schließen', 'Close')}
                                                      className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                                                    >
                                                      <X className="h-3 w-3" />
                                                    </button>
                                                  </div>
                                                  <div className="flex flex-col gap-1">
                                                    {kombiPartners.map((partner) => {
                                                      const pCol = getKombiColor(
                                                        partner.kombiId,
                                                        kombiColorMap
                                                      );
                                                      return (
                                                        <button
                                                          key={`kmenu-min-${partner.kombiId}-${partner.rseId}`}
                                                          type="button"
                                                          onMouseEnter={() =>
                                                            setHoveredKombiIds([
                                                              `${col.colId}::${partner.kombiId}`,
                                                            ])
                                                          }
                                                          onMouseLeave={() => setHoveredKombiIds([])}
                                                          onClick={() => {
                                                            setSelectedNodeKey(
                                                              `${partner.rseId}::${col.colId}`
                                                            );
                                                            onSelectRse(
                                                              partner.rseId,
                                                              verIdx,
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
                                                                code={col.labelTop}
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
                                            </div>
                                          );
                                        }

                                        const hasAnyTopTag =
                                          rseTab.totalRse > 0 ||
                                          micros.length > 0 ||
                                          flapCount > 0 ||
                                          linkedLearnings.length > 0 ||
                                          kombisAtNode.length > 0;

                                        const isKombiMenuOpen =
                                          kombiMenuNodeKey === nodeKey &&
                                          kombiPartners.length > 0;

                                        return (
                                          <div
                                            key={col.colId}
                                            className={`group/cell relative flex flex-col justify-center border-r border-slate-100 last:border-r-0 dark:border-slate-800/70 ${
                                              isRowCompact
                                                ? showKombiLines
                                                  ? 'pl-5 pr-2 py-1'
                                                  : 'px-2 py-1'
                                                : showKombiLines
                                                  ? 'pl-5 pr-2.5 py-1.5'
                                                  : 'px-2.5 py-1.5'
                                            }`}
                                          >
                                            <div
                                              data-sge-tile="true"
                                              className={`relative transition-opacity duration-150 ${
                                                !matchesFilter
                                                  ? 'opacity-20 hover:opacity-85'
                                                  : isHoverFaded
                                                    ? 'opacity-[0.68]'
                                                    : 'opacity-100'
                                              }`}
                                            >
                                              {/* TOP-EDGE COLLISION-FREE TAGS (Views 1–3): left group = RSE/Mikro/Befunde/Learnings, right group = KOMBI tags (never overlaps Learning tag!) */}
                                              {hasAnyTopTag && (
                                                <div
                                                  data-interactive-node="true"
                                                  onClick={(e) => e.stopPropagation()}
                                                  className="relative z-20 -mb-[1px] flex items-end justify-between gap-1 px-1.5 whitespace-nowrap"
                                                >
                                                  <div className="flex min-w-0 items-end gap-1">
                                                    {/* Slot 1: Anzahl RSE */}
                                                    {rseTab.totalRse > 0 && (
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setSelectedNodeKey(nodeKey);
                                                          onSelectRse(rse.rseId, verIdx, 'overview');
                                                        }}
                                                        title={
                                                          colorMode === 'planning'
                                                            ? tr(lang, `${rseTab.totalRse} betroffene Systemelemente – Details öffnen`, `${rseTab.totalRse} affected system elements – open details`)
                                                            : tr(lang, `${rseTab.totalRse} betroffene Systemelemente${rseTab.addedCount ? `, +${rseTab.addedCount} neu` : ''}${rseTab.removedCount ? `, ×${rseTab.removedCount} entfallen` : ''} – Details öffnen`, `${rseTab.totalRse} affected system elements${rseTab.addedCount ? `, +${rseTab.addedCount} new` : ''}${rseTab.removedCount ? `, ×${rseTab.removedCount} removed` : ''} – open details`)
                                                        }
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

                                                    {/* Slot 2: Anzahl Mikro-Iterationen */}
                                                    {micros.length > 0 && (
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setSelectedNodeKey(nodeKey);
                                                          onSelectRse(rse.rseId, verIdx, 'micros');
                                                        }}
                                                        title={tr(
                                                          lang,
                                                          `${micros.length} Mikro-Iterationen${uniqueMicroBoxLabels.length > 0 ? ` (${uniqueMicroBoxLabels.join(', ')})` : ''} – direkt zu Mikro-Iterationen springen`,
                                                          `${micros.length} micro-iterations${uniqueMicroBoxLabels.length > 0 ? ` (${uniqueMicroBoxLabels.join(', ')})` : ''} – jump to micro-iterations`
                                                        )}
                                                        className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-blue-300 bg-blue-50 px-1.5 py-[2.5px] font-mono text-[8.5px] font-bold leading-none text-blue-800 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                                                      >
                                                        <RefreshCw className="h-2.5 w-2.5 shrink-0 text-blue-600 dark:text-blue-400" />
                                                        <span className="tabular-nums">{micros.length}</span>
                                                      </button>
                                                    )}

                                                    {/* Slot 3: Tests / Ursachen / Befunde */}
                                                    {flapCount > 0 && (
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setSelectedNodeKey(nodeKey);
                                                          onSelectRse(rse.rseId, verIdx, 'causes');
                                                        }}
                                                        title={tr(
                                                          lang,
                                                          `${flapCount} Tests, Ursachen & Befunde – direkt zu Befunden springen`,
                                                          `${flapCount} tests, causes & findings – jump to findings`
                                                        )}
                                                        className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-slate-300 bg-white px-1.5 py-[2.5px] font-mono text-[8.5px] font-extrabold leading-none text-slate-950 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                                                      >
                                                        <FlaskConical className="h-2.5 w-2.5 shrink-0 text-slate-950 dark:text-slate-100" />
                                                        <span className="tabular-nums">{flapCount}</span>
                                                      </button>
                                                    )}

                                                    {/* Slot 4: Learnings */}
                                                    {linkedLearnings.length > 0 && (
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          setSelectedNodeKey(nodeKey);
                                                          onSelectRse(rse.rseId, verIdx, 'learnings');
                                                        }}
                                                        title={tr(
                                                          lang,
                                                          `${linkedLearnings.length} Methodik-Learnings (${linkedLearnings.map((l) => l.id).join(', ')}) – direkt zu Learnings springen`,
                                                          `${linkedLearnings.length} methodology learnings (${linkedLearnings.map((l) => l.id).join(', ')}) – jump to learnings`
                                                        )}
                                                        className="inline-flex shrink-0 items-center gap-0.5 rounded-t-md border border-b-0 border-indigo-300 bg-indigo-50 px-1.5 py-[2.5px] font-mono text-[8.5px] font-bold leading-none text-indigo-800 transition-colors hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200"
                                                      >
                                                        <Lightbulb className="h-2.5 w-2.5 shrink-0 text-indigo-600 dark:text-indigo-300" />
                                                        <span className="tabular-nums">{linkedLearnings.length}</span>
                                                      </button>
                                                    )}
                                                  </div>

                                                  {/* Right group: Kombi tags (distinct consistent color per KOMBI-xx, collision-free) */}
                                                  {kombisAtNode.length > 0 && (
                                                    <div className="flex shrink-0 items-end gap-0.5">
                                                      {kombisAtNode.map((kId) => {
                                                        const kCol = getKombiColor(kId, kombiColorMap);
                                                        return (
                                                          <button
                                                            key={kId}
                                                            type="button"
                                                            onMouseEnter={() => {
                                                              setHoveredNodeKey(nodeKey);
                                                              setHoveredKombiIds([`${col.colId}::${kId}`]);
                                                            }}
                                                            onMouseLeave={() => {
                                                              setHoveredNodeKey(null);
                                                              setHoveredKombiIds([]);
                                                            }}
                                                            onClick={() => {
                                                              setSelectedNodeKey(nodeKey);
                                                              if (kombiPartners.length > 0) {
                                                                setKombiMenuNodeKey((prev) =>
                                                                  prev === nodeKey ? null : nodeKey
                                                                );
                                                              }
                                                              onSelectRse(rse.rseId, verIdx, 'kombi');
                                                            }}
                                                            style={{
                                                              backgroundColor: kCol.bg,
                                                              borderColor: kCol.stroke,
                                                              color: kCol.text,
                                                            }}
                                                            title={`${kId} – direkt zur Bauteil-Integration springen`}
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

                                              {/* CARD BODY: Uniform 1.5px border, pale green fill for final tiles, multi-color KOMBI outline on hover without overlapping tags */}
                                              <div
                                                data-node-key={nodeKey}
                                                data-interactive-node="true"
                                                role="button"
                                                tabIndex={0}
                                                onClick={() => {
                                                  setSelectedNodeKey(nodeKey);
                                                  if (kombiPartners.length > 0) {
                                                    setKombiMenuNodeKey((prev) =>
                                                      prev === nodeKey ? null : nodeKey
                                                    );
                                                  } else {
                                                    setKombiMenuNodeKey(null);
                                                  }
                                                  onSelectRse(rse.rseId, verIdx, 'overview');
                                                }}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    setSelectedNodeKey(nodeKey);
                                                    if (kombiPartners.length > 0) {
                                                      setKombiMenuNodeKey((prev) =>
                                                        prev === nodeKey ? null : nodeKey
                                                      );
                                                    } else {
                                                      setKombiMenuNodeKey(null);
                                                    }
                                                    onSelectRse(rse.rseId, verIdx, 'overview');
                                                  }
                                                }}
                                                onMouseEnter={(e) => {
                                                  setHoveredNodeKey(nodeKey);
                                                  if (scopedKombiKeys.length > 0) {
                                                    setHoveredKombiIds(scopedKombiKeys);
                                                  }
                                                  if (isExpanded) return;
                                                  const c0 = linkedCauses[0];
                                                  setTooltip({
                                                    x: e.clientX,
                                                    y: e.clientY,
                                                    badge: perspMarker.shortCode,
                                                    badgeSwatch: {
                                                      bg: perspMarker.bg,
                                                      border: perspMarker.border,
                                                      text: perspMarker.text,
                                                      dashed: isRemoved,
                                                    },
                                                    title: `${stripRsePrefix(rse.rseId)} · ${fullCardTitle}`,
                                                    subtitle: `${formatSgeCodeUnicode(col.labelTop)} · ${laneName} (${seqLabel})`,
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
                                                  setHoveredKombiIds([]);
                                                  setTooltip(null);
                                                }}
                                                style={{
                                                  borderColor: isKombiHighlighted
                                                    ? matchedHoveredKombiColors[0]
                                                    : borderVisual.borderColor,
                                                  borderWidth: `${borderVisual.borderWidth}px`,
                                                  borderStyle: borderVisual.borderStyle,
                                                  ...(kombiOutlineShadow
                                                    ? { boxShadow: kombiOutlineShadow }
                                                    : {}),
                                                }}
                                                className={`relative z-10 overflow-hidden rounded-xl p-0 text-left shadow-xs transition-all ${
                                                  borderVisual.bgClass
                                                } ${
                                                  isKombiHighlighted
                                                    ? 'shadow-md'
                                                    : hoveredNodeKey === nodeKey ||
                                                        stage3Focus?.nodeKey === nodeKey
                                                      ? 'ring-2 ring-slate-900/80 ring-offset-1 dark:ring-white'
                                                      : 'hover:shadow-md'
                                                }`}
                                              >
                                                {/* DETAIL LEVEL 1 (KOMPAKT): Enlarged Kennung/Laufnr. mini-tile flush top-left, left & bottom-left! */}
                                                {isRowCompact ? (
                                                  <div className="flex items-stretch">
                                                    <div className="flex shrink-0 min-w-[54px] items-center justify-center self-stretch border-r border-slate-300/90 bg-slate-50/90 px-2.5 py-2 text-[13.5px] font-extrabold leading-none text-slate-900 dark:border-slate-600 dark:bg-slate-800/90 dark:text-white">
                                                      {renderKennungOrLaufnr()}
                                                    </div>

                                                    <div className="flex min-w-0 flex-1 items-center justify-between gap-1.5 px-2.5 py-1.5">
                                                      <h4 className="min-w-0 flex-1 line-clamp-2 text-[11px] font-bold leading-tight text-slate-900 dark:text-white">
                                                        {compactCardTitle}
                                                      </h4>

                                                      {((isExpanded && isIndividuallyExpanded) ||
                                                        (isEdit && !isSyntheticCv)) && (
                                                        <div data-export-hide="true" className="flex items-center gap-0.5 shrink-0">
                                                          {isExpanded && isIndividuallyExpanded && (
                                                            <button
                                                              type="button"
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                collapseSingleCard();
                                                              }}
                                                              title={tr(lang, 'Kachel wieder einklappen', 'Collapse tile')}
                                                              className="inline-flex h-4 w-4 items-center justify-center rounded border border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200"
                                                            >
                                                              <Minimize2 className="h-2.5 w-2.5" />
                                                            </button>
                                                          )}
                                                          {isEdit && !isSyntheticCv && (
                                                            <>
                                                              <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                  e.stopPropagation();
                                                                  setQuickPhotoEventId(activeEv.eventId);
                                                                  quickPhotoInputRef.current?.click();
                                                                }}
                                                                title={tr(lang, `Foto zu ${seqLabel} hinzufügen`, `Add photo to ${seqLabel}`)}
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
                                                                title={tr(lang, 'Schritt / Soll-Ist bearbeiten', 'Edit step / target-actual')}
                                                                className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                              >
                                                                <Edit3 className="h-2.5 w-2.5" />
                                                              </button>
                                                            </>
                                                          )}
                                                        </div>
                                                      )}
                                                    </div>
                                                  </div>
                                                ) : (
                                                  <>
                                                    {/* DETAIL LEVEL 2 (STANDARD) & 3 (DEEP DIVE): Enlarged Kennung/Laufnr. mini-tile flush top-left corner! */}
                                                    <div className="flex items-start justify-between gap-1">
                                                      <div className="flex items-center gap-2 min-w-0">
                                                        <span className="inline-flex shrink-0 min-w-[58px] items-center justify-center rounded-br-lg border-b border-r border-slate-300/90 bg-slate-50/90 px-2.5 py-1.5 text-[13.5px] font-extrabold leading-none text-slate-900 dark:border-slate-600 dark:bg-slate-800/90 dark:text-white">
                                                          {renderKennungOrLaufnr()}
                                                        </span>
                                                        <span className="truncate py-1 font-sans text-[9.5px] font-medium text-slate-500 dark:text-slate-400">
                                                          {laneName}
                                                        </span>
                                                        {isEdit && !isSyntheticCv && (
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
                                                        )}
                                                      </div>

                                                      <div data-export-hide="true" className="flex items-center gap-1 pr-2 pt-1.5 shrink-0">
                                                        {isExpanded && isIndividuallyExpanded && (
                                                          <button
                                                            type="button"
                                                            onClick={(e) => {
                                                              e.stopPropagation();
                                                              collapseSingleCard();
                                                            }}
                                                            title={tr(lang, 'Diese Kachel einklappen', 'Collapse this tile')}
                                                            aria-label={tr(lang, 'Diese Kachel einklappen', 'Collapse this tile')}
                                                            className="inline-flex h-4 w-4 items-center justify-center rounded border border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                                                          >
                                                            <Minimize2 className="h-2.5 w-2.5" />
                                                          </button>
                                                        )}
                                                        {eventPhotos.length > 0 && (
                                                          <span
                                                            title={`${eventPhotos.length} Foto(s)`}
                                                            className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1 py-0.5 font-mono text-[9px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                          >
                                                            <Camera className="h-2.5 w-2.5" />
                                                            {eventPhotos.length}
                                                          </span>
                                                        )}
                                                        {isEdit && !isSyntheticCv && (
                                                          <>
                                                            <button
                                                              type="button"
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                setQuickPhotoEventId(activeEv.eventId);
                                                                quickPhotoInputRef.current?.click();
                                                              }}
                                                              title={`Foto zu ${seqLabel} hinzufügen`}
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
                                                              title={tr(lang, 'Schritt / Soll-Ist bearbeiten', 'Edit step / target-actual')}
                                                              className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                            >
                                                              <Edit3 className="h-2.5 w-2.5" />
                                                            </button>
                                                          </>
                                                        )}
                                                      </div>
                                                    </div>

                                                    {/* FULL-WIDTH TITLE + DIRECT DESCRIPTION AREA (shortTitle bold headline, stateDescription directly below) */}
                                                    <div className="mt-1.5 w-full px-2.5">
                                                      <h4 className="w-full line-clamp-2 text-[11.5px] font-bold leading-snug text-slate-900 dark:text-white">
                                                        {rowDetailLevel === 2
                                                          ? compactCardTitle
                                                          : fullCardTitle}
                                                      </h4>

                                                      {(() => {
                                                        const shownHeadline =
                                                          rowDetailLevel === 2
                                                            ? compactCardTitle
                                                            : fullCardTitle;
                                                        const descText =
                                                          activeEv.stateDescription &&
                                                          activeEv.stateDescription.trim() !==
                                                            shownHeadline.trim()
                                                            ? activeEv.stateDescription
                                                            : rse.functionSummary &&
                                                                rse.functionSummary.trim() !==
                                                                  shownHeadline.trim()
                                                              ? rse.functionSummary
                                                              : '';
                                                        if (!descText) return null;
                                                        return (
                                                          <p className="mt-1 w-full line-clamp-2 text-[10.5px] leading-snug text-slate-600 dark:text-slate-300">
                                                            {descText}
                                                          </p>
                                                        );
                                                      })()}

                                                      {/* LEVEL 3 (DEEP DIVE): Dedicated written-out lines directly below description (ONLY if present / > 0) */}
                                                      {rowDetailLevel === 3 &&
                                                        (uniqueMicroBoxLabels.length > 0 ||
                                                          linkedLearnings.length > 0 ||
                                                          kombiPartners.length > 0) && (
                                                          <div
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="mt-1.5 space-y-1 text-[10px]"
                                                          >
                                                            {uniqueMicroBoxLabels.length > 0 && (
                                                              <button
                                                                type="button"
                                                                onClick={() =>
                                                                  onSelectRse(rse.rseId, verIdx, 'micros')
                                                                }
                                                                className="flex w-full items-center gap-1 text-left font-medium text-blue-800 hover:underline dark:text-blue-300"
                                                              >
                                                                <RefreshCw className="h-2.5 w-2.5 shrink-0 text-blue-600 dark:text-blue-400" />
                                                                <span className="truncate">
                                                                  {tr(lang, 'Mikro-Iteration', 'Micro-Iteration')}{' '}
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
                                                                    onClick={() =>
                                                                      onSelectRse(
                                                                        rse.rseId,
                                                                        verIdx,
                                                                        'learnings'
                                                                      )
                                                                    }
                                                                    title={`${l.id}: ${l.title}`}
                                                                    className="rounded bg-indigo-50 px-1 py-[1px] font-mono text-[8.5px] font-bold text-indigo-700 ring-1 ring-indigo-200/80 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800"
                                                                  >
                                                                    {l.id}
                                                                  </button>
                                                                ))}
                                                              </div>
                                                            )}

                                                            {kombiPartners.length > 0 && (
                                                              <div className="flex flex-wrap items-center gap-1">
                                                                <span className="font-semibold text-teal-800 dark:text-teal-300">
                                                                  {tr(lang, 'Kombination mit:', 'Combined with:')}
                                                                </span>
                                                                {kombiPartners.map((partner) => {
                                                                  const pCol = getKombiColor(
                                                                    partner.kombiId,
                                                                    kombiColorMap
                                                                  );
                                                                  return (
                                                                    <button
                                                                      key={`${partner.kombiId}-${partner.rseId}`}
                                                                      type="button"
                                                                      onMouseEnter={() =>
                                                                        setHoveredKombiIds([
                                                                          `${col.colId}::${partner.kombiId}`,
                                                                        ])
                                                                      }
                                                                      onMouseLeave={() =>
                                                                        setHoveredKombiIds([])
                                                                      }
                                                                      onClick={() => {
                                                                        setSelectedNodeKey(
                                                                          `${partner.rseId}::${col.colId}`
                                                                        );
                                                                        onSelectRse(
                                                                          partner.rseId,
                                                                          verIdx,
                                                                          'kombi'
                                                                        );
                                                                      }}
                                                                      style={{
                                                                        backgroundColor: pCol.bg,
                                                                        borderColor: pCol.stroke,
                                                                        color: pCol.text,
                                                                      }}
                                                                      title={tr(
                                                                        lang,
                                                                        `${partner.kombiId}: Partner ${stripRsePrefix(partner.rseId)} (${partner.rseName}) öffnen`,
                                                                        `${partner.kombiId}: Open partner ${stripRsePrefix(partner.rseId)} (${partner.rseName})`
                                                                      )}
                                                                      className="inline-flex items-center rounded border px-1 py-[1px] font-mono text-[8.5px] font-extrabold leading-none hover:brightness-95"
                                                                    >
                                                                      {labelMode === 'laufnummer' ? (
                                                                        <span>{partner.laufnr}</span>
                                                                      ) : (
                                                                        <SgeIndexSpan
                                                                          code={col.labelTop}
                                                                          sup={stripRsePrefix(
                                                                            partner.rseId
                                                                          )}
                                                                        />
                                                                      )}
                                                                    </button>
                                                                  );
                                                                })}
                                                              </div>
                                                            )}
                                                          </div>
                                                        )}

                                                      <div className="mt-1 w-full truncate pb-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                                                        {sublineLeft} ·{' '}
                                                        <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                                                          {seqLabel}
                                                        </span>
                                                      </div>
                                                    </div>

                                                    {/* OPTIONAL DEEP DIVE RATIONALE / METRICS AREA */}
                                                    {((rowDetailLevel === 3 && activeEv.rationale) ||
                                                      activeEv.plannedValue ||
                                                      activeEv.actualValue) && (
                                                      <div className="w-full space-y-1 border-t border-slate-100 px-2.5 pb-2 pt-1.5 dark:border-slate-800">
                                                        {rowDetailLevel === 3 && activeEv.rationale && (
                                                          <p className="w-full line-clamp-2 text-[10px] italic text-slate-500 dark:text-slate-400">
                                                            {tr(lang, 'Begründung:', 'Rationale:')} {activeEv.rationale}
                                                          </p>
                                                        )}

                                                        {(activeEv.plannedValue ||
                                                          activeEv.actualValue) && (
                                                          <div className="flex w-full items-center justify-between gap-1 rounded-md bg-slate-50 px-1.5 py-0.5 font-mono text-[9.5px] text-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
                                                            <span className="truncate font-sans font-medium text-slate-500">
                                                              {activeEv.metricLabel || tr(lang, 'Kennwert', 'Metric')}
                                                            </span>
                                                            <span className="shrink-0 font-bold">
                                                              {tr(lang, 'Soll', 'Target')} {activeEv.plannedValue || '—'} →
                                                              {tr(lang, 'Ist', 'Actual')} {activeEv.actualValue || '—'}{' '}
                                                              {activeEv.metricUnit || ''}
                                                            </span>
                                                          </div>
                                                        )}
                                                      </div>
                                                    )}
                                                  </>
                                                )}

                                                {/* OPTIONAL PHOTOS (Detail Levels 1–3 when "Fotos anzeigen" is ON; object-contain) */}
                                                {showPhotos &&
                                                  rowDetailLevel >= 1 &&
                                                  (eventPhotos.length > 0 ||
                                                    (rowDetailLevel === 3 && isEdit && !isSyntheticCv)) && (
                                                    <div className="px-2 pb-2 pt-1">
                                                      <EventMediaCarousel
                                                        eventId={activeEv.eventId}
                                                        mediaRef={activeEv.mediaRef}
                                                        title={`${rse.rseId} (${formatSgeCodeUnicode(col.labelTop)}) – ${fullCardTitle}`}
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

                                                {/* STAGE 2/3: EXPANDED CARD BODY ("Ref (n)" completely removed!) */}
                                                {isExpanded && (
                                                  <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="border-t border-dashed border-slate-300 px-2.5 pb-2 pt-2 dark:border-slate-700"
                                                  >
                                                    <div className="flex items-center justify-between gap-1">
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          setCardActiveTab((prev) => ({
                                                            ...prev,
                                                            [nodeKey]: 'causes',
                                                          }))
                                                        }
                                                        className={`truncate text-[9px] font-extrabold uppercase tracking-wider transition-colors ${
                                                          activeSubTab === 'causes'
                                                            ? 'text-slate-800 dark:text-white'
                                                            : 'text-slate-400 hover:text-slate-600'
                                                        }`}
                                                      >
                                                        {tr(lang, 'Ursachen, Tests & Befunde', 'Causes, Tests & Findings')} ·{' '}
                                                        {linkedCauses.length}
                                                      </button>
                                                      {isIndividuallyExpanded && (
                                                        <button
                                                          type="button"
                                                          onClick={collapseSingleCard}
                                                          title={tr(lang, 'Diese Kachel einklappen', 'Collapse this tile')}
                                                          className="inline-flex items-center gap-0.5 rounded border border-indigo-200 bg-indigo-50 px-1 py-0.5 text-[8.5px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 shrink-0"
                                                        >
                                                          <Minimize2 className="h-2.5 w-2.5" />
                                                        </button>
                                                      )}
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
                                                                  {cause.category || tr(lang, 'Befund', 'Finding')}
                                                                  {cause.triggeredStepId
                                                                    ? tr(lang, ` · Ausgelöster Schritt ${cause.triggeredStepId}`, ` · Triggered step ${cause.triggeredStepId}`)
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
                                                                {tr(lang, 'Dokumentierter Entwicklungsschritt', 'Documented Development Step')} ·{' '}
                                                                {seqLabel}
                                                              </div>
                                                              <div className="truncate text-[10.5px] font-bold text-slate-800 dark:text-slate-100">
                                                                {activeEv.rationale ||
                                                                  activeEv.stateDescription ||
                                                                  tr(lang, 'Detailansicht öffnen', 'Open detail view')}
                                                              </div>
                                                            </div>
                                                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover/item:text-blue-600" />
                                                          </button>
                                                        )}

                                                        {isEdit && !isSyntheticCv && (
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
                                                            <span>{tr(lang, 'Ursache / Befund verknüpfen', 'Link Cause / Finding')}</span>
                                                          </button>
                                                        )}
                                                      </div>
                                                    )}
                                                  </div>
                                                )}
                                              </div>

                                              {/* BOTTOM-EDGE REGISTER TAGS (Views 1–3): z-20 so colored KOMBI outlines NEVER overlap tags! */}
                                              {isFirstCol ? (
                                                <div
                                                  data-interactive-node="true"
                                                  onClick={(e) => e.stopPropagation()}
                                                  className="relative z-20 -mt-[1px] flex items-start justify-center px-1 whitespace-nowrap"
                                                >
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      if (isExpanded && activeSubTab === 'refs') {
                                                        collapseSingleCard();
                                                      } else {
                                                        setExpandedCards((prev) =>
                                                          new Set(prev).add(nodeKey)
                                                        );
                                                        setCardActiveTab((prev) => ({
                                                          ...prev,
                                                          [nodeKey]: 'refs',
                                                        }));
                                                      }
                                                    }}
                                                    title={tr(lang, 'Referenzsystem G₁ (BASE) – klicken für Details', 'Reference system G₁ (BASE) – click for details')}
                                                    style={{
                                                      backgroundColor: palette.BASE.bg,
                                                      borderColor: palette.BASE.border,
                                                      color: palette.BASE.text,
                                                    }}
                                                    className="rounded-b-md border border-t-0 px-3 py-[3.5px] font-mono text-[8.5px] font-bold leading-none whitespace-nowrap"
                                                  >
                                                    {colorMode === 'variation'
                                                      ? tr(lang, 'G₁ Referenz', 'G₁ Reference')
                                                      : 'BASE'}
                                                  </button>
                                                </div>
                                              ) : colorMode === 'planning' ? (
                                                <div
                                                  data-interactive-node="true"
                                                  onClick={(e) => e.stopPropagation()}
                                                  className="relative z-20 -mt-[1px] grid grid-cols-5 items-start gap-1 px-1 whitespace-nowrap"
                                                >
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
                                                          <button
                                                            type="button"
                                                            onClick={() => {
                                                              if (
                                                                isExpanded &&
                                                                activeSubTab === 'refs'
                                                              ) {
                                                                collapseSingleCard();
                                                              } else {
                                                                setExpandedCards((prev) =>
                                                                  new Set(prev).add(nodeKey)
                                                                );
                                                                setCardActiveTab((prev) => ({
                                                                  ...prev,
                                                                  [nodeKey]: 'refs',
                                                                }));
                                                              }
                                                            }}
                                                            title={tr(lang, `ISEM ${key}: ${count} – klicken für Details`, `ISEM ${key}: ${count} – click for details`)}
                                                            style={{
                                                              backgroundColor: sw.bg,
                                                              borderColor: sw.border,
                                                              color: sw.text,
                                                              borderStyle: sw.dashed
                                                                ? 'dashed'
                                                                : 'solid',
                                                            }}
                                                            className="rounded-b-md border border-t-0 px-1.5 py-[3.5px] font-mono text-[8.5px] font-bold leading-none whitespace-nowrap"
                                                          >
                                                            {key} {count}
                                                          </button>
                                                        )}
                                                      </div>
                                                    );
                                                  })}
                                                </div>
                                              ) : (
                                                <div
                                                  data-interactive-node="true"
                                                  onClick={(e) => e.stopPropagation()}
                                                  className="relative z-20 -mt-[1px] grid grid-cols-3 items-start gap-1 px-2 whitespace-nowrap"
                                                >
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
                                                          <button
                                                            type="button"
                                                            onClick={() => {
                                                              if (
                                                                isExpanded &&
                                                                activeSubTab === 'refs'
                                                              ) {
                                                                collapseSingleCard();
                                                              } else {
                                                                setExpandedCards((prev) =>
                                                                  new Set(prev).add(nodeKey)
                                                                );
                                                                setCardActiveTab((prev) => ({
                                                                  ...prev,
                                                                  [nodeKey]: 'refs',
                                                                }));
                                                              }
                                                            }}
                                                            title={tr(
                                                              lang,
                                                              `${formatVariationCode(kind, lang)}: ${count} Referenz(en) – klicken für Referenztabelle`,
                                                              `${formatVariationCode(kind, lang)}: ${count} reference(s) – click for reference table`
                                                            )}
                                                            style={{
                                                              backgroundColor: vc.bg,
                                                              borderColor: vc.border,
                                                              color: vc.text,
                                                            }}
                                                            className="rounded-b-md border border-t-0 px-3 py-[3.5px] font-mono text-[9.5px] font-bold leading-none whitespace-nowrap"
                                                          >
                                                            {formatVariationCode(kind, lang)}{' '}
                                                            {count}
                                                          </button>
                                                        )}
                                                      </div>
                                                    );
                                                  })}
                                                </div>
                                              )}

                                              {/* KOMPAKT-ANSICHT (1): "Kombiniert mit:"-Menü direkt unter der angeklickten kombinierten Kachel */}
                                              {isKombiMenuOpen && (
                                                <div
                                                  data-interactive-node="true"
                                                  onClick={(e) => e.stopPropagation()}
                                                  className="relative z-30 mt-1.5 rounded-lg border border-slate-300 bg-white/98 p-2 shadow-lg dark:border-slate-600 dark:bg-slate-900/98"
                                                >
                                                  <div className="mb-1 flex items-center justify-between gap-1 border-b border-slate-200/80 pb-1 dark:border-slate-700/80">
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                                      <Link2 className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                                                      <span>{tr(lang, 'Kombiniert mit:', 'Combined with:')}</span>
                                                    </span>
                                                    <button
                                                      type="button"
                                                      data-export-hide="true"
                                                      onClick={() => setKombiMenuNodeKey(null)}
                                                      title={tr(lang, 'Schließen', 'Close')}
                                                      className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                                                    >
                                                      <X className="h-3 w-3" />
                                                    </button>
                                                  </div>
                                                  <div className="flex flex-col gap-1">
                                                    {kombiPartners.map((partner) => {
                                                      const pCol = getKombiColor(
                                                        partner.kombiId,
                                                        kombiColorMap
                                                      );
                                                      return (
                                                        <button
                                                          key={`kmenu-${partner.kombiId}-${partner.rseId}`}
                                                          type="button"
                                                          onMouseEnter={() =>
                                                            setHoveredKombiIds([
                                                              `${col.colId}::${partner.kombiId}`,
                                                            ])
                                                          }
                                                          onMouseLeave={() => setHoveredKombiIds([])}
                                                          onClick={() => {
                                                            setSelectedNodeKey(
                                                              `${partner.rseId}::${col.colId}`
                                                            );
                                                            onSelectRse(
                                                              partner.rseId,
                                                              verIdx,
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
                                                                code={col.labelTop}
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
                                            </div>

                                            {/* Hover Gap Handle in Edit Mode: Quick Add Causal Arrow */}
                                            {isEdit && (
                                              <button
                                                type="button"
                                                data-interactive-node="true"
                                                data-export-hide="true"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  onOpenModal({
                                                    kind: 'upsert-arrow',
                                                    defaultFromRse: rse.rseId,
                                                    defaultFromVer: col.primaryVersion.versionKey,
                                                  });
                                                }}
                                                title={tr(lang, 'Kausalpfeil ab diesem Entwicklungsschritt hinzufügen', 'Add causal arrow from this development step')}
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
      </div>
      <div data-export-hide="true">
        <ScrollToTopButton containerRef={viewportRef} />
      </div>
      </div>

      {/* Organized Direct-Connections Focus Stage left of Right-Hand Detail Drawer (when drawerDisplayMode === 'sidebar') */}
      {sidebarFocusData && (
        <DirectConnectionsStage
          centerNode={sidebarFocusData.centerNode}
          incoming={sidebarFocusData.incoming}
          outgoing={sidebarFocusData.outgoing}
          dataset={dataset}
          detailLevel={detailLevel}
          focusDetailMode={focusDetailMode}
          colorMode={colorMode}
          labelMode={labelMode}
          lang={lang}
          palette={palette}
          darkMode={darkMode}
          showPhotos={showPhotos}
          mediaMap={mediaMap}
          tileNumberByNodeKey={tileNumberByNodeKey}
          eventsByRseId={eventsByRseId}
          microByVerKey={microByVerKey}
          onSelectNode={(node, focusSection) => {
            setSelectedNodeKey(node.nodeKey);
            onSelectRse(node.rse.rseId, node.versionIndex, focusSection ?? 'overview');
          }}
          onSelectArrow={onSelectArrow}
          onClose={() => {
            setSelectedNodeKey(null);
            setKombiMenuNodeKey(null);
            onClearSelection?.();
          }}
        />
      )}

      {/* Stage 3: Focused Side Detail Panel with Dimmed Backdrop */}
      {syncedStage3Focus && (
        <SgeStage3DetailPanel
          focus={syncedStage3Focus}
          dataset={dataset}
          appMode={appMode}
          lang={lang}
          mediaMap={mediaMap}
          onChangeIndex={(nextIdx) =>
            setStage3Focus((prev) => (prev ? { ...prev, activeIndex: nextIdx } : prev))
          }
          onClose={() => setStage3Focus(null)}
          onOpenFullRseDrawer={(rseId) => onSelectRse(rseId)}
          onOpenModal={onOpenModal}
          onAddMicroIteration={onAddMicroIteration}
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
