import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  FlaskConical,
  Gauge,
  Lightbulb,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  AppMode,
  CauseFinding,
  DevelopmentStep,
  MediaAttachment,
  MethodikLearning,
  MicroIteration,
  NomenclatureLang,
  PhaseVersionConfig,
  RseMaster,
  RsePhaseEvent,
  SgeDataset,
  SgeVariationKind,
} from '../types/sge';
import { extractMetricTilesFromText } from '../utils/sgeAnalytics';
import {
  VARIATION_MARKER_COLORS,
  formatVariationCode,
  getLaneDisplayName,
  getOverallSystemName,
  splitSgeSubscript,
} from '../utils/sgeVisualConfig';
import { tr } from '../utils/i18n';
import { ModalState } from './EntityEditModals';
import { EventMediaCarousel } from './EventMediaCarousel';
import { LightboxPayload } from './LightboxModal';
import {
  MicroIterationAddForm,
  MicroIterationSubmitPayload,
} from './MicroIterationAddForm';
import { ScrollToTopButton } from './ScrollToTopButton';

/** Renders SGE codes like G_1, E_{2,1}^{R3.1}, ME G_1 with crisp, line-height-safe typographic indices */
export const SgeIndexSpan: React.FC<{
  code: string;
  sup?: string;
  subExtra?: string;
  className?: string;
}> = ({ code, sup, subExtra, className = '' }) => {
  const { prefix, sub, suffix } = splitSgeSubscript(code);
  const fullSub = sub && subExtra ? `${sub},${subExtra}` : sub || subExtra || '';
  return (
    <span className={`inline-flex items-center font-mono leading-none align-middle ${className}`}>
      <span className="leading-none">{prefix}</span>
      {sup && fullSub ? (
        <span className="ml-[1.5px] inline-flex flex-col justify-center gap-[1.5px] leading-none">
          <span className="text-[0.62em] font-bold leading-none tracking-tight opacity-90">
            {sup}
          </span>
          <span className="text-[0.64em] font-bold leading-none tracking-tight">
            {fullSub}
          </span>
        </span>
      ) : sup ? (
        <span className="ml-[1px] self-start -mt-[0.15em] text-[0.64em] font-bold leading-none opacity-90">
          {sup}
        </span>
      ) : fullSub ? (
        <span className="ml-[1px] self-end translate-y-[0.14em] text-[0.68em] font-bold leading-none">
          {fullSub}
        </span>
      ) : null}
      {suffix && <span className="leading-none">{suffix}</span>}
    </span>
  );
};

export interface Stage3FocusContext {
  nodeKey: string;
  rse: RseMaster;
  event: RsePhaseEvent;
  version: PhaseVersionConfig;
  primaryStep?: DevelopmentStep;
  causes: CauseFinding[];
  learnings: MethodikLearning[];
  micros: MicroIteration[];
  activeIndex: number;
}

interface SgeStage3DetailPanelProps {
  focus: Stage3FocusContext;
  dataset: SgeDataset;
  appMode: AppMode;
  lang: NomenclatureLang;
  mediaMap: Record<string, MediaAttachment>;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
  onOpenFullRseDrawer: (rseId: string) => void;
  onOpenModal: (modal: ModalState) => void;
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
  onUploadMedia: (refKey: string, file: File) => void;
  onUpdateMediaCaption: (refKey: string, caption: string) => void;
  onDeleteMedia: (refKey: string) => void;
  onOpenLightbox: (payload: LightboxPayload) => void;
}

