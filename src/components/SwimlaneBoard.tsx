import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  FlaskConical,
  Layers,
  Lightbulb,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppMode,
  ColorMode,
  CustomPalette,
  DetailLevel,
  LabelDisplayMode,
  MediaAttachment,
  NomenclatureLang,
  PhaseVersionConfig,
  RseReferenceLink,
  SgeDataset,
  SgeVariationFilterGroup,
  StatusCode,
  StatusColorGroup,
  SystemDomainId,
} from '../types/sge';
import {
  RseStateAtVersion,
  getCausesForEvent,
  getLearningsForEvent,
  getMicroIterationsForRse,
  isEventFinalState,
} from '../utils/sgeAnalytics';
import {
  ALL_STATUS_CODES,
  buildKombiColorMap,
  buildKombiOutlineBoxShadow,
  formatLaneCodeAndLabel,
  formatSgeCodeUnicode,
  formatStatusCodeDisplay,
  getCardBorderStyle,
  getKombiColor,
  getLaneDisplayName,
  getOverallSystemName,
  getPerspectiveMarker,
  getSwatchForStatus,
  getSystemDomains,
  getVariationShortLabel,
  makeCompactHeadline,
  resolveLaneSystemDomain,
  statusCodeToColorGroup,
  statusCodeToSgeFilterGroup,
  stripRsePrefix,
  stripVersionPrefix,
} from '../utils/sgeVisualConfig';
import { tr } from '../utils/i18n';
import { ModalState } from './EntityEditModals';
import { HoverTooltip, HoverTooltipData } from './HoverTooltip';
import { ReferenceBarAndTable } from './ReferenceBarAndTable';
import { ScrollToTopButton } from './ScrollToTopButton';
import { SgeIndexSpan } from './SgeStage3DetailPanel';

interface SwimlaneBoardProps {
  dataset: SgeDataset;
  selectedVersion: PhaseVersionConfig;
  rseStates: Map<string, RseStateAtVersion>;
  appMode: AppMode;
  detailLevel: DetailLevel;
  labelMode?: LabelDisplayMode;
  tileNumberByNodeKey?: Map<string, number>;
  showPhotos?: boolean;
  showMinimalColors?: boolean;
  lang: NomenclatureLang;
  activeColorFilters: StatusColorGroup[];
  activeVariationFilters?: SgeVariationFilterGroup[];
  colorMode: ColorMode;
  palette: CustomPalette;
  searchQuery: string;
  selectedRseId: string | null;
  mediaMap: Record<string, MediaAttachment>;
  onSelectRse: (rseId: string) => void;
  onQuickStatusChange: (rseId: string, versionKey: string, nextStatus: StatusCode) => void;
  onAddEventReference: (eventId: string, ref: Omit<RseReferenceLink, 'id'>) => void;
  onUpdateEventReference: (
    eventId: string,
    refId: string,
    patch: Partial<Omit<RseReferenceLink, 'id'>>
  ) => void;
  onDeleteEventReference: (eventId: string, refId: string) => void;
  onOpenModal: (modal: ModalState) => void;
}

