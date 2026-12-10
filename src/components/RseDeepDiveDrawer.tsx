import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Box,
  Edit3,
  FlaskConical,
  GitBranch,
  GitCommitHorizontal,
  Layers,
  Lightbulb,
  Link2,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppMode,
  ColorMode,
  CustomPalette,
  DrawerDisplayMode,
  DrawerFocusSection,
  LabelDisplayMode,
  MediaAttachment,
  NomenclatureLang,
  PhaseVersionConfig,
  RseReferenceLink,
  SgeDataset,
  SgeVariationKind,
  StatusCode,
} from '../types/sge';
import {
  getCausesForEvent,
  getKombisForRse,
  getLearningsForEvent,
  getMicroIterationsForRse,
  getRseTabCountsForEvent,
} from '../utils/sgeAnalytics';
import {
  ALL_STATUS_CODES,
  VARIATION_MARKER_COLORS,
  buildKombiColorMap,
  formatSgeCodeUnicode,
  formatStatusCodeDisplay,
  formatVariationCode,
  getEdgeStyle,
  getKombiColor,
  getLaneDisplayName,
  getSwatchForStatus,
  getVariationShortLabel,
  statusCodeToColorGroup,
  stripVersionPrefix,
} from '../utils/sgeVisualConfig';
import { tr } from '../utils/i18n';
import { ModalState } from './EntityEditModals';
import { EventMediaCarousel } from './EventMediaCarousel';
import { LightboxPayload } from './LightboxModal';
import { MediaDropzone } from './MediaDropzone';
import {
  MicroIterationAddForm,
  MicroIterationSubmitPayload,
} from './MicroIterationAddForm';
import { ReferenceBarAndTable } from './ReferenceBarAndTable';
import { ScrollToTopButton } from './ScrollToTopButton';
import { SgeIndexSpan } from './SgeStage3DetailPanel';

export interface DrawerFocusRequest {
  versionKey?: string;
  section?: DrawerFocusSection;
  nonce: number;
}