export const SgeStage3DetailPanel: React.FC<SgeStage3DetailPanelProps> = ({
  focus,
  dataset,
  appMode,
  lang,
  mediaMap,
  onChangeIndex,
  onClose,
  onOpenFullRseDrawer,
  onOpenModal,
  onAddMicroIteration,
  onUploadMedia,
  onUpdateMediaCaption,
  onDeleteMedia,
  onOpenLightbox,
}) => {
  const isEdit = appMode === 'edit';
  const [expandedLearningId, setExpandedLearningId] = useState<string | null>(null);
  const [addingMicro, setAddingMicro] = useState(false);
  const panelScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAddingMicro(false);
  }, [focus.nodeKey]);

  const handleSubmitNewMicro = (
    payload: MicroIterationSubmitPayload,
    attachedPhotos: File[]
  ) => {
    if (!onAddMicroIteration) return;
    onAddMicroIteration(payload);
    attachedPhotos.forEach((file, idx) => {
      const refKey = idx === 0 ? `micro:${payload.id}` : `micro:${payload.id}::${idx + 1}`;
      onUploadMedia(refKey, file);
    });
    setAddingMicro(false);
  };

  const totalItems = Math.max(1, focus.causes.length);
  const safeIndex = Math.min(Math.max(0, focus.activeIndex), totalItems - 1);
  const currentCause: CauseFinding | null = focus.causes[safeIndex] ?? null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowLeft' && safeIndex > 0) {
        onChangeIndex(safeIndex - 1);
      } else if (e.key === 'ArrowRight' && safeIndex < totalItems - 1) {
        onChangeIndex(safeIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose, onChangeIndex, safeIndex, totalItems]);

  const laneName = getLaneDisplayName(focus.rse.spur, undefined, lang);
  const domainLabel =
    focus.rse.systemDomain === 'waschanlage'
      ? tr(lang, 'Waschanlage', 'Washing System')
      : tr(lang, 'Sortiermodul', 'Sorting Module');

  // Resolve Fact (Beobachtung) & Hypothesis (Hypothese / Grenze)
  const factText =
    currentCause?.observation ||
    focus.event.stateDescription ||
    focus.rse.functionSummary ||
    tr(lang, 'Keine dokumentierte Beobachtung hinterlegt.', 'No documented observation recorded.');
  const hypothesisText =
    currentCause?.hypothesis ||
    focus.event.rationale ||
    tr(lang, 'Keine offene Hypothese oder Grenze der Nachweiskraft dokumentiert.', 'No open hypothesis or limitation documented.');

  // Structured Plan (Soll) vs Actual (Ist) from Cause -> Event -> Step
  const metricLabel =
    currentCause?.metricLabel || focus.event.metricLabel || focus.primaryStep?.metricLabel || '';
  const plannedValue =
    currentCause?.plannedValue || focus.event.plannedValue || focus.primaryStep?.plannedValue || '';
  const actualValue =
    currentCause?.actualValue || focus.event.actualValue || focus.primaryStep?.actualValue || '';
  const metricUnit =
    currentCause?.metricUnit || focus.event.metricUnit || focus.primaryStep?.metricUnit || '';
  const hasPlanActual = Boolean(plannedValue || actualValue);

  const factTiles = extractMetricTilesFromText(factText);
  const hypothesisTiles = extractMetricTilesFromText(hypothesisText);

  // Learnings associated with the current cause (or fallback to all event learnings)
  const itemLearnings =
    currentCause && currentCause.learnings.length > 0
      ? focus.learnings.filter((l) => currentCause.learnings.includes(l.id))
      : focus.learnings;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr(lang, 'Detailansicht Befund & Nachweiskraft', 'Detail View: Finding & Evidence')}
      className="fixed inset-0 z-40 flex items-stretch justify-end bg-slate-950/40 backdrop-blur-[1.5px] transition-opacity"
      onClick={onClose}
    >
      {/* Focused Stage 3 Detail Panel */}
      <aside
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-full w-full max-w-[560px] flex-col border-l border-slate-300 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        {/* Top Bar: DETAILANSICHT + Pagination (< 1 von 3 >) + Close */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center gap-2">
            <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white dark:bg-blue-600">
              {tr(lang, 'DETAILANSICHT', 'DETAIL VIEW')}
            </span>
            <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {tr(lang, 'Stufe 3 · Fokus', 'Level 3 · Focus')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                disabled={safeIndex <= 0}
                onClick={() => onChangeIndex(safeIndex - 1)}
                aria-label={tr(lang, 'Vorheriger Eintrag', 'Previous entry')}
                className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-2 font-mono text-[11px] font-bold tabular-nums text-slate-700 dark:text-slate-200">
                {safeIndex + 1} {tr(lang, 'von', 'of')} {totalItems}
              </span>
              <button
                type="button"
                disabled={safeIndex >= totalItems - 1}
                onClick={() => onChangeIndex(safeIndex + 1)}
                aria-label={tr(lang, 'Nächster Eintrag', 'Next entry')}
                className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={tr(lang, 'Detailansicht schließen', 'Close detail view')}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div ref={panelScrollRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Header: Breadcrumb + Fine-Granular Index + Category Badges + Title */}
          <header className="space-y-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span>{getOverallSystemName(lang)}</span>
              <span>›</span>
              <span>{domainLabel}</span>
              <span>›</span>
              <span className="inline-flex items-baseline gap-1 font-semibold text-slate-700 dark:text-slate-300">
                <SgeIndexSpan code={focus.version.engineeringGenId || focus.version.generationId} />
                <span>{laneName}</span>
              </span>
              <span>·</span>
              <span className="font-mono">{focus.rse.rseId}</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-100 px-2 py-1 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                  <SgeIndexSpan
                    code={focus.version.engineeringGenId || focus.version.generationId}
                    sup={focus.rse.rseId}
                    subExtra={String(safeIndex + 1)}
                  />
                  <span className="font-sans text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {laneName}
                  </span>
                </span>

                {currentCause ? (
                  <>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {currentCause.id} · {currentCause.category || tr(lang, 'Befund / Fehlerbild', 'Finding / Failure Mode')}
                    </span>
                    {currentCause.triggeredStepId && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-800 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300">
                        <ArrowRight className="h-2.5 w-2.5" />
                        {tr(lang, 'Ausgelöster Schritt:', 'Triggered Step:')} {currentCause.triggeredStepId}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {focus.event.eventId} · {focus.event.statusCode}
                  </span>
                )}
              </div>

              {isEdit && (
                <button
                  type="button"
                  onClick={() =>
                    currentCause
                      ? onOpenModal({ kind: 'upsert-cause', existing: currentCause })
                      : onOpenModal({
                          kind: 'upsert-event',
                          rseId: focus.rse.rseId,
                          versionKey: focus.version.versionKey,
                          existing: focus.event,
                        })
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Edit3 className="h-3 w-3" />
                  <span>{tr(lang, 'Bearbeiten', 'Edit')}</span>
                </button>
              )}
            </div>

            <h2 className="text-base font-bold leading-snug text-slate-950 dark:text-white">
              {currentCause?.title || focus.primaryStep?.title || focus.rse.name}
            </h2>
          </header>

          {/* Optional Soll- / Ist-Vergleichsblock */}
          {hasPlanActual && (
            <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-950/50">
              <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Gauge className="h-3.5 w-3.5 text-blue-600" />
                  <span>{tr(lang, 'Soll- / Planungsdaten vs. Ist-Messwert', 'Target / Planned vs. Actual Measurement')}</span>
                </span>
                {metricLabel && (
                  <span className="rounded bg-white px-2 py-0.5 font-sans text-[10.5px] font-semibold normal-case text-slate-700 shadow-2xs dark:bg-slate-800 dark:text-slate-200">
                    {metricLabel}
                  </span>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-blue-200 bg-white p-2.5 dark:border-blue-900/60 dark:bg-slate-900">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                    {tr(lang, 'Soll (Planungswert)', 'Target (Planned)')}
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 dark:text-white">
                    {plannedValue || '—'}{' '}
                    {plannedValue && metricUnit && (
                      <span className="text-xs font-semibold text-slate-500">{metricUnit}</span>
                    )}
                  </div>
                </div>
                <div
                  className={`rounded-lg border p-2.5 ${
                    focus.event.isPlanned
                      ? 'border-emerald-200 bg-white dark:border-emerald-900/60 dark:bg-slate-900'
                      : 'border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/30'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    {tr(lang, 'Ist (Messwert', 'Actual (Measured')} · {focus.event.isPlanned ? 'EC' : 'UD'})
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 dark:text-white">
                    {actualValue || '—'}{' '}
                    {actualValue && metricUnit && (
                      <span className="text-xs font-semibold text-slate-500">{metricUnit}</span>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* BLOCK 1: Dokumentierte Beobachtung (Fakt) — Solid Green Border */}
          <section className="rounded-xl border-2 border-emerald-500 bg-emerald-50/45 p-4 dark:border-emerald-600 dark:bg-emerald-950/20">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{tr(lang, 'Dokumentierte Beobachtung (Fakt)', 'Documented Observation (Fact)')}</span>
            </div>

            {factTiles.length > 0 && (
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {factTiles.map((tile, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-emerald-200 bg-white px-3 py-2 shadow-2xs dark:border-emerald-800/80 dark:bg-slate-900"
                  >
                    <div className="font-mono text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                      {tile.value}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300 line-clamp-2">
                      {tile.caption}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="mt-3 text-[13px] leading-relaxed text-slate-800 dark:text-slate-100">
              {factText}
            </p>
          </section>

          {/* BLOCK 2: Hypothese / Grenze der Nachweiskraft — Dashed Amber Border */}
          <section className="rounded-xl border-2 border-dashed border-amber-500 bg-amber-50/45 p-4 dark:border-amber-500/80 dark:bg-amber-950/20">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{tr(lang, 'Hypothese / Grenze der Nachweiskraft', 'Hypothesis / Limit of Evidence')}</span>
            </div>

            {hypothesisTiles.length > 0 && (
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {hypothesisTiles.map((tile, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-dashed border-amber-300 bg-white/90 px-3 py-2 dark:border-amber-700/80 dark:bg-slate-900/90"
                  >
                    <div className="font-mono text-base font-extrabold text-amber-800 dark:text-amber-300">
                      {tile.value}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300 line-clamp-2">
                      {tile.caption}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="mt-3 text-[13px] leading-relaxed text-slate-800 dark:text-slate-200">
              {hypothesisText}
            </p>
          </section>

          {/* BLOCK 3: Begründet durch Muster (Methodik-Learnings) */}
          {itemLearnings.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
                <Lightbulb className="h-3.5 w-3.5" />
                <span>{tr(lang, 'Begründet durch Muster', 'Supported by Pattern')} ({itemLearnings.length})</span>
              </div>
              <div className="space-y-2">
                {itemLearnings.map((l) => {
                  const isOpen = expandedLearningId === l.id;
                  return (
                    <div
                      key={l.id}
                      className="overflow-hidden rounded-xl border border-indigo-200 bg-indigo-50/50 transition-colors dark:border-indigo-900/70 dark:bg-indigo-950/30"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedLearningId(isOpen ? null : l.id)}
                        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-indigo-100/50 dark:hover:bg-indigo-950/60"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="rounded bg-indigo-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shrink-0">
                            {l.id}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-indigo-950 dark:text-indigo-100">
                              {l.title}
                            </div>
                            <div className="truncate text-[10.5px] text-indigo-700/80 dark:text-indigo-300/80">
                              {l.topic}
                            </div>
                          </div>
                        </div>
                        <ChevronRight
                          className={`h-4 w-4 text-indigo-500 transition-transform shrink-0 ${
                            isOpen ? 'rotate-90' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="space-y-1.5 border-t border-indigo-200/70 bg-white/85 px-3.5 py-2.5 text-xs dark:border-indigo-900/60 dark:bg-slate-900/80">
                          <p className="leading-relaxed text-slate-800 dark:text-slate-200">
                            <strong className="text-indigo-900 dark:text-indigo-300">{tr(lang, 'Prinzip:', 'Principle:')}</strong>{' '}
                            {l.principle}
                          </p>
                          {l.scientificContext && (
                            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                              <strong>{tr(lang, 'DRM / ICED-Einordnung:', 'DRM / ICED Context:')}</strong> {l.scientificContext}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* BLOCK 4: Medien (Multi-Foto-Karussell, object-contain) & Mikro-Iterationen */}
          <section className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <EventMediaCarousel
              eventId={focus.event.eventId}
              mediaRef={focus.event.mediaRef}
              title={`${focus.rse.rseId} (${focus.version.engineeringGenId}) – ${focus.rse.name}`}
              mediaMap={mediaMap}
              appMode={appMode}
              onUploadFile={onUploadMedia}
              onUpdateCaption={onUpdateMediaCaption}
              onDelete={onDeleteMedia}
              onOpenLightbox={onOpenLightbox}
            />

            {(focus.micros.length > 0 || (isEdit && Boolean(onAddMicroIteration))) && (
              <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3 dark:border-blue-900/60 dark:bg-blue-950/20">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
                    <FlaskConical className="h-3.5 w-3.5" />
                    <span>{tr(lang, 'Mikro-Iterationen & Versuche', 'Micro-Iterations & Trials')} ({focus.micros.length})</span>
                  </div>
                  {isEdit && onAddMicroIteration && (
                    <button
                      type="button"
                      onClick={() => setAddingMicro((p) => !p)}
                      className="inline-flex items-center gap-0.5 rounded bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-900 hover:bg-blue-200 dark:bg-blue-900/60 dark:text-blue-200"
                    >
                      <Plus className="h-2.5 w-2.5" /> {tr(lang, 'Hinzufügen', 'Add')}
                    </button>
                  )}
                </div>

                {isEdit && addingMicro && onAddMicroIteration && (
                  <MicroIterationAddForm
                    rseId={focus.rse.rseId}
                    dataset={dataset}
                    initialVersionKey={focus.version.versionKey}
                    defaultDetailBox={
                      focus.micros[focus.micros.length - 1]?.detailBox || 'Box Manuell'
                    }
                    lang={lang}
                    onSubmit={handleSubmitNewMicro}
                    onCancel={() => setAddingMicro(false)}
                  />
                )}

                {focus.micros.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {focus.micros.map((m) => {
                      const vCol = VARIATION_MARKER_COLORS[m.variationType ?? 'AV'];
                      return (
                        <div
                          key={m.id}
                          className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <RefreshCw className="h-3 w-3 text-blue-600" />
                              <span className="font-mono font-bold text-slate-900 dark:text-white">
                                {m.subVersionId || m.id}
                              </span>
                              <span
                                style={{
                                  backgroundColor: vCol.bg,
                                  borderColor: vCol.border,
                                  color: vCol.text,
                                }}
                                className="rounded border px-1 py-0.2 font-mono text-[9.5px] font-bold"
                              >
                                {formatVariationCode(m.variationType ?? 'AV', lang)}
                              </span>
                            </div>
                            {m.evaluation && (
                              <span className="text-[10.5px] font-semibold text-slate-500">
                                {m.evaluation}
                              </span>
                            )}
                          </div>
                          {m.change && (
                            <p className="mt-1 text-[11.5px] text-slate-700 dark:text-slate-300">
                              <strong className="text-slate-500">{tr(lang, 'Änderung:', 'Change:')}</strong> {m.change}
                            </p>
                          )}
                          {m.result && (
                            <p className="mt-0.5 text-[11.5px] text-slate-600 dark:text-slate-400">
                              <strong className="text-slate-500">{tr(lang, 'Ergebnis:', 'Result:')}</strong> {m.result}
                            </p>
                          )}
                          <div className="mt-2">
                            <EventMediaCarousel
                              eventId={m.id}
                              baseRefKey={`micro:${m.id}`}
                              mediaRef={m.mediaRef}
                              title={`${m.subVersionId || m.id} (${m.detailBox})`}
                              emptyLabel={tr(lang, 'Foto(s) zu dieser Mikro-Iteration hinzufügen', 'Add photo(s) to this micro-iteration')}
                              mediaMap={mediaMap}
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
                )}
              </div>
            )}
          </section>
        </div>

        {/* Footer: Jump to Full RSE Deep-Dive Drawer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs dark:border-slate-800 dark:bg-slate-950/70">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {tr(lang, 'Tastatur:', 'Keys:')} <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-800">←</kbd>{' '}
            <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-800">→</kbd> {tr(lang, 'blättern', 'navigate')} ·{' '}
            <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-800">Esc</kbd> {tr(lang, 'schließen', 'close')}
          </span>
          <button
            type="button"
            onClick={() => {
              const targetRse = focus.rse.rseId;
              onClose();
              onOpenFullRseDrawer(targetRse);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <span>{tr(lang, 'TSE-Gesamthistorie', 'SSE Full History')} ({focus.rse.rseId})</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>
        <ScrollToTopButton containerRef={panelScrollRef} className="bottom-16 right-4" />
      </aside>
    </div>
  );
};