export const SwimlaneBoard: React.FC<SwimlaneBoardProps> = ({
  dataset,
  selectedVersion,
  rseStates,
  appMode,
  detailLevel,
  labelMode = 'kennung',
  tileNumberByNodeKey,
  showPhotos = true,
  showMinimalColors = true,
  lang,
  activeColorFilters,
  activeVariationFilters = [],
  colorMode,
  palette,
  searchQuery,
  selectedRseId,
  mediaMap,
  onSelectRse,
  onQuickStatusChange,
  onAddEventReference,
  onUpdateEventReference,
  onDeleteEventReference,
  onOpenModal,
}) => {
  const isEdit = appMode === 'edit';
  const [domainFilter, setDomainFilter] = useState<'all' | 'waschanlage' | 'sortiermodul'>(
    'sortiermodul'
  );
  const [collapsedDomains, setCollapsedDomains] = useState<Set<SystemDomainId>>(new Set());
  const [expandedLanes, setExpandedLanes] = useState<Set<string>>(new Set());
  const [showFutureSection, setShowFutureSection] = useState(false);
  const [tooltip, setTooltip] = useState<HoverTooltipData | null>(null);
  const [hoveredRseId, setHoveredRseId] = useState<string | null>(null);
  const [hoveredKombiIds, setHoveredKombiIds] = useState<string[]>([]);
  const [kombiMenuRseId, setKombiMenuRseId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const scrollRatioYRef = useRef<number>(0);
  const prevDetailLevelRef = useRef<DetailLevel>(detailLevel);
  const pendingScrollRatioRef = useRef<number | null>(null);
  const isRestoringScrollRef = useRef<boolean>(false);

  if (prevDetailLevelRef.current !== detailLevel) {
    pendingScrollRatioRef.current = scrollRatioYRef.current;
    prevDetailLevelRef.current = detailLevel;
  }

  useLayoutEffect(() => {
    const ratio = pendingScrollRatioRef.current;
    if (ratio === null) return;
    const apply = () => {
      const el = scrollRef.current;
      if (!el) return;
      isRestoringScrollRef.current = true;
      const maxY = Math.max(0, el.scrollHeight - el.clientHeight);
      el.scrollTop = Math.round(ratio * maxY);
      scrollRatioYRef.current = ratio;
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
      pendingScrollRatioRef.current = null;
    }, 180);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [detailLevel]);

  const kombiColorMap = useMemo(() => {
    const allIds: string[] = [];
    for (const k of dataset.kombis) allIds.push(k.kombiId);
    for (const ev of dataset.events) {
      for (const kId of ev.kombiPartIds) allIds.push(kId);
    }
    return buildKombiColorMap(allIds);
  }, [dataset.kombis, dataset.events]);

  const hoveredKombiSet = useMemo(() => new Set(hoveredKombiIds), [hoveredKombiIds]);

  const hoveredConnectedRseIds = useMemo(() => {
    if (!hoveredRseId) return null;
    const set = new Set<string>([hoveredRseId]);
    for (const arr of dataset.arrows) {
      if (arr.category === 'combinedWith') continue;
      if (arr.fromRseId === hoveredRseId && arr.toRseId) set.add(arr.toRseId);
      if (arr.toRseId === hoveredRseId && arr.fromRseId) set.add(arr.fromRseId);
    }
    if (hoveredKombiSet.size > 0) {
      for (const [id, st] of rseStates.entries()) {
        if (st.kombiIdsAtVersion.some((k) => hoveredKombiSet.has(k))) set.add(id);
      }
    }
    return set;
  }, [hoveredRseId, dataset.arrows, hoveredKombiSet, rseStates]);

  const dashboardBySpur = useMemo(
    () => new Map(dataset.dashboard.map((d) => [d.spurId, d])),
    [dataset.dashboard]
  );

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

  const toggleDomain = (domId: SystemDomainId) => {
    setCollapsedDomains((prev) => {
      const next = new Set(prev);
      if (next.has(domId)) next.delete(domId);
      else next.add(domId);
      return next;
    });
  };

  const photoInfoByRse = useMemo(() => {
    const countMap = new Map<string, number>();
    const previewMap = new Map<string, string>();
    const addPhoto = (rseId: string, url: string) => {
      countMap.set(rseId, (countMap.get(rseId) ?? 0) + 1);
      if (!previewMap.has(rseId)) previewMap.set(rseId, url);
    };
    for (const r of dataset.rseList) {
      const att = mediaMap[`rse:${r.rseId}`];
      if (att?.dataUrl) addPhoto(r.rseId, att.dataUrl);
    }
    for (const ev of dataset.events) {
      const att = (ev.mediaRef ? mediaMap[ev.mediaRef] : undefined) ?? mediaMap[`event:${ev.eventId}`];
      if (att?.dataUrl) addPhoto(ev.rseId, att.dataUrl);
    }
    for (const m of dataset.microIterations) {
      const att = (m.mediaRef ? mediaMap[m.mediaRef] : undefined) ?? mediaMap[`micro:${m.id}`];
      if (att?.dataUrl) addPhoto(m.rseId, att.dataUrl);
    }
    return { countMap, previewMap };
  }, [dataset.rseList, dataset.events, dataset.microIterations, mediaMap]);

  const searchMatchesRse = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const matched = new Set<string>();
    const eventsByRse = new Map<string, string>();
    for (const ev of dataset.events) {
      const prev = eventsByRse.get(ev.rseId) ?? '';
      eventsByRse.set(
        ev.rseId,
        `${prev} ${ev.eventId} ${ev.statusCode} ${ev.stateDescription} ${ev.rationale} ${ev.causeIdRaw} ${ev.stepIdRaw} ${ev.kombiPartIdRaw}`
      );
    }
    for (const rse of dataset.rseList) {
      const text = `${rse.rseId} ${rse.name} ${rse.spur} ${rse.origin} ${rse.currentKombiIdRaw} ${rse.functionSummary} ${rse.predecessorOrReplacement} ${eventsByRse.get(rse.rseId) ?? ''}`.toLowerCase();
      if (text.includes(q)) matched.add(rse.rseId);
    }
    return matched;
  }, [dataset.rseList, dataset.events, searchQuery]);

  const eventsByRse = useMemo(() => {
    const map = new Map<string, typeof dataset.events>();
    for (const ev of dataset.events) {
      const list = map.get(ev.rseId) ?? [];
      list.push(ev);
      map.set(ev.rseId, list);
    }
    return map;
  }, [dataset.events]);

  const matchesColorFilter = (st: RseStateAtVersion): boolean => {
    if (colorMode === 'variation') {
      if (activeVariationFilters.length === 0) return true;
      const eff =
        st.presence === 'removed_here' || st.presence === 'removed_earlier'
          ? 'REM'
          : st.statusCode;
      if (!eff) return false;
      return activeVariationFilters.includes(statusCodeToSgeFilterGroup(eff as StatusCode));
    }
    if (activeColorFilters.length === 0) return true;
    for (const filterGroup of activeColorFilters) {
      if (filterGroup === 'KOMBI') {
        if (st.kombiIdsAtVersion.length > 0) return true;
      } else if (st.statusCode && statusCodeToColorGroup(st.statusCode) === filterGroup) {
        return true;
      } else if (
        filterGroup === 'REM' &&
        (st.presence === 'removed_here' || st.presence === 'removed_earlier')
      ) {
        return true;
      }
    }
    return false;
  };

  const { activeByLane, removedList, futureList } = useMemo(() => {
    const byLane = new Map<string, RseStateAtVersion[]>();
    for (const lane of dataset.lanes) byLane.set(lane, []);

    const removed: RseStateAtVersion[] = [];
    const future: RseStateAtVersion[] = [];

    for (const rse of dataset.rseList) {
      const st = rseStates.get(rse.rseId);
      if (!st) continue;
      if (searchMatchesRse && !searchMatchesRse.has(rse.rseId)) continue;

      if (st.presence === 'active') {
        const list = byLane.get(rse.spur) ?? [];
        list.push(st);
        byLane.set(rse.spur, list);
      } else if (st.presence === 'removed_here' || st.presence === 'removed_earlier') {
        removed.push(st);
      } else {
        future.push(st);
      }
    }

    removed.sort((a, b) => {
      if (a.presence === 'removed_here' && b.presence !== 'removed_here') return -1;
      if (a.presence !== 'removed_here' && b.presence === 'removed_here') return 1;
      return a.rse.rseId.localeCompare(b.rse.rseId, 'de', { numeric: true });
    });

    return { activeByLane: byLane, removedList: removed, futureList: future };
  }, [dataset.lanes, dataset.rseList, rseStates, searchMatchesRse]);

  const toggleLaneDeepDive = (spurId: string) => {
    setExpandedLanes((prev) => {
      const next = new Set(prev);
      if (next.has(spurId)) next.delete(spurId);
      else next.add(spurId);
      return next;
    });
  };

  const renderRseCard = (st: RseStateAtVersion, isLaneExpanded: boolean) => {
    const { rse, statusCode, eventAtVersion, latestEventUpToVersion, kombiIdsAtVersion, presence } =
      st;
    const isMatch = matchesColorFilter(st);
    const isSelected = selectedRseId === rse.rseId;
    const isRemoved = presence === 'removed_here' || presence === 'removed_earlier';
    const effectiveCode = (isRemoved ? 'REM' : statusCode) as StatusCode | '';
    const swatch = getSwatchForStatus(effectiveCode, colorMode, palette, rse.currentLifecycle);
    const perspMarker = effectiveCode
      ? getPerspectiveMarker(effectiveCode, colorMode, palette)
      : null;
    const photoCount = photoInfoByRse.countMap.get(rse.rseId) ?? 0;
    const previewImg = photoInfoByRse.previewMap.get(rse.rseId);
    const activeEvent = eventAtVersion ?? latestEventUpToVersion;
    const activeDescription = activeEvent?.stateDescription || rse.functionSummary;

    const rseAllEvents = eventsByRse.get(rse.rseId) ?? [];
    const isFinal = activeEvent ? isEventFinalState(activeEvent, rseAllEvents) : !isRemoved;
    const borderVisual = getCardBorderStyle(isFinal, isRemoved);

    const cardKombiIds = kombiIdsAtVersion;
    const matchedKombiColors = cardKombiIds
      .filter((k) => hoveredKombiSet.has(k))
      .map((k) => getKombiColor(k, kombiColorMap).stroke);
    const isKombiHighlighted = matchedKombiColors.length > 0;
    const kombiOutlineShadow = buildKombiOutlineBoxShadow(matchedKombiColors, detailLevel === 0);
    const isHoverFaded =
      Boolean(hoveredConnectedRseIds) && !hoveredConnectedRseIds!.has(rse.rseId);
    const tileSeqNum = tileNumberByNodeKey?.get(`${rse.rseId}::${selectedVersion.versionKey}`);
    const renderBoardLabel = () =>
      labelMode === 'laufnummer' ? (
        <span className="font-mono font-extrabold leading-none tabular-nums">
          {tileSeqNum ?? '—'}
        </span>
      ) : (
        <SgeIndexSpan
          code={selectedVersion.engineeringGenId || selectedVersion.generationId}
          sup={stripRsePrefix(rse.rseId)}
        />
      );

    const isMinimal = detailLevel === 0;
    const isCompact = detailLevel === 1 && !isLaneExpanded;
    const showShortDesc = !isMinimal && (detailLevel >= 2 || isLaneExpanded);
    const showDeepDiveInline = detailLevel === 3;
    const linkedCauses = activeEvent ? getCausesForEvent(activeEvent, dataset) : [];
    const linkedLearnings = activeEvent ? getLearningsForEvent(activeEvent, dataset) : [];
    const rseMicros = showDeepDiveInline ? getMicroIterationsForRse(rse.rseId, dataset) : [];

    const boardKombiPartners: {
      rseId: string;
      rseName: string;
      laufnr: string;
      kombiId: string;
    }[] = [];
    if (cardKombiIds.length > 0) {
      const seen = new Set<string>();
      for (const kId of cardKombiIds) {
        for (const [otherId, otherSt] of rseStates.entries()) {
          if (otherId === rse.rseId) continue;
          if (
            (otherSt.presence === 'active' || otherSt.presence === 'removed_here') &&
            otherSt.kombiIdsAtVersion.includes(kId)
          ) {
            const pairKey = `${kId}::${otherId}`;
            if (seen.has(pairKey)) continue;
            seen.add(pairKey);
            const pSeq = tileNumberByNodeKey?.get(`${otherId}::${selectedVersion.versionKey}`);
            boardKombiPartners.push({
              rseId: otherId,
              rseName: otherSt.rse.name,
              laufnr: pSeq !== undefined ? String(pSeq) : stripRsePrefix(otherId),
              kombiId: kId,
            });
          }
        }
      }
    }

    return (
      <div key={rse.rseId} className="relative flex flex-col">
      <article
        data-sge-tile="true"
        data-interactive-node="true"
        role="button"
        tabIndex={0}
        onClick={() => {
          if (boardKombiPartners.length > 0) {
            setKombiMenuRseId((prev) => (prev === rse.rseId ? null : rse.rseId));
          } else {
            setKombiMenuRseId(null);
          }
          onSelectRse(rse.rseId);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (boardKombiPartners.length > 0) {
              setKombiMenuRseId((prev) => (prev === rse.rseId ? null : rse.rseId));
            } else {
              setKombiMenuRseId(null);
            }
            onSelectRse(rse.rseId);
          }
        }}
        onMouseEnter={(e) => {
          setHoveredRseId(rse.rseId);
          if (cardKombiIds.length > 0) setHoveredKombiIds(cardKombiIds);
          const c0 = linkedCauses[0];
          setTooltip({
            x: e.clientX,
            y: e.clientY,
            badge: perspMarker?.shortCode || effectiveCode || undefined,
            badgeSwatch: swatch,
            title: `${rse.rseId} · ${rse.name}`,
            subtitle: `${formatSgeCodeUnicode(selectedVersion.engineeringGenId)} · ${stripVersionPrefix(selectedVersion.phaseName)}${eventAtVersion ? ` (${eventAtVersion.eventId})` : ''}`,
            description: activeDescription,
            rationale: activeEvent?.rationale || undefined,
            causeLabel: c0 ? `${c0.id}: ${c0.title}` : undefined,
            previewImageUrl: previewImg,
          });
        }}
        onMouseMove={(e) =>
          setTooltip((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : prev))
        }
        onMouseLeave={() => {
          setHoveredRseId(null);
          setHoveredKombiIds([]);
          setTooltip(null);
        }}
        style={{
          backgroundColor: isMinimal
            ? showMinimalColors && effectiveCode
              ? swatch.bg
              : borderVisual.bgHex
            : swatch.bg,
          borderColor: isKombiHighlighted
            ? matchedKombiColors[0]
            : isMinimal && showMinimalColors && effectiveCode
              ? swatch.border
              : borderVisual.borderColor,
          borderWidth: `${borderVisual.borderWidth}px`,
          borderStyle: borderVisual.borderStyle,
          ...(kombiOutlineShadow ? { boxShadow: kombiOutlineShadow } : {}),
        }}
        className={`group relative flex flex-col justify-between overflow-hidden rounded-lg text-left transition-all cursor-pointer ${
          isMinimal ? 'px-1.5 py-0.5' : 'p-0'
        } ${
          isKombiHighlighted
            ? 'shadow-md'
            : isSelected
              ? 'ring-2 ring-slate-900 ring-offset-2 shadow-md dark:ring-white dark:ring-offset-slate-950'
              : 'hover:shadow-sm hover:brightness-[0.98]'
        } ${!isMatch ? 'opacity-20 saturate-50 hover:opacity-75' : isHoverFaded ? 'opacity-[0.68]' : 'opacity-100'}`}
      >
        {isMinimal ? (
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex shrink-0 items-center justify-center rounded border border-black/15 bg-white/90 px-1 py-0.5 text-[10px] font-extrabold leading-none text-slate-900 shadow-2xs">
              {renderBoardLabel()}
            </span>
            <span
              style={showMinimalColors && effectiveCode ? { color: swatch.text } : undefined}
              className="truncate text-[10px] font-semibold leading-tight text-slate-700"
            >
              {rse.name}
            </span>
          </div>
        ) : isCompact ? (
          <div className="flex flex-1 items-stretch min-w-0">
            {/* 1 - KOMPAKT: Flush enlarged Kennung/Laufnr. mini-tile spanning full left edge (top-left to bottom-left) */}
            <div className="flex shrink-0 min-w-[54px] items-center justify-center self-stretch border-r border-black/15 bg-white/90 px-2.5 py-2 text-[13.5px] font-extrabold leading-none text-slate-900">
              {renderBoardLabel()}
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-center px-2.5 py-1.5">
              <div className="flex items-start justify-between gap-1.5">
                <h4
                  style={{ color: swatch.text }}
                  className="line-clamp-2 text-[11.5px] font-semibold leading-tight"
                >
                  {activeEvent?.shortTitle?.trim() || makeCompactHeadline(rse.name)}
                </h4>
                <div className="flex flex-col items-end justify-between gap-1 shrink-0">
                  {effectiveCode && (
                    <span
                      style={{ borderColor: swatch.border, color: swatch.text }}
                      className="rounded border bg-white/85 px-1 py-0.5 font-mono text-[9px] font-bold leading-none"
                    >
                      {colorMode === 'variation'
                        ? getVariationShortLabel(effectiveCode, lang)
                        : statusCodeToColorGroup(effectiveCode)}
                    </span>
                  )}
                  {isEdit && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenModal({ kind: 'edit-rse', rse });
                      }}
                      title={tr(lang, `TSE ${rse.rseId} bearbeiten`, `Edit SSE ${rse.rseId}`)}
                      className="rounded bg-white/80 p-0.5 text-slate-700 hover:bg-white"
                    >
                      <Edit3 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
              {showPhotos && previewImg && (
                <div className="mt-1.5 flex justify-center rounded border border-black/10 bg-white/85 p-1">
                  <img
                    src={previewImg}
                    alt={rse.name}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                    className="max-h-20 w-full object-contain"
                  />
                </div>
              )}
              {kombiIdsAtVersion.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  {kombiIdsAtVersion.map((kId) => {
                    const kCol = getKombiColor(kId, kombiColorMap);
                    return (
                      <span
                        key={kId}
                        style={{
                          backgroundColor: kCol.bg,
                          borderColor: kCol.stroke,
                          color: kCol.text,
                        }}
                        title={`Funktionsintegration ${kId}`}
                        className="inline-flex items-center gap-0.5 rounded border px-1 py-0.5 font-mono text-[9px] font-bold"
                      >
                        <Link2 className="h-2.5 w-2.5" />
                        <span>{kId}</span>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
        <>
        <div>
          {/* Top Row (Standard & Deep Dive): Flush top-left enlarged Kennung/Laufnr. mini-tile + Perspective Code */}
          <div className="flex items-start justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="inline-flex shrink-0 min-w-[56px] items-center justify-center rounded-br-lg border-b border-r border-black/15 bg-white/95 px-2.5 py-1.5 text-[13.5px] font-extrabold leading-none text-slate-900">
                {renderBoardLabel()}
              </span>
              {isEdit && effectiveCode ? (
                <select
                  value={effectiveCode}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    onQuickStatusChange(
                      rse.rseId,
                      selectedVersion.versionKey,
                      e.target.value as StatusCode
                    )
                  }
                  aria-label={`Status für ${rse.rseId}`}
                  className="rounded border border-black/20 bg-white/90 px-1 py-0.5 font-mono text-[10px] font-bold text-slate-900"
                >
                  {ALL_STATUS_CODES.map((c) => (
                    <option key={c} value={c}>
                      {formatStatusCodeDisplay(c, lang)}
                    </option>
                  ))}
                </select>
              ) : (
                effectiveCode && (
                  <span
                    style={{ borderColor: swatch.border, color: swatch.text }}
                    className="rounded border bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none"
                  >
                    {colorMode === 'variation'
                      ? getVariationShortLabel(effectiveCode, lang)
                      : statusCodeToColorGroup(effectiveCode)}
                  </span>
                )
              )}
            </div>

            <div className="flex items-center gap-1 pr-2 pt-1.5 shrink-0">
              {photoCount > 0 && (
                <span
                  title={`${photoCount} Foto(s)`}
                  className="inline-flex items-center gap-0.5 rounded bg-white/80 px-1 py-0.5 font-mono text-[10px] font-semibold text-slate-700"
                >
                  <Camera className="h-2.5 w-2.5" />
                  {photoCount}
                </span>
              )}
              {isEdit && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenModal({ kind: 'edit-rse', rse });
                  }}
                  title={tr(lang, `TSE ${rse.rseId} bearbeiten`, `Edit SSE ${rse.rseId}`)}
                  className="rounded bg-white/80 p-1 text-slate-700 hover:bg-white"
                >
                  <Edit3 className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <div className="px-2.5 pb-1">
          {/* Short Title (bold headline from Kurz_Titel, fallback to RSE name) */}
          <h4
            style={{ color: swatch.text }}
            className="mt-1.5 text-[12px] font-bold leading-snug line-clamp-2"
          >
            {activeEvent?.shortTitle?.trim() ||
              (detailLevel <= 2 ? makeCompactHeadline(rse.name) : rse.name)}
          </h4>

          {/* Stufe 2 & 3: Concise state description directly below shortTitle (NO Begründung in Level 2!) */}
          {showShortDesc && activeDescription && (
            <p
              style={{ color: swatch.text }}
              className="mt-1 border-t border-black/10 pt-1 text-[11px] leading-snug opacity-90 line-clamp-2"
            >
              {activeDescription}
            </p>
          )}

          {/* Optional Photos across Detail Levels 1–3 when "Fotos anzeigen" is ON */}
          {showPhotos && detailLevel >= 1 && previewImg && (
            <div className="mt-1.5 flex justify-center rounded border border-black/10 bg-white/85 p-1">
              <img
                src={previewImg}
                alt={rse.name}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
                className="max-h-24 w-full object-contain"
              />
            </div>
          )}

          {/* Stufe 3 (Deep Dive): Inline Causes, Micro-Iterations & Learnings */}
          {showDeepDiveInline && (
            <div className="mt-2 space-y-1.5 border-t border-black/10 pt-1.5 text-[10px]">
              {activeEvent?.rationale && (
                <p className="rounded bg-white/80 px-1.5 py-1 text-[10px] italic text-slate-700">
                  Begründung: {activeEvent.rationale}
                </p>
              )}
              {linkedCauses.length > 0 && (
                <div className="space-y-1">
                  {linkedCauses.map((c) => (
                    <div key={c.id} className="rounded bg-white/90 p-1.5 text-slate-800">
                      <div className="flex items-center gap-1 font-mono font-bold text-amber-800">
                        <FlaskConical className="h-2.5 w-2.5" />
                        <span>{c.id}: {c.title}</span>
                      </div>
                      <p className="mt-1 rounded border border-emerald-400 bg-emerald-50/60 px-1.5 py-1 line-clamp-2 text-[10px] text-slate-800">
                        <strong className="text-emerald-800">Fakt:</strong> {c.observation}
                      </p>
                      {c.hypothesis && (
                        <p className="mt-1 rounded border border-dashed border-amber-400 bg-amber-50/60 px-1.5 py-1 line-clamp-2 text-[10px] text-slate-700">
                          <strong className="text-amber-800">Hypothese:</strong> {c.hypothesis}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {rseMicros.length > 0 && (
                <div className="rounded bg-blue-50/90 p-1.5 text-blue-950">
                  <div className="font-bold">↻ {rseMicros.length} Mikro-Iterationen:</div>
                  <div className="mt-0.5 line-clamp-2">
                    {rseMicros.map((m) => `${m.subVersionId} (${m.detailBox})`).join(' · ')}
                  </div>
                </div>
              )}

              {linkedLearnings.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {linkedLearnings.map((l) => (
                    <span
                      key={l.id}
                      className="inline-flex items-center gap-0.5 rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-indigo-900"
                    >
                      <Lightbulb className="h-2.5 w-2.5" />
                      {l.id}: {l.title.slice(0, 26)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Removal badge when in Removed section */}
          {isRemoved && (
            <div className="mt-1.5 space-y-0.5 text-[10px] font-medium text-red-900">
              <div>
                {presence === 'removed_here'
                  ? `Entfernt / ersetzt in ${formatSgeCodeUnicode(selectedVersion.engineeringGenId)}`
                  : `Bereits entfernt seit ${st.removedInVersionLabel ?? rse.removalVersion}`}
              </div>
              {rse.predecessorOrReplacement && (
                <div className="truncate opacity-85" title={rse.predecessorOrReplacement}>
                  {rse.predecessorOrReplacement}
                </div>
              )}
            </div>
          )}
          </div>
        </div>

        {/* Bottom Badges: Events, Micro-Iterations, KOMBI */}
        <div className="mt-2 flex flex-wrap items-center gap-1 px-2.5 pb-2">
          {detailLevel >= 2 && (
            <span
              title={`${rse.versionEventsCount} Versions-Events`}
              className="inline-flex items-center gap-0.5 rounded bg-white/75 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700"
            >
              <Layers className="h-2.5 w-2.5 opacity-70" />
              <span>{rse.versionEventsCount} Ev.</span>
            </span>
          )}

          {rse.microIterationsCount > 0 && (
            <span
              title={`${rse.microIterationsCount} Mikro-Iterationen`}
              className="inline-flex items-center gap-0.5 rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-800"
            >
              <RefreshCw className="h-2.5 w-2.5" />
              <span>↻ {rse.microIterationsCount}</span>
            </span>
          )}

          {kombiIdsAtVersion.map((kId) => (
            <span
              key={kId}
              style={{
                backgroundColor: palette.KOMBI.bg,
                borderColor: palette.KOMBI.border,
                color: palette.KOMBI.text,
              }}
              title={`Funktionsintegration ${kId}`}
              className="inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold"
            >
              <Link2 className="h-2.5 w-2.5" />
              <span>{kId}</span>
            </span>
          ))}
        </div>

        {/* Detached Compact Reference Bar & Expandable Reference Table */}
        {activeEvent && (
          <div className="px-2.5 pb-2">
            <ReferenceBarAndTable
              eventId={activeEvent.eventId}
              references={activeEvent.references}
              rseList={dataset.rseList}
              appMode={appMode}
              lang={lang}
              compact
              onAddReference={onAddEventReference}
              onUpdateReference={onUpdateEventReference}
              onDeleteReference={onDeleteEventReference}
              onSelectRse={onSelectRse}
            />
          </div>
        )}
        </>
        )}
      </article>

      {kombiMenuRseId === rse.rseId && boardKombiPartners.length > 0 && (
        <div
          data-interactive-node="true"
          onClick={(e) => e.stopPropagation()}
          className="relative z-20 mt-1.5 rounded-lg border border-slate-300 bg-white/98 p-2 shadow-lg dark:border-slate-600 dark:bg-slate-900/98"
        >
          <div className="mb-1 flex items-center justify-between gap-1 border-b border-slate-200/80 pb-1 dark:border-slate-700/80">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-800 dark:text-slate-100">
              <Link2 className="h-3 w-3 text-teal-600 dark:text-teal-400" />
              <span>Kombiniert mit:</span>
            </span>
            <button
              type="button"
              data-export-hide="true"
              onClick={() => setKombiMenuRseId(null)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <div className="flex flex-col gap-1">
            {boardKombiPartners.map((p) => {
              const pCol = getKombiColor(p.kombiId, kombiColorMap);
              return (
                <button
                  key={`bkm-${p.kombiId}-${p.rseId}`}
                  type="button"
                  onClick={() => onSelectRse(p.rseId)}
                  className="flex w-full items-center gap-1.5 rounded-md border border-slate-200/80 bg-slate-50/75 px-1.5 py-1 text-left transition-colors hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-800/70"
                >
                  <span
                    style={{ backgroundColor: pCol.bg, borderColor: pCol.stroke, color: pCol.text }}
                    className="shrink-0 rounded border px-1 py-0.5 font-mono text-[8.5px] font-extrabold leading-none"
                  >
                    {p.kombiId.replace('KOMBI-', 'K')}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] font-extrabold text-slate-900 dark:text-white">
                    {labelMode === 'laufnummer' ? (
                      p.laufnr
                    ) : (
                      <SgeIndexSpan
                        code={selectedVersion.engineeringGenId || selectedVersion.generationId}
                        sup={stripRsePrefix(p.rseId)}
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-slate-700 dark:text-slate-300">
                    {p.rseName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      </div>
    );
  };

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden">
    <div
      ref={scrollRef}
      data-main-scroll-container="true"
      data-export-root="true"
      onScroll={() => {
        const el = scrollRef.current;
        if (!el || isRestoringScrollRef.current) return;
        const maxY = Math.max(0, el.scrollHeight - el.clientHeight);
        scrollRatioYRef.current = maxY > 0 ? Math.min(1, Math.max(0, el.scrollTop / maxY)) : 0;
      }}
      className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
    >
      {/* Overall System Header Frame ("Wasch- und Sortieranlage") */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-900 px-4 py-2.5 text-white dark:border-slate-700 dark:bg-slate-950">
        <div className="flex items-center gap-2.5">
          <span className="rounded bg-blue-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-blue-300 ring-1 ring-blue-400/40">
            {tr(lang, 'Gesamtsystem', 'Overall System')}
          </span>
          <h2 className="text-sm font-bold tracking-tight">{getOverallSystemName(lang)}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-300">
          <div
            role="group"
            data-export-hide="true"
            aria-label={tr(lang, 'Anlagenteil auswählen', 'Select system domain')}
            className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-800/90 p-0.5 font-sans text-[11px]"
          >
            {(
              [
                { id: 'all' as const, label: tr(lang, 'Alle', 'All') },
                { id: 'waschanlage' as const, label: tr(lang, 'Waschanlage', 'Washing System') },
                { id: 'sortiermodul' as const, label: tr(lang, 'Sortiermodul', 'Sorting Module') },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDomainFilter(opt.id)}
                aria-pressed={domainFilter === opt.id}
                className={`rounded-md px-2 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                  domainFilter === opt.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-700/70 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span>
            <SgeIndexSpan code={selectedVersion.generationId} /> ·{' '}
            <SgeIndexSpan code={selectedVersion.engineeringGenId} />
          </span>
          <span className="text-slate-600">|</span>
          <span>{stripVersionPrefix(selectedVersion.phaseName)}</span>
        </div>
      </div>

      <div className="space-y-4">
        {getSystemDomains(lang).filter(
          (domain) => domainFilter === 'all' || domain.id === domainFilter
        ).map((domain) => {
          const domainLanes = lanesByDomain[domain.id];
          const isDomCollapsed = collapsedDomains.has(domain.id);
          const domainActiveCount = domainLanes.reduce(
            (sum, s) => sum + (activeByLane.get(s)?.length ?? 0),
            0
          );

          return (
            <div
              key={domain.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/30"
            >
              {/* Collapsible Domain Header (Waschanlage / Sortiermodul) */}
              <div
                className={`flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800 ${
                  domain.id === 'waschanlage'
                    ? 'bg-sky-50/90 dark:bg-sky-950/35'
                    : 'bg-indigo-50/75 dark:bg-indigo-950/30'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleDomain(domain.id)}
                  className="flex items-center gap-2 text-left"
                >
                  {isDomCollapsed ? (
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
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {domain.title}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    — {domain.subtitle}
                  </span>
                </button>
                <div className="flex items-center gap-2 text-[11px] font-mono">
                  <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {domainLanes.length} {tr(lang, 'Teilsysteme', 'Subsystems')} · {domainActiveCount} {tr(lang, 'aktiv', 'active')}
                  </span>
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
                          defaultVersionKey: selectedVersion.versionKey,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 font-sans text-[11px] font-semibold text-white hover:bg-blue-700"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{tr(lang, 'TSE', 'SSE')}</span>
                    </button>
                  )}
                </div>
              </div>

              {!isDomCollapsed && domainLanes.length === 0 && (
                <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                  {tr(lang, 'Noch keine Teilsysteme/TSE für', 'No subsystems/SSEs loaded yet for')} <strong>{domain.title}</strong>{' '}
                  {tr(
                    lang,
                    'geladen (im Datenmodell & Excel-Template über Systembereich = Waschanlage vorbereitet).',
                    '(prepared in the data model & Excel template via System Domain = Washing System).'
                  )}
                </div>
              )}

              {!isDomCollapsed && domainLanes.length > 0 && (
                <div className="space-y-3 p-3">
                  {domainLanes.map((spurId) => {
          const laneItems = activeByLane.get(spurId) ?? [];
          const dash = dashboardBySpur.get(spurId);
          const { code } = formatLaneCodeAndLabel(spurId, lang);
          const laneTitle = getLaneDisplayName(spurId, dash?.name, lang);
          const isExpanded = expandedLanes.has(spurId);

          if (searchMatchesRse && laneItems.length === 0) return null;

          const changedInVersion = laneItems.filter(
            (st) => st.eventAtVersion && st.statusCode !== 'CV' && st.statusCode !== 'BASE'
          ).length;
          const udInVersion = laneItems.filter(
            (st) => st.statusCode === 'UD-AV' || st.statusCode === 'UD-PV'
          ).length;
          const kombiCountInLane = laneItems.filter((st) => st.kombiIdsAtVersion.length > 0).length;

          return (
            <section
              key={spurId}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              {/* Spur Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3.5 py-2 dark:border-slate-800 dark:bg-slate-950/50">
                <button
                  type="button"
                  data-sge-tile="true"
                  onClick={() => toggleLaneDeepDive(spurId)}
                  aria-expanded={isExpanded}
                  className="flex flex-1 items-center gap-2.5 min-w-0 text-left"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-500 shrink-0" />
                  )}
                  <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white dark:bg-slate-700 shrink-0">
                    {code || spurId}
                  </span>
                  <h3 className="text-[11.5px] font-bold text-slate-900 dark:text-slate-100 truncate">
                    {laneTitle}
                  </h3>
                  {detailLevel >= 2 && dash?.role && (
                    <span className="hidden lg:inline max-w-[440px] truncate text-xs text-slate-500 dark:text-slate-400">
                      — {dash.role}
                    </span>
                  )}
                </button>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums shrink-0">
                  <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {laneItems.length} {tr(lang, 'aktiv', 'active')}
                  </span>
                  {changedInVersion > 0 && (
                    <span
                      style={{
                        backgroundColor: palette.EC.bg,
                        borderColor: palette.EC.border,
                        color: palette.EC.text,
                      }}
                      className="rounded-md border px-2 py-0.5 font-semibold"
                    >
                      {changedInVersion} {tr(lang, 'geändert', 'changed')}
                    </span>
                  )}
                  {udInVersion > 0 && (
                    <span
                      style={{
                        backgroundColor: palette.UD.bg,
                        borderColor: palette.UD.border,
                        color: palette.UD.text,
                      }}
                      className="rounded-md border px-2 py-0.5 font-semibold"
                    >
                      {udInVersion} UD
                    </span>
                  )}
                  {kombiCountInLane > 0 && (
                    <span
                      style={{
                        backgroundColor: palette.KOMBI.bg,
                        borderColor: palette.KOMBI.border,
                        color: palette.KOMBI.text,
                      }}
                      className="rounded-md border px-2 py-0.5 font-semibold"
                    >
                      {kombiCountInLane} KOMBI
                    </span>
                  )}
                  {isEdit && dash && (
                    <button
                      type="button"
                      onClick={() => onOpenModal({ kind: 'edit-spur', spur: dash })}
                      title={tr(lang, 'Teilsystem bearbeiten', 'Edit subsystem')}
                      className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {isEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenModal({
                          kind: 'add-rse',
                          defaultSpur: spurId,
                          defaultVersionKey: selectedVersion.versionKey,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{tr(lang, 'TSE', 'SSE')}</span>
                    </button>
                  )}
                </div>
              </div>

              {isExpanded && dash && (
                <div className="border-b border-slate-100 bg-blue-50/40 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-blue-950/20">
                  <div className="grid gap-2 md:grid-cols-2">
                    <div>
                      <span className="font-semibold text-slate-600 dark:text-slate-400">
                        {tr(lang, 'Rolle im Gesamtsystem:', 'Role in Overall System:')}{' '}
                      </span>
                      <span className="text-slate-800 dark:text-slate-200">{dash.role}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-600 dark:text-slate-400">
                        {tr(lang, 'SGE-Reifegrad:', 'SGE Maturity:')}{' '}
                      </span>
                      <span className="text-slate-800 dark:text-slate-200">
                        {dash.maturitySummary}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="p-3">
                {laneItems.length === 0 ? (
                  <p className="py-2 text-xs italic text-slate-400 dark:text-slate-500">
                    {tr(lang, 'Keine aktiven TSE in diesem Teilsystem bei', 'No active SSEs in this subsystem at')}{' '}
                    {formatSgeCodeUnicode(selectedVersion.engineeringGenId)}.
                  </p>
                ) : (
                  <div
                    className={`grid grid-cols-1 gap-2.5 ${
                      detailLevel === 3
                        ? 'md:grid-cols-2 xl:grid-cols-3'
                        : 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5'
                    }`}
                  >
                    {laneItems.map((st) => renderRseCard(st, isExpanded))}
                  </div>
                )}
              </div>
            </section>
          );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Removed / Replaced RSE Section */}
      {removedList.length > 0 && (
        <section className="overflow-hidden rounded-xl border-2 border-dashed border-red-300 bg-red-50/40 dark:border-red-900/70 dark:bg-red-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-200/80 bg-red-50/80 px-4 py-2.5 dark:border-red-900/60 dark:bg-red-950/40">
            <div className="flex items-center gap-2">
              <Trash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
              <h3 className="text-sm font-bold text-red-900 dark:text-red-200">
                {tr(lang, 'Entfernte / Ersetzte TSE (Stand', 'Removed / Replaced SSEs (as of')}{' '}
                {formatSgeCodeUnicode(selectedVersion.engineeringGenId)})
              </h3>
              <span className="rounded-full bg-red-200/80 px-2 py-0.5 font-mono text-[11px] font-bold text-red-900 dark:bg-red-900/70 dark:text-red-100">
                {removedList.length}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2.5 p-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {removedList.map((st) => renderRseCard(st, false))}
          </div>
        </section>
      )}

      {/* Future RSE Collapse */}
      {futureList.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={() => setShowFutureSection((p) => !p)}
            className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <span className="inline-flex items-center gap-2">
              <Clock className="h-3.5 w-3.5" />
              <span>
                {tr(lang, 'Noch nicht eingeführte TSE bei', 'SSEs not yet introduced at')}{' '}
                {formatSgeCodeUnicode(selectedVersion.engineeringGenId)}:{' '}
                <strong className="font-mono">{futureList.length}</strong>
              </span>
            </span>
            {showFutureSection ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>

          {showFutureSection && (
            <div className="grid grid-cols-1 gap-2 border-t border-slate-200 p-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 dark:border-slate-800">
              {futureList.map(({ rse }) => (
                <button
                  key={rse.rseId}
                  type="button"
                  onClick={() => onSelectRse(rse.rseId)}
                  className="flex flex-col items-start rounded-lg border border-slate-200 bg-white p-2.5 text-left opacity-75 transition-opacity hover:opacity-100 dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
                      {rse.rseId}
                    </span>
                    <span className="rounded bg-violet-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                      ab {rse.firstVersion.split(' ')[0]}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-slate-800 dark:text-slate-200 line-clamp-2">
                    {rse.name}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <HoverTooltip data={tooltip} />
    </div>
    <ScrollToTopButton containerRef={scrollRef} />
    </div>
  );
};