interface RseDeepDiveDrawerProps {
  rseId: string | null;
  arrowId: string | null;
  dataset: SgeDataset;
  selectedVersion: PhaseVersionConfig;
  appMode: AppMode;
  lang: NomenclatureLang;
  colorMode: ColorMode;
  labelMode: LabelDisplayMode;
  tileNumberByNodeKey?: Map<string, number>;
  displayMode: DrawerDisplayMode;
  onChangeDisplayMode: (mode: DrawerDisplayMode) => void;
  focusRequest?: DrawerFocusRequest | null;
  palette: CustomPalette;
  mediaMap: Record<string, MediaAttachment>;
  onClose: () => void;
  onSelectRse: (rseId: string) => void;
  onSelectVersionIndex: (index: number) => void;
  onQuickStatusChange: (rseId: string, versionKey: string, nextStatus: StatusCode) => void;
  onAddEventReference: (eventId: string, ref: Omit<RseReferenceLink, 'id'>) => void;
  onUpdateEventReference: (
    eventId: string,
    refId: string,
    patch: Partial<Omit<RseReferenceLink, 'id'>>
  ) => void;
  onDeleteEventReference: (eventId: string, refId: string) => void;
  onAddMicroIteration: (input: {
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
  onEditMicroIteration: (
    microId: string,
    patch: { change?: string; result?: string; evaluation?: string }
  ) => void;
  onDeleteMicroIteration: (microId: string) => void;
  onOpenModal: (modal: ModalState) => void;
  onUploadMedia: (refKey: string, file: File) => void;
  onUpdateMediaCaption: (refKey: string, caption: string) => void;
  onDeleteMedia: (refKey: string) => void;
  onOpenLightbox: (payload: LightboxPayload) => void;
}

export const RseDeepDiveDrawer: React.FC<RseDeepDiveDrawerProps> = ({
  rseId,
  arrowId,
  dataset,
  selectedVersion,
  appMode,
  lang,
  colorMode,
  labelMode,
  tileNumberByNodeKey,
  displayMode,
  onChangeDisplayMode,
  focusRequest,
  palette,
  mediaMap,
  onClose,
  onSelectRse,
  onSelectVersionIndex,
  onQuickStatusChange,
  onAddEventReference,
  onUpdateEventReference,
  onDeleteEventReference,
  onAddMicroIteration,
  onEditMicroIteration,
  onDeleteMicroIteration,
  onOpenModal,
  onUploadMedia,
  onUpdateMediaCaption,
  onDeleteMedia,
  onOpenLightbox,
}) => {
  const isEdit = appMode === 'edit';
  const isPopup = displayMode === 'popup';
  const [expandedLearningId, setExpandedLearningId] = useState<string | null>(null);
  const [editingMicroId, setEditingMicroId] = useState<string | null>(null);
  const [microDraft, setMicroDraft] = useState<{
    change: string;
    result: string;
    evaluation: string;
  } | null>(null);
  const [addingMicro, setAddingMicro] = useState<{
    versionKey: string;
    placement: 'top' | 'inline';
  } | null>(null);
  const [activeJumpVerKey, setActiveJumpVerKey] = useState<string | null>(null);
  const [highlightedVerKey, setHighlightedVerKey] = useState<string | null>(null);
  const [highlightedTargetKey, setHighlightedTargetKey] = useState<string | null>(null);
  const arrowBodyRef = useRef<HTMLDivElement | null>(null);
  const drawerBodyRef = useRef<HTMLDivElement | null>(null);
  const kombiSectionRef = useRef<HTMLElement | null>(null);
  const versionSectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const causesSectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const learningsSectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const microsSectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setAddingMicro(null);
    setActiveJumpVerKey(null);
    setHighlightedVerKey(null);
    setHighlightedTargetKey(null);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
  }, [rseId]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const triggerHighlight = (verKey: string | null, targetKey: string | null) => {
    setHighlightedVerKey(verKey);
    setHighlightedTargetKey(targetKey);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedVerKey(null);
      setHighlightedTargetKey(null);
      highlightTimerRef.current = null;
    }, 1800);
  };

  const jumpToGenerationSection = (versionKey: string) => {
    setActiveJumpVerKey(versionKey);
    const el = versionSectionRefs.current[versionKey];
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    triggerHighlight(versionKey, null);
  };

  // Handle deep-link jumps triggered by clicking top count tags on Swimlane cards
  useEffect(() => {
    if (!focusRequest || !rseId) return;
    const raf = window.requestAnimationFrame(() => {
      const { versionKey, section } = focusRequest;
      if (versionKey) setActiveJumpVerKey(versionKey);

      if (section === 'kombi' && kombiSectionRef.current) {
        kombiSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        triggerHighlight(null, 'kombi');
        return;
      }
      if (versionKey && section === 'micros' && microsSectionRefs.current[versionKey]) {
        microsSectionRefs.current[versionKey]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        triggerHighlight(versionKey, `micros:${versionKey}`);
        return;
      }
      if (versionKey && section === 'causes' && causesSectionRefs.current[versionKey]) {
        causesSectionRefs.current[versionKey]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        triggerHighlight(versionKey, `causes:${versionKey}`);
        return;
      }
      if (versionKey && section === 'learnings' && learningsSectionRefs.current[versionKey]) {
        learningsSectionRefs.current[versionKey]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        triggerHighlight(versionKey, `learnings:${versionKey}`);
        return;
      }
      if (versionKey && versionSectionRefs.current[versionKey]) {
        versionSectionRefs.current[versionKey]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        triggerHighlight(versionKey, null);
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [focusRequest, rseId]);

  const rseById = useMemo(
    () => new Map(dataset.rseList.map((r) => [r.rseId, r])),
    [dataset.rseList]
  );
  const causeById = useMemo(
    () => new Map(dataset.causes.map((c) => [c.id, c])),
    [dataset.causes]
  );
  const stepById = useMemo(
    () => new Map(dataset.steps.map((s) => [s.id, s])),
    [dataset.steps]
  );
  const kombiColorMap = useMemo(() => {
    const allIds: string[] = [];
    for (const k of dataset.kombis) allIds.push(k.kombiId);
    for (const ev of dataset.events) {
      for (const id of ev.kombiPartIds) allIds.push(id);
    }
    return buildKombiColorMap(allIds);
  }, [dataset.kombis, dataset.events]);

  // MODE A: Causal Arrow Inspector (when user clicks an SVG arrow in 2D-Swimlanes)
  const selectedArrow = useMemo(
    () => (arrowId ? dataset.arrows.find((a) => a.id === arrowId) ?? null : null),
    [dataset.arrows, arrowId]
  );

  if (selectedArrow && !rseId) {
    const style = getEdgeStyle(selectedArrow.category, lang);
    const fromStep = stepById.get(selectedArrow.from);
    const toStep = stepById.get(selectedArrow.to);
    const fromRseId = selectedArrow.fromRseId || fromStep?.rseIds[0] || '';
    const toRseId = selectedArrow.toRseId || toStep?.rseIds[0] || '';
    const arrowCauses = selectedArrow.causeIds
      .map((id) => causeById.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));

    return (
      <aside
        data-drawer-root="true"
        className={`relative flex flex-col bg-white shadow-2xl dark:bg-slate-900 ${
          isPopup
            ? 'h-[88vh] w-[90vw] max-w-[1160px] overflow-hidden rounded-2xl border border-slate-300 dark:border-slate-700'
            : 'h-full w-[92vw] max-w-[460px] border-l border-slate-300 dark:border-slate-700'
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div>
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-slate-600" />
              <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                {selectedArrow.id}
              </span>
              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${style.badgeClass}`}>
                {style.shortLabel}
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {selectedArrow.arrowType}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {isEdit && (
              <button
                type="button"
                onClick={() => onOpenModal({ kind: 'upsert-arrow', existing: selectedArrow })}
                title={tr(lang, 'Pfeil bearbeiten / löschen', 'Edit / delete arrow')}
                className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeDisplayMode(isPopup ? 'sidebar' : 'popup')}
              title={
                isPopup
                  ? tr(lang, 'An den rechten Rand minimieren', 'Dock to right sidebar')
                  : tr(lang, 'Als Fast-Vollbild-Pop-up vergrößern', 'Expand as pop-up modal')
              }
              aria-label={isPopup ? tr(lang, 'Minimieren', 'Minimize') : tr(lang, 'Vergrößern', 'Expand')}
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              {isPopup ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              title={tr(lang, 'Schließen', 'Close')}
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200/70"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div ref={arrowBodyRef} className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          <section className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              {tr(lang, 'Verbundene Knoten', 'Connected Nodes')}
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                disabled={!fromRseId}
                onClick={() => fromRseId && onSelectRse(fromRseId)}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-left hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-800"
              >
                <div>
                  <div className="text-[10px] text-slate-400">{tr(lang, 'Quelle', 'Source')} ({selectedArrow.from})</div>
                  <div className="font-mono font-bold text-blue-700 dark:text-blue-400">
                    {fromRseId || '—'} · {rseById.get(fromRseId)?.name || fromStep?.title || ''}
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              </button>
              <button
                type="button"
                disabled={!toRseId}
                onClick={() => toRseId && onSelectRse(toRseId)}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-left hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-800"
              >
                <div>
                  <div className="text-[10px] text-slate-400">{tr(lang, 'Ziel', 'Target')} ({selectedArrow.to})</div>
                  <div className="font-mono font-bold text-blue-700 dark:text-blue-400">
                    {toRseId || '—'} · {rseById.get(toRseId)?.name || toStep?.title || ''}
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              </button>
            </div>
          </section>

          <section className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              {tr(lang, 'Begründung des Entwicklungsschritts', 'Rationale for Development Step')}
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-800 dark:text-slate-100">
              {selectedArrow.rationale || tr(lang, 'Keine Begründung hinterlegt.', 'No rationale recorded.')}
            </p>
          </section>

          <section className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                <FlaskConical className="h-3.5 w-3.5" />
                <span>{tr(lang, 'Verknüpfte Ursachen & Befunde', 'Linked Causes & Findings')} ({arrowCauses.length})</span>
              </div>
              {isEdit && (
                <button
                  type="button"
                  onClick={() => onOpenModal({ kind: 'upsert-cause' })}
                  className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900"
                >
                  <Plus className="h-3 w-3" /> {tr(lang, 'Ursache', 'Cause')}
                </button>
              )}
            </div>
            <div className="mt-2.5 space-y-2.5">
              {arrowCauses.length === 0 ? (
                <p className="text-slate-500">{tr(lang, 'Keine Ursache verknüpft.', 'No cause linked.')}</p>
              ) : (
                arrowCauses.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-900/60 dark:bg-amber-950/25"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-amber-950 dark:text-amber-200">
                        {c.id} · {c.category}
                      </span>
                      {isEdit && (
                        <button
                          type="button"
                          onClick={() => onOpenModal({ kind: 'upsert-cause', existing: c })}
                          className="rounded p-1 text-slate-500 hover:bg-white"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <div className="mt-1 font-semibold text-slate-900 dark:text-white">{c.title}</div>
                    <p className="mt-2 rounded-lg border-2 border-emerald-500 bg-emerald-50/50 p-2 text-[11px] dark:border-emerald-600 dark:bg-emerald-950/25">
                      <strong className="text-emerald-800 dark:text-emerald-300">
                        {tr(lang, 'Dokumentierte Beobachtung (Fakt):', 'Documented Observation (Fact):')}
                      </strong>{' '}
                      {c.observation}
                    </p>
                    <p className="mt-1.5 rounded-lg border-2 border-dashed border-amber-500 bg-amber-50/50 p-2 text-[11px] dark:border-amber-500/80 dark:bg-amber-950/25">
                      <strong className="text-amber-800 dark:text-amber-300">
                        {tr(lang, 'Hypothese / Grenze der Nachweiskraft:', 'Hypothesis / Limit of Evidence:')}
                      </strong>{' '}
                      {c.hypothesis}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
        <ScrollToTopButton containerRef={arrowBodyRef} />
      </aside>
    );
  }

  // MODE B: RSE Deep-Dive Inspector
  const rse = rseId ? rseById.get(rseId) ?? null : null;
  const rseEvents = useMemo(
    () =>
      rseId
        ? dataset.events
            .filter((e) => e.rseId === rseId)
            .sort((a, b) => a.versionNr - b.versionNr || a.rowIndex - b.rowIndex)
        : [],
    [dataset.events, rseId]
  );
  const kombis = useMemo(() => (rseId ? getKombisForRse(rseId, dataset) : []), [dataset, rseId]);
  const microIterations = useMemo(
    () => (rseId ? getMicroIterationsForRse(rseId, dataset) : []),
    [dataset, rseId]
  );
  const matrixRow = useMemo(
    () => (rseId ? dataset.matrix.find((m) => m.rseId === rseId) ?? null : null),
    [dataset.matrix, rseId]
  );
  const microByVersionNr = useMemo(() => {
    const map = new Map<number, typeof microIterations>();
    for (const m of microIterations) {
      const key = m.versionNr ?? 0;
      const list = map.get(key) ?? [];
      list.push(m);
      map.set(key, list);
    }
    return map;
  }, [microIterations]);

  if (!rse) return null;

  const laneName = getLaneDisplayName(rse.spur, undefined, lang);
  const timelineVersions = dataset.versions.filter((ver) => {
    const hasEvent = rseEvents.some((e) => e.versionNr === ver.sortOrder);
    const hasMicro = (microByVersionNr.get(ver.sortOrder)?.length ?? 0) > 0;
    const matStatus = matrixRow?.statusByVersionKey[ver.versionKey] ?? '';
    return hasEvent || hasMicro || Boolean(matStatus);
  });

  const activeOverviewVerKey = activeJumpVerKey ?? selectedVersion.versionKey;
  const activeVerObj =
    dataset.versions.find((v) => v.versionKey === activeOverviewVerKey) ?? selectedVersion;
  const activeEv = rseEvents.find((e) => e.versionNr === activeVerObj.sortOrder) ?? null;
  const activeRseTab = activeEv ? getRseTabCountsForEvent(activeEv, dataset) : null;
  const activeVerMicros = microByVersionNr.get(activeVerObj.sortOrder) ?? [];
  const activeVerCauses = activeEv ? getCausesForEvent(activeEv, dataset) : [];
  const activeVerLearnings = activeEv ? getLearningsForEvent(activeEv, dataset) : [];

  const totalCausesCount = rseEvents.reduce(
    (sum, ev) => sum + getCausesForEvent(ev, dataset).length,
    0
  );
  const totalLearningsCount = rseEvents.reduce(
    (sum, ev) => sum + getLearningsForEvent(ev, dataset).length,
    0
  );

  const firstMicroVerKey =
    activeVerMicros.length > 0
      ? activeVerObj.versionKey
      : timelineVersions.find((v) => (microByVersionNr.get(v.sortOrder)?.length ?? 0) > 0)
          ?.versionKey ?? null;
  const firstCauseVerKey =
    activeVerCauses.length > 0
      ? activeVerObj.versionKey
      : timelineVersions.find((v) => {
          const ev = rseEvents.find((e) => e.versionNr === v.sortOrder);
          return ev ? getCausesForEvent(ev, dataset).length > 0 : false;
        })?.versionKey ?? null;
  const firstLearningVerKey =
    activeVerLearnings.length > 0
      ? activeVerObj.versionKey
      : timelineVersions.find((v) => {
          const ev = rseEvents.find((e) => e.versionNr === v.sortOrder);
          return ev ? getLearningsForEvent(ev, dataset).length > 0 : false;
        })?.versionKey ?? null;

  const quickKombiIds: string[] =
    activeEv && activeEv.kombiPartIds.length > 0
      ? activeEv.kombiPartIds
      : kombis.map((k) => k.kombiId);

  const jumpToTarget = (
    section: 'overview' | 'micros' | 'causes' | 'learnings' | 'kombi',
    targetVerKey?: string | null
  ) => {
    if (section === 'kombi') {
      if (kombiSectionRef.current) {
        kombiSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        triggerHighlight(null, 'kombi');
      }
      return;
    }
    const verKey = targetVerKey ?? activeOverviewVerKey;
    if (!verKey) return;
    setActiveJumpVerKey(verKey);
    if (section === 'micros' && microsSectionRefs.current[verKey]) {
      microsSectionRefs.current[verKey]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      triggerHighlight(verKey, `micros:${verKey}`);
      return;
    }
    if (section === 'causes' && causesSectionRefs.current[verKey]) {
      causesSectionRefs.current[verKey]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      triggerHighlight(verKey, `causes:${verKey}`);
      return;
    }
    if (section === 'learnings' && learningsSectionRefs.current[verKey]) {
      learningsSectionRefs.current[verKey]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      triggerHighlight(verKey, `learnings:${verKey}`);
      return;
    }
    if (versionSectionRefs.current[verKey]) {
      versionSectionRefs.current[verKey]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      triggerHighlight(verKey, null);
    } else if (drawerBodyRef.current) {
      drawerBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const defaultMicroBox = microIterations[microIterations.length - 1]?.detailBox || 'Box Manuell';

  const handleSubmitNewMicro = (
    payload: MicroIterationSubmitPayload,
    attachedPhotos: File[]
  ) => {
    onAddMicroIteration(payload);
    attachedPhotos.forEach((file, idx) => {
      const refKey = idx === 0 ? `micro:${payload.id}` : `micro:${payload.id}::${idx + 1}`;
      onUploadMedia(refKey, file);
    });
    setAddingMicro(null);
  };

  return (
    <aside
      data-drawer-root="true"
      aria-label={`RSE Deep-Dive: ${rse.rseId}`}
      className={`relative flex flex-col bg-white shadow-2xl dark:bg-slate-900 ${
        isPopup
          ? 'h-[88vh] w-[90vw] max-w-[1280px] overflow-hidden rounded-2xl border border-slate-300 dark:border-slate-700'
          : 'h-full w-[94vw] max-w-[560px] border-l border-slate-300 dark:border-slate-700'
      }`}
    >
      {/* Header */}
      <div className="border-b border-slate-200 bg-slate-50/90 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white dark:bg-blue-600">
                {rse.rseId}
              </span>
              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {laneName}
              </span>
              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {rse.currentLifecycle}
              </span>
            </div>

            <h2 className="mt-2 text-base font-bold leading-snug text-slate-950 dark:text-white">
              {rse.name}
            </h2>

            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              <span>{tr(lang, 'Herkunft:', 'Origin:')} {rse.origin}</span>
              <span>·</span>
              <span>{tr(lang, 'Erstversion:', 'Initial Version:')} {rse.firstVersion}</span>
              {rse.removalVersion && (
                <>
                  <span>·</span>
                  <span className="font-semibold text-red-700 dark:text-red-400">
                    {tr(lang, 'Entfall:', 'Removed:')} {rse.removalVersion}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isEdit && (
              <button
                type="button"
                onClick={() => onOpenModal({ kind: 'edit-rse', rse })}
                title={tr(lang, 'TSE-Stammdaten bearbeiten / löschen', 'Edit / delete SSE master data')}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{tr(lang, 'TSE', 'SSE')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeDisplayMode(isPopup ? 'sidebar' : 'popup')}
              title={
                isPopup
                  ? tr(lang, 'An den rechten Rand minimieren', 'Dock to right sidebar')
                  : tr(lang, 'Als Fast-Vollbild-Pop-up vergrößern', 'Expand as pop-up modal')
              }
              aria-label={
                isPopup
                  ? tr(lang, 'An den rechten Rand minimieren', 'Dock to right sidebar')
                  : tr(lang, 'Als Fast-Vollbild-Pop-up vergrößern', 'Expand as pop-up modal')
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              {isPopup ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              title={tr(lang, 'Schließen', 'Close')}
              aria-label={tr(lang, 'Deep-Dive schließen', 'Close detail view')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Quick-Jump Buttons mirroring all upper tile tags (above the Entwicklungsleiste) */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => jumpToTarget('overview', activeOverviewVerKey)}
            title={
              activeRseTab
                ? tr(
                    lang,
                    `${activeRseTab.totalRse} betroffene Teilsystemelemente — zum Generationsabschnitt springen`,
                    `${activeRseTab.totalRse} affected subsystem elements — jump to generation section`
                  )
                : tr(lang, 'Zum aktiven Generationsabschnitt springen', 'Jump to active generation section')
            }
            className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-900 shadow-2xs transition-colors hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
          >
            <Box className="h-3 w-3 shrink-0" />
            <span>
              {activeRseTab
                ? `${activeRseTab.totalRse} ${tr(lang, 'TSE', 'SSE')}`
                : `1 ${tr(lang, 'TSE', 'SSE')}`}
            </span>
          </button>

          {(activeVerMicros.length > 0 || microIterations.length > 0) && (
            <button
              type="button"
              onClick={() => jumpToTarget('micros', firstMicroVerKey)}
              title={tr(
                lang,
                `${activeVerMicros.length > 0 ? activeVerMicros.length : microIterations.length} Mikro-Iteration(en) — direkt dorthin springen`,
                `${activeVerMicros.length > 0 ? activeVerMicros.length : microIterations.length} micro-iteration(s) — jump directly`
              )}
              className="inline-flex items-center gap-1 rounded-md border border-blue-300 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-900 shadow-2xs transition-colors hover:bg-blue-100 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-900/60"
            >
              <RefreshCw className="h-3 w-3 shrink-0" />
              <span>
                {activeVerMicros.length > 0
                  ? `${activeVerMicros.length} ${tr(lang, 'Mikro-It.', 'Micro-It.')}`
                  : `${microIterations.length} ${tr(lang, 'Mikro-It. (ges.)', 'Micro-It. (all)')}`}
              </span>
            </button>
          )}

          {(activeVerCauses.length > 0 || totalCausesCount > 0) && (
            <button
              type="button"
              onClick={() => jumpToTarget('causes', firstCauseVerKey)}
              title={tr(
                lang,
                `${activeVerCauses.length > 0 ? activeVerCauses.length : totalCausesCount} Test-/Ursachen-Befund(e) — direkt dorthin springen`,
                `${activeVerCauses.length > 0 ? activeVerCauses.length : totalCausesCount} test/cause finding(s) — jump directly`
              )}
              className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900 shadow-2xs transition-colors hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
            >
              <FlaskConical className="h-3 w-3 shrink-0" />
              <span>
                {activeVerCauses.length > 0
                  ? `${activeVerCauses.length} ${tr(lang, 'Befunde', 'Findings')}`
                  : `${totalCausesCount} ${tr(lang, 'Befunde (ges.)', 'Findings (all)')}`}
              </span>
            </button>
          )}

          {(activeVerLearnings.length > 0 || totalLearningsCount > 0) && (
            <button
              type="button"
              onClick={() => jumpToTarget('learnings', firstLearningVerKey)}
              title={tr(
                lang,
                `${activeVerLearnings.length > 0 ? activeVerLearnings.length : totalLearningsCount} Learning(s) — direkt dorthin springen`,
                `${activeVerLearnings.length > 0 ? activeVerLearnings.length : totalLearningsCount} learning(s) — jump directly`
              )}
              className="inline-flex items-center gap-1 rounded-md border border-purple-300 bg-purple-50 px-2 py-0.5 text-[10px] font-bold text-purple-900 shadow-2xs transition-colors hover:bg-purple-100 dark:border-purple-700 dark:bg-purple-950/60 dark:text-purple-200 dark:hover:bg-purple-900/60"
            >
              <Lightbulb className="h-3 w-3 shrink-0" />
              <span>
                {activeVerLearnings.length > 0
                  ? `${activeVerLearnings.length} Learnings`
                  : `${totalLearningsCount} ${tr(lang, 'Learnings (ges.)', 'Learnings (all)')}`}
              </span>
            </button>
          )}

          {quickKombiIds.map((kId) => {
            const kColor = getKombiColor(kId, kombiColorMap);
            return (
              <button
                key={kId}
                type="button"
                onClick={() => jumpToTarget('kombi')}
                title={tr(
                  lang,
                  `Funktionsintegration ${kId} — direkt dorthin springen`,
                  `Functional integration ${kId} — jump directly`
                )}
                style={{
                  backgroundColor: kColor.bg,
                  borderColor: kColor.stroke,
                  color: kColor.text,
                }}
                className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold shadow-2xs transition-all hover:brightness-95"
              >
                <Link2 className="h-3 w-3 shrink-0" />
                <span>{kId}</span>
              </button>
            );
          })}
        </div>

        {/* Mini Version Status Strip (adapts dynamically to added/removed columns & labelMode) */}
        <div
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, dataset.versions.length)}, minmax(0, 1fr))`,
          }}
          className="mt-3 grid gap-1"
        >
          {dataset.versions.map((ver, idx) => {
            const stCode = matrixRow?.statusByVersionKey[ver.versionKey] ?? '';
            const sw = getSwatchForStatus(stCode, colorMode, palette, rse.currentLifecycle);
            const isCurrent = ver.versionKey === activeOverviewVerKey;
            const existingEv = rseEvents.find((e) => e.versionNr === ver.sortOrder);
            const hasSection = timelineVersions.some((tv) => tv.versionKey === ver.versionKey);
            const tileSeqNum = tileNumberByNodeKey?.get(`${rse.rseId}::${ver.versionKey}`);
            return (
              <button
                key={ver.versionKey}
                type="button"
                title={
                  hasSection
                    ? tr(
                        lang,
                        `Zu ${formatSgeCodeUnicode(ver.engineeringGenId)} (${stripVersionPrefix(ver.phaseName)}) springen`,
                        `Jump to ${formatSgeCodeUnicode(ver.engineeringGenId)} (${stripVersionPrefix(ver.phaseName)})`
                      )
                    : isEdit
                      ? tr(
                          lang,
                          `Neues Event für ${formatSgeCodeUnicode(ver.engineeringGenId)} anlegen`,
                          `Create new event for ${formatSgeCodeUnicode(ver.engineeringGenId)}`
                        )
                      : tr(
                          lang,
                          `${formatSgeCodeUnicode(ver.engineeringGenId)}: kein Eintrag`,
                          `${formatSgeCodeUnicode(ver.engineeringGenId)}: no entry`
                        )
                }
                onClick={() => {
                  onSelectVersionIndex(idx);
                  if (hasSection) {
                    jumpToGenerationSection(ver.versionKey);
                  } else if (isEdit && !stCode) {
                    setActiveJumpVerKey(ver.versionKey);
                    onOpenModal({
                      kind: 'upsert-event',
                      rseId: rse.rseId,
                      versionKey: ver.versionKey,
                      existing: existingEv,
                    });
                  } else {
                    setActiveJumpVerKey(ver.versionKey);
                  }
                }}
                style={
                  stCode
                    ? {
                        backgroundColor: sw.bg,
                        borderColor: sw.border,
                        color: sw.text,
                        borderStyle: sw.dashed ? 'dashed' : 'solid',
                      }
                    : undefined
                }
                className={`flex flex-col items-center rounded border py-1 text-center transition-all ${
                  !stCode
                    ? 'border-slate-200 bg-white text-slate-400 dark:border-slate-800 dark:bg-slate-900'
                    : 'cursor-pointer'
                } ${
                  isCurrent
                    ? 'ring-2 ring-blue-600 ring-offset-1 shadow-xs dark:ring-blue-400 dark:ring-offset-slate-900'
                    : 'hover:brightness-95'
                }`}
              >
                <span className="text-[10px] font-semibold">
                  {labelMode === 'laufnummer' && tileSeqNum !== undefined ? (
                    <span className="font-mono font-bold tabular-nums">{tileSeqNum}</span>
                  ) : (
                    <SgeIndexSpan code={ver.engineeringGenId} />
                  )}
                </span>
                <span className="font-mono text-[9px] font-bold">
                  {stCode
                    ? colorMode === 'variation'
                      ? getVariationShortLabel(stCode, lang)
                      : statusCodeToColorGroup(stCode)
                    : isEdit
                      ? '+'
                      : '—'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Body */}
      <div ref={drawerBodyRef} className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {/* Function Summary + RSE-level Photo */}
        <section className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/50">
          <div>
            <div className="font-semibold text-slate-700 dark:text-slate-300">
              {tr(lang, 'Funktionsbeschreibung & Historie im Überblick', 'Function Summary & History Overview')}
            </div>
            <p className="mt-1 leading-relaxed text-slate-800 dark:text-slate-200">
              {rse.functionSummary || tr(lang, 'Keine Funktionsbeschreibung hinterlegt.', 'No function summary recorded.')}
            </p>
            {rse.predecessorOrReplacement && (
              <div className="mt-2 border-t border-slate-200/80 pt-2 text-[11px] font-medium text-amber-900 dark:border-slate-800 dark:text-amber-300">
                {tr(lang, 'Vorgänger / Ersatz:', 'Predecessor / Replacement:')} {rse.predecessorOrReplacement}
              </div>
            )}
          </div>

          <MediaDropzone
            refKey={`rse:${rse.rseId}`}
            mediaRefLabel={`media/${rse.rseId.replace('.', '_')}_Uebersicht.png`}
            title={`${rse.rseId} – ${rse.name}`}
            attachment={mediaMap[`rse:${rse.rseId}`]}
            appMode={appMode}
            lang={lang}
            compact
            onUploadFile={onUploadMedia}
            onUpdateCaption={onUpdateMediaCaption}
            onDelete={onDeleteMedia}
            onOpenLightbox={onOpenLightbox}
          />
        </section>

        {/* Edit Mode Quick Creation Bar */}
        {isEdit && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/60 p-2 text-[11px] dark:border-amber-900/60 dark:bg-amber-950/30">
            <span className="mr-1 font-bold text-amber-950 dark:text-amber-200">
              {tr(lang, 'Hinzufügen:', 'Add:')}
            </span>
            <button
              type="button"
              onClick={() =>
                onOpenModal({
                  kind: 'upsert-event',
                  rseId: rse.rseId,
                  versionKey: selectedVersion.versionKey,
                })
              }
              className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100"
            >
              <Plus className="h-3 w-3 text-blue-600" /> Event
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenModal({
                  kind: 'upsert-arrow',
                  defaultFromRse: rse.rseId,
                  defaultFromVer: selectedVersion.versionKey,
                })
              }
              className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100"
            >
              <Plus className="h-3 w-3 text-violet-600" /> {tr(lang, 'Wirkpfeil', 'Causal Arrow')}
            </button>
            <button
              type="button"
              onClick={() => onOpenModal({ kind: 'upsert-cause' })}
              className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100"
            >
              <Plus className="h-3 w-3 text-amber-600" /> {tr(lang, 'Ursache', 'Cause')}
            </button>
            <button
              type="button"
              onClick={() => onOpenModal({ kind: 'upsert-learning' })}
              className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100"
            >
              <Plus className="h-3 w-3 text-indigo-600" /> Learning
            </button>
            <button
              type="button"
              onClick={() =>
                setAddingMicro((prev) =>
                  prev?.placement === 'top'
                    ? null
                    : { versionKey: activeOverviewVerKey, placement: 'top' }
                )
              }
              className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100"
            >
              <Plus className="h-3 w-3 text-teal-600" /> {tr(lang, 'Mikro-It.', 'Micro-It.')}
            </button>
          </div>
        )}

        {/* Inline Add Micro-Iteration Form (when triggered from Top Quick Creation Bar) */}
        {isEdit && addingMicro?.placement === 'top' && (
          <MicroIterationAddForm
            rseId={rse.rseId}
            dataset={dataset}
            initialVersionKey={addingMicro.versionKey}
            allowVersionSelect
            defaultDetailBox={defaultMicroBox}
            lang={lang}
            onSubmit={handleSubmitNewMicro}
            onCancel={() => setAddingMicro(null)}
          />
        )}

        {/* KOMBI-xx Integrations */}
        {kombis.length > 0 && (
          <section
            ref={kombiSectionRef}
            className={`space-y-2.5 scroll-mt-4 rounded-xl transition-all duration-300 ${
              highlightedTargetKey === 'kombi'
                ? 'p-2 ring-2 ring-teal-500 ring-offset-2 dark:ring-offset-slate-900'
                : ''
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 dark:text-teal-300">
              <Link2 className="h-4 w-4" />
              <span>{tr(lang, 'Funktionsintegrationen', 'Functional Integrations')} ({kombis.length})</span>
            </div>

            {kombis.map((kombi) => {
              const kColor = getKombiColor(kombi.kombiId, kombiColorMap);
              const refKey = kombi.mediaRef || `kombi:${kombi.kombiId}`;
              return (
                <div
                  key={kombi.kombiId}
                  style={{
                    backgroundColor: kColor.bg,
                    borderColor: kColor.stroke,
                    color: kColor.text,
                  }}
                  className="rounded-xl border-2 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        style={{ backgroundColor: kColor.stroke }}
                        className="rounded px-1.5 py-0.5 font-mono text-[11px] font-bold text-white"
                      >
                        {kombi.kombiId}
                      </span>
                      <span className="font-semibold">{kombi.variationType}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-white/75 px-1.5 py-0.5 font-mono text-[10px] font-medium">
                        {tr(lang, 'ab', 'from')} {kombi.integratedFromPhase}
                      </span>
                      {isEdit && (
                        <button
                          type="button"
                          onClick={() => onOpenModal({ kind: 'upsert-kombi', existing: kombi })}
                          className="rounded bg-white/80 p-1 text-slate-800 hover:bg-white"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-1.5 text-[13px] font-bold leading-snug">{kombi.partName}</div>
                  <p className="mt-1 leading-relaxed opacity-90">{kombi.rationale}</p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {kombi.involvedRseIds.map((otherId) => {
                      const otherRse = rseById.get(otherId);
                      const isSelf = otherId === rse.rseId;
                      return (
                        <button
                          key={otherId}
                          type="button"
                          onClick={() => !isSelf && onSelectRse(otherId)}
                          style={
                            isSelf
                              ? {
                                  backgroundColor: kColor.stroke,
                                  borderColor: kColor.stroke,
                                  color: '#ffffff',
                                }
                              : {
                                  borderColor: kColor.stroke,
                                  color: kColor.text,
                                }
                          }
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] ${
                            isSelf
                              ? 'font-bold cursor-default'
                              : 'bg-white/85 font-medium hover:bg-white'
                          }`}
                        >
                          <span className="font-mono font-bold">{otherId}</span>
                          {otherRse && <span className="max-w-[140px] truncate">{otherRse.name}</span>}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3">
                    <MediaDropzone
                      refKey={refKey}
                      mediaRefLabel={kombi.mediaRef}
                      title={`${kombi.kombiId}: ${kombi.partName}`}
                      attachment={mediaMap[refKey] ?? mediaMap[`kombi:${kombi.kombiId}`]}
                      appMode={appMode}
                      lang={lang}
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
          </section>
        )}

        {/* Chronological Version Events + Embedded Micro-Iterations Sub-Timeline */}
        <section className="space-y-3">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
            <GitCommitHorizontal className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>
              {tr(lang, 'Chronologische Versions-Historie', 'Chronological Version History')} ({rseEvents.length} Events ·{' '}
              {microIterations.length} {tr(lang, 'Mikro-Iterationen', 'Micro-Iterations')})
            </span>
          </h3>

          <div className="relative space-y-4 pl-4 before:absolute before:bottom-2 before:left-[6px] before:top-2 before:w-[2px] before:bg-slate-200 dark:before:bg-slate-800">
            {timelineVersions.map((ver) => {
              const ev = rseEvents.find((e) => e.versionNr === ver.sortOrder) ?? null;
              const matStatus = matrixRow?.statusByVersionKey[ver.versionKey] ?? '';
              const effectiveStatus = (ev?.statusCode ?? matStatus) as StatusCode | '';
              const swatch = getSwatchForStatus(
                effectiveStatus,
                colorMode,
                palette,
                rse.currentLifecycle
              );
              const isCurrentVer = ver.versionKey === activeOverviewVerKey;
              const isHighlightedVer = highlightedVerKey === ver.versionKey;
              const verMicros = microByVersionNr.get(ver.sortOrder) ?? [];
              const linkedCauses = ev ? getCausesForEvent(ev, dataset) : [];
              const linkedLearnings = ev ? getLearningsForEvent(ev, dataset) : [];

              return (
                <div
                  key={ver.versionKey}
                  ref={(el) => {
                    versionSectionRefs.current[ver.versionKey] = el;
                  }}
                  className="relative scroll-mt-4"
                >
                  <span
                    style={{ backgroundColor: swatch.border }}
                    className={`absolute -left-[15px] top-3 h-3 w-3 rounded-full border-2 border-white dark:border-slate-900 ${
                      isHighlightedVer
                        ? 'ring-2 ring-blue-500 animate-ping'
                        : isCurrentVer
                          ? 'ring-2 ring-blue-600 dark:ring-blue-400'
                          : ''
                    }`}
                  />

                  <div
                    className={`rounded-xl border transition-all duration-300 ${
                      isHighlightedVer
                        ? 'border-blue-500 ring-2 ring-blue-500/75 ring-offset-2 shadow-lg dark:border-blue-400 dark:ring-blue-400 dark:ring-offset-slate-900'
                        : isCurrentVer
                          ? 'border-slate-900 shadow-sm dark:border-blue-400'
                          : 'border-slate-200 dark:border-slate-800'
                    } bg-white dark:bg-slate-900/90`}
                  >
                    {/* Version Header Bar */}
                    <div
                      style={{
                        backgroundColor: swatch.bg,
                        color: swatch.text,
                        borderBottomColor: swatch.border,
                      }}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-t-[10px] border-b px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-800">
                          <SgeIndexSpan code={ver.generationId} /> ·{' '}
                          <SgeIndexSpan code={ver.engineeringGenId} />
                        </span>
                        <span className="font-bold">{stripVersionPrefix(ver.phaseName)}</span>
                        {isEdit && effectiveStatus ? (
                          <select
                            value={effectiveStatus}
                            onChange={(e) =>
                              onQuickStatusChange(
                                rse.rseId,
                                ver.versionKey,
                                e.target.value as StatusCode
                              )
                            }
                            className="rounded border border-black/20 bg-white/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-900"
                          >
                            {ALL_STATUS_CODES.map((c) => (
                              <option key={c} value={c}>
                                {formatStatusCodeDisplay(c, lang)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          effectiveStatus && (
                            <span
                              style={{ borderColor: swatch.border }}
                              className="rounded border bg-white/85 px-1.5 py-0.5 font-mono text-[10px] font-bold"
                            >
                              {colorMode === 'variation'
                                ? getVariationShortLabel(effectiveStatus, lang)
                                : statusCodeToColorGroup(effectiveStatus)}
                            </span>
                          )
                        )}
                        {ev && <span className="font-mono text-[10px] opacity-80">{ev.eventId}</span>}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {ev && (
                          <span className="text-[10px] font-semibold opacity-85">
                            {ev.variationType}
                          </span>
                        )}
                        {isEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenModal({
                                kind: 'upsert-event',
                                rseId: rse.rseId,
                                versionKey: ver.versionKey,
                                existing: ev ?? undefined,
                              })
                            }
                            title={
                              ev
                                ? tr(lang, 'Event bearbeiten / löschen', 'Edit / delete event')
                                : tr(lang, 'Event anlegen', 'Create event')
                            }
                            className="rounded bg-white/80 p-1 text-slate-800 hover:bg-white"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 p-3 text-xs">
                      {!ev ? (
                        <p className="italic text-slate-500 dark:text-slate-400">
                          {tr(
                            lang,
                            'Unverändert übernommen (Carry over / CV) aus vorheriger Version.',
                            'Carried over unchanged (CV) from previous version.'
                          )}
                        </p>
                      ) : (
                        <>
                          {ev.shortTitle && ev.shortTitle.trim() && (
                            <div className="text-[13px] font-bold leading-snug text-slate-950 dark:text-white">
                              {ev.shortTitle}
                            </div>
                          )}

                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                              {tr(lang, 'Zustand', 'State')}
                            </div>
                            <p className="mt-0.5 leading-relaxed text-slate-900 dark:text-slate-100">
                              {ev.stateDescription || '—'}
                            </p>
                          </div>

                          {ev.rationale && (
                            <div>
                              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                {tr(lang, 'Begründung', 'Rationale')}
                              </div>
                              <p className="mt-0.5 leading-relaxed text-slate-700 dark:text-slate-300">
                                {ev.rationale}
                              </p>
                            </div>
                          )}

                          {(ev.plannedValue || ev.actualValue) && (
                            <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50/80 p-2 text-[11px] dark:border-slate-700 dark:bg-slate-950/40">
                              <div>
                                <div className="text-[9.5px] font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                                  {tr(lang, 'Soll', 'Target')} ({ev.metricLabel || tr(lang, 'Planung', 'Planned')})
                                </div>
                                <div className="font-mono font-bold text-slate-900 dark:text-white">
                                  {ev.plannedValue || '—'} {ev.plannedValue ? ev.metricUnit || '' : ''}
                                </div>
                              </div>
                              <div>
                                <div className="text-[9.5px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                                  {tr(lang, 'Ist', 'Actual')} ({ev.isPlanned ? 'EC' : 'UD'})
                                </div>
                                <div className="font-mono font-bold text-slate-900 dark:text-white">
                                  {ev.actualValue || '—'} {ev.actualValue ? ev.metricUnit || '' : ''}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Linked Ursachen */}
                          {(linkedCauses.length > 0 || isEdit) && (
                            <div
                              ref={(el) => {
                                causesSectionRefs.current[ver.versionKey] = el;
                              }}
                              className={`space-y-2 border-t border-slate-100 pt-2.5 dark:border-slate-800 rounded-lg transition-all duration-300 ${
                                highlightedTargetKey === `causes:${ver.versionKey}`
                                  ? 'p-2 ring-2 ring-amber-500 bg-amber-50/40 dark:bg-amber-950/30'
                                  : ''
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                                  <FlaskConical className="h-3.5 w-3.5" />
                                  <span>{tr(lang, 'Ursachen & Befunde', 'Causes & Findings')} ({linkedCauses.length})</span>
                                </div>
                                {isEdit && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenModal({
                                        kind: 'upsert-cause',
                                        attachToEventId: ev.eventId,
                                      })
                                    }
                                    className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900"
                                  >
                                    <Plus className="h-2.5 w-2.5" /> {tr(lang, 'Ursache', 'Cause')}
                                  </button>
                                )}
                              </div>
                              {linkedCauses.map((cause) => (
                                <div
                                  key={cause.id}
                                  className="rounded-lg border border-amber-200/80 bg-amber-50/50 p-2.5 dark:border-amber-900/60 dark:bg-amber-950/25"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono font-bold text-amber-950 dark:text-amber-200">
                                      {cause.id}
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[10px] font-medium text-amber-800 dark:text-amber-300">
                                        {cause.category}
                                      </span>
                                      {isEdit && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onOpenModal({ kind: 'upsert-cause', existing: cause })
                                          }
                                          className="rounded p-0.5 text-slate-500 hover:bg-white"
                                        >
                                          <Edit3 className="h-3 w-3" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                                    {cause.title}
                                  </div>
                                  <div className="mt-1.5 grid gap-2 text-[11px]">
                                    {(cause.plannedValue || cause.actualValue) && (
                                      <div className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[10.5px] dark:border-slate-700 dark:bg-slate-900">
                                        <span className="font-sans font-semibold text-slate-500">
                                          {cause.metricLabel || tr(lang, 'Soll / Ist', 'Target / Actual')}
                                        </span>
                                        <span className="font-bold text-slate-800 dark:text-slate-100">
                                          {tr(lang, 'Soll', 'Target')} {cause.plannedValue || '—'} → {tr(lang, 'Ist', 'Actual')} {cause.actualValue || '—'}{' '}
                                          {cause.metricUnit || ''}
                                        </span>
                                      </div>
                                    )}
                                    <div className="rounded-lg border-2 border-emerald-500 bg-emerald-50/50 p-2 dark:border-emerald-600 dark:bg-emerald-950/25">
                                      <span className="font-bold text-emerald-800 dark:text-emerald-300">
                                        {tr(lang, 'Dokumentierte Beobachtung (Fakt):', 'Documented Observation (Fact):')}{' '}
                                      </span>
                                      <span className="text-slate-800 dark:text-slate-100">
                                        {cause.observation || '—'}
                                      </span>
                                    </div>
                                    <div className="rounded-lg border-2 border-dashed border-amber-500 bg-amber-50/50 p-2 dark:border-amber-500/80 dark:bg-amber-950/25">
                                      <span className="font-bold text-amber-800 dark:text-amber-300">
                                        {tr(lang, 'Hypothese / Grenze der Nachweiskraft:', 'Hypothesis / Limit of Evidence:')}{' '}
                                      </span>
                                      <span className="text-slate-700 dark:text-slate-200">
                                        {cause.hypothesis || '—'}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Steps & Learnings */}
                          {(ev.stepIds.length > 0 || linkedLearnings.length > 0) && (
                            <div
                              ref={(el) => {
                                learningsSectionRefs.current[ver.versionKey] = el;
                              }}
                              className={`flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800 rounded-lg transition-all duration-300 ${
                                highlightedTargetKey === `learnings:${ver.versionKey}`
                                  ? 'p-2 ring-2 ring-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/35'
                                  : ''
                              }`}
                            >
                              {ev.stepIds.map((sId) => (
                                <span
                                  key={sId}
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  <Layers className="h-2.5 w-2.5" />
                                  {sId}
                                </span>
                              ))}

                              {linkedLearnings.map((l) => {
                                const isOpen = expandedLearningId === `${ev.eventId}:${l.id}`;
                                return (
                                  <button
                                    key={l.id}
                                    type="button"
                                    onClick={() =>
                                      setExpandedLearningId(
                                        isOpen ? null : `${ev.eventId}:${l.id}`
                                      )
                                    }
                                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                                      isOpen
                                        ? 'border-indigo-600 bg-indigo-600 text-white'
                                        : 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                                    }`}
                                  >
                                    <Lightbulb className="h-2.5 w-2.5" />
                                    <span>{l.id}</span>
                                    <span className="max-w-[140px] truncate font-sans font-medium">
                                      {l.title}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {linkedLearnings.map((l) => {
                            if (expandedLearningId !== `${ev.eventId}:${l.id}`) return null;
                            return (
                              <div
                                key={l.id}
                                className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-2.5 text-[11px] dark:border-indigo-800 dark:bg-indigo-950/40"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-indigo-900 dark:text-indigo-200">
                                    {l.id} · {l.title} ({l.topic})
                                  </span>
                                  {isEdit && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenModal({ kind: 'upsert-learning', existing: l })
                                      }
                                      className="rounded p-0.5 text-slate-500 hover:bg-white"
                                    >
                                      <Edit3 className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                                <p className="mt-1 leading-relaxed text-slate-800 dark:text-slate-200">
                                  <strong>{tr(lang, 'Prinzip:', 'Principle:')}</strong> {l.principle}
                                </p>
                                {l.scientificContext && (
                                  <p className="mt-1 text-slate-600 dark:text-slate-400">
                                    <strong>DRM / Paper:</strong> {l.scientificContext}
                                  </p>
                                )}
                              </div>
                            );
                          })}

                          {/* Expandable Structured Reference Table inside Event */}
                          <ReferenceBarAndTable
                            eventId={ev.eventId}
                            references={ev.references}
                            rseList={dataset.rseList}
                            appMode={appMode}
                            lang={lang}
                            defaultExpanded={ev.references.length > 0}
                            onAddReference={onAddEventReference}
                            onUpdateReference={onUpdateEventReference}
                            onDeleteReference={onDeleteEventReference}
                            onSelectRse={onSelectRse}
                          />

                          {/* Event Photos Carousel (multi-photo per step; side-by-side grid in near-fullscreen Pop-up) */}
                          <EventMediaCarousel
                            eventId={ev.eventId}
                            mediaRef={ev.mediaRef}
                            title={`${rse.rseId} (${ver.versionKey}) – ${ev.eventId}`}
                            mediaMap={mediaMap}
                            appMode={appMode}
                            lang={lang}
                            compact={!isPopup}
                            galleryGrid={isPopup}
                            onUploadFile={onUploadMedia}
                            onUpdateCaption={onUpdateMediaCaption}
                            onDelete={onDeleteMedia}
                            onOpenLightbox={onOpenLightbox}
                          />
                        </>
                      )}

                      {/* Nested Vertical Sub-Timeline of Micro-Iterations */}
                      {(verMicros.length > 0 || isEdit) && (
                        <div
                          ref={(el) => {
                            microsSectionRefs.current[ver.versionKey] = el;
                          }}
                          className={`mt-2 rounded-lg border p-2.5 transition-all duration-300 ${
                            highlightedTargetKey === `micros:${ver.versionKey}`
                              ? 'border-blue-500 bg-blue-50/80 ring-2 ring-blue-500 dark:bg-blue-950/50'
                              : 'border-blue-200/80 bg-blue-50/35 dark:border-blue-900/60 dark:bg-blue-950/20'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-800 dark:text-blue-300">
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>
                                {tr(lang, 'Mikro-Iterationen in', 'Micro-Iterations in')}{' '}
                                {formatSgeCodeUnicode(ver.engineeringGenId)} ({verMicros.length})
                              </span>
                            </div>
                            {isEdit && (
                              <button
                                type="button"
                                onClick={() =>
                                  setAddingMicro((prev) =>
                                    prev?.placement === 'inline' &&
                                    prev.versionKey === ver.versionKey
                                      ? null
                                      : { versionKey: ver.versionKey, placement: 'inline' }
                                  )
                                }
                                className="inline-flex items-center gap-0.5 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-900 hover:bg-blue-200 dark:bg-blue-900/60 dark:text-blue-200"
                              >
                                <Plus className="h-2.5 w-2.5" /> {tr(lang, 'Hinzufügen', 'Add')}
                              </button>
                            )}
                          </div>

                          {/* Directly Inline Add Form inside THIS version's Mikro-Iterationen box */}
                          {isEdit &&
                            addingMicro?.placement === 'inline' &&
                            addingMicro.versionKey === ver.versionKey && (
                              <MicroIterationAddForm
                                rseId={rse.rseId}
                                dataset={dataset}
                                initialVersionKey={ver.versionKey}
                                defaultDetailBox={
                                  verMicros[verMicros.length - 1]?.detailBox || defaultMicroBox
                                }
                                lang={lang}
                                onSubmit={handleSubmitNewMicro}
                                onCancel={() => setAddingMicro(null)}
                              />
                            )}

                          {verMicros.length > 0 && (
                            <ol className="relative mt-2 space-y-2.5 pl-4 before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-[2px] before:bg-blue-200 dark:before:bg-blue-800/80">
                              {verMicros.map((m) => {
                                const isEditingMicro = editingMicroId === m.id;
                                return (
                                  <li
                                    key={m.id}
                                    className="relative rounded-lg border border-slate-200/90 bg-white p-2.5 dark:border-slate-700/80 dark:bg-slate-900"
                                  >
                                    <span className="absolute -left-[15px] top-3 h-2.5 w-2.5 rounded-full border-2 border-white bg-blue-500 dark:border-slate-900" />
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-mono text-[11px] font-bold text-slate-900 dark:text-slate-100">
                                          {m.subVersionId || m.id}
                                        </span>
                                        {m.variationType && (
                                          <span
                                            style={{
                                              backgroundColor: VARIATION_MARKER_COLORS[m.variationType].bg,
                                              borderColor: VARIATION_MARKER_COLORS[m.variationType].border,
                                              color: VARIATION_MARKER_COLORS[m.variationType].text,
                                            }}
                                            className="rounded border px-1 py-0.2 font-mono text-[9.5px] font-bold"
                                          >
                                            {formatVariationCode(m.variationType, lang)}
                                          </span>
                                        )}
                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                          {m.detailBox}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        {m.evaluation && (
                                          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                                            {m.evaluation}
                                          </span>
                                        )}
                                        {isEdit && !isEditingMicro && (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingMicroId(m.id);
                                                setMicroDraft({
                                                  change: m.change,
                                                  result: m.result,
                                                  evaluation: m.evaluation,
                                                });
                                              }}
                                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
                                            >
                                              <Edit3 className="h-3 w-3" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (
                                                  window.confirm(
                                                    tr(
                                                      lang,
                                                      `Mikro-Iteration "${m.subVersionId}" wirklich löschen?`,
                                                      `Delete micro-iteration "${m.subVersionId}"?`
                                                    )
                                                  )
                                                ) {
                                                  onDeleteMicroIteration(m.id);
                                                }
                                              }}
                                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                            >
                                              <Trash2 className="h-3 w-3" />
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    </div>

                                    {isEditingMicro && microDraft ? (
                                      <div className="mt-2 space-y-1.5">
                                        <textarea
                                          rows={2}
                                          value={microDraft.change}
                                          onChange={(e) =>
                                            setMicroDraft({ ...microDraft, change: e.target.value })
                                          }
                                          className="w-full rounded border border-slate-300 bg-white p-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                                        />
                                        <textarea
                                          rows={2}
                                          value={microDraft.result}
                                          onChange={(e) =>
                                            setMicroDraft({ ...microDraft, result: e.target.value })
                                          }
                                          className="w-full rounded border border-slate-300 bg-white p-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                                        />
                                        <div className="flex items-center justify-between gap-2">
                                          <input
                                            type="text"
                                            value={microDraft.evaluation}
                                            onChange={(e) =>
                                              setMicroDraft({
                                                ...microDraft,
                                                evaluation: e.target.value,
                                              })
                                            }
                                            className="flex-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                                          />
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingMicroId(null);
                                                setMicroDraft(null);
                                              }}
                                              className="rounded border border-slate-300 px-2 py-0.5 text-[10px]"
                                            >
                                              {tr(lang, 'Abbrechen', 'Cancel')}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                onEditMicroIteration(m.id, microDraft);
                                                setEditingMicroId(null);
                                                setMicroDraft(null);
                                              }}
                                              className="rounded bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                                            >
                                              {tr(lang, 'Speichern', 'Save')}
                                            </button>
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="mt-1 space-y-0.5 text-[11px]">
                                          <p className="text-slate-800 dark:text-slate-200">
                                            <strong className="text-slate-500">
                                              {tr(lang, 'Änderung:', 'Change:')}{' '}
                                            </strong>
                                            {m.change || '—'}
                                          </p>
                                          <p className="text-slate-700 dark:text-slate-300">
                                            <strong className="text-slate-500">
                                              {tr(lang, 'Ergebnis:', 'Result:')}{' '}
                                            </strong>
                                            {m.result || '—'}
                                          </p>
                                        </div>
                                      )}

                                      <div className="mt-2">
                                        <EventMediaCarousel
                                          eventId={m.id}
                                          baseRefKey={`micro:${m.id}`}
                                          mediaRef={m.mediaRef}
                                          title={`${m.subVersionId || m.id} (${m.detailBox})`}
                                          emptyLabel={tr(
                                            lang,
                                            'Foto(s) zu dieser Mikro-Iteration hinzufügen',
                                            'Add photo(s) to this micro-iteration'
                                          )}
                                        mediaMap={mediaMap}
                                        appMode={appMode}
                                        compact={!isPopup}
                                        galleryGrid={isPopup}
                                        onUploadFile={onUploadMedia}
                                        onUpdateCaption={onUpdateMediaCaption}
                                        onDelete={onDeleteMedia}
                                        onOpenLightbox={onOpenLightbox}
                                      />
                                    </div>
                                  </li>
                                );
                              })}
                            </ol>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      <ScrollToTopButton containerRef={drawerBodyRef} />
    </aside>
  );
};
