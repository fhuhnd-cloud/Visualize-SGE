import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Edit3,
  Link2,
  RefreshCw,
} from 'lucide-react';
import {
  AppMode,
  CustomPalette,
  MediaAttachment,
  MicroIterationEditPatch,
  NomenclatureLang,
  SgeDataset,
} from '../types/sge';
import { tr } from '../utils/i18n';
import { ModalState } from './EntityEditModals';
import { EventMediaCarousel } from './EventMediaCarousel';
import { LightboxPayload } from './LightboxModal';
import { MediaDropzone } from './MediaDropzone';
import { ScrollToTopButton } from './ScrollToTopButton';

interface IntegrationsAndMediaViewProps {
  dataset: SgeDataset;
  appMode: AppMode;
  lang?: NomenclatureLang;
  palette: CustomPalette;
  mediaMap: Record<string, MediaAttachment>;
  onSelectRse: (rseId: string) => void;
  onEditMicroIteration: (microId: string, patch: MicroIterationEditPatch) => void;
  onOpenModal: (modal: ModalState) => void;
  onUploadMedia: (refKey: string, file: File) => void;
  onUpdateMediaCaption: (refKey: string, caption: string) => void;
  onDeleteMedia: (refKey: string) => void;
  onOpenLightbox: (payload: LightboxPayload) => void;
}

type MediaSlotFilter = 'events' | 'all_micro' | 'uploaded';

export const IntegrationsAndMediaView: React.FC<IntegrationsAndMediaViewProps> = ({
  dataset,
  appMode,
  lang = 'de',
  palette,
  mediaMap,
  onSelectRse,
  onEditMicroIteration,
  onOpenModal,
  onUploadMedia,
  onUpdateMediaCaption,
  onDeleteMedia,
  onOpenLightbox,
}) => {
  const isEdit = appMode === 'edit';
  const [slotFilter, setSlotFilter] = useState<MediaSlotFilter>('uploaded');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [editingMicroId, setEditingMicroId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ change: string; result: string; evaluation: string } | null>(
    null
  );

  const rseById = useMemo(
    () => new Map(dataset.rseList.map((r) => [r.rseId, r])),
    [dataset.rseList]
  );

  const realMicroIterations = useMemo(
    () =>
      dataset.microIterations.filter(
        (m) =>
          !m.isPlaceholder &&
          !m.detailBox.toUpperCase().startsWith('BOX PH_') &&
          !/^(RH|MH|BV|BH)_\d+/i.test(m.subVersionId)
      ),
    [dataset.microIterations]
  );

  const eventsWithMediaRef = useMemo(
    () => dataset.events.filter((e) => Boolean(e.mediaRef)),
    [dataset.events]
  );

  const uploadedTotalCount = Object.keys(mediaMap).length;

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden">
    <div
      ref={scrollRef}
      data-main-scroll-container="true"
      className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6"
    >
      {/* Section 1: Bauteil_Integrationen (KOMBI-01 .. KOMBI-06) */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Link2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span>{tr(lang, 'Bauteil-Integrationen (KOMBI-01 bis KOMBI-06)', 'Component Integrations (KOMBI-01 to KOMBI-06)')}</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {tr(
                lang,
                'Teilsystemübergreifende Funktionsintegrationen – Klick auf ein TSE öffnet direkt dessen vollständigen Deep-Dive.',
                'Cross-subsystem function integrations – click an SSE to open its full deep dive directly.'
              )}
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {dataset.kombis.map((kombi) => {
            const refKey = kombi.mediaRef || `kombi:${kombi.kombiId}`;
            return (
              <div
                key={kombi.kombiId}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      style={{
                        backgroundColor: palette.KOMBI.bg,
                        borderColor: palette.KOMBI.border,
                        color: palette.KOMBI.text,
                      }}
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-bold"
                    >
                      <Link2 className="h-3 w-3" />
                      {kombi.kombiId}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      ab {kombi.integratedFromPhase}
                    </span>
                  </div>

                  <h3 className="mt-2 text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">
                    {kombi.partName}
                  </h3>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-medium text-teal-700 dark:text-teal-300">
                    <span>{kombi.variationType}</span>
                    <span>·</span>
                    <span>{kombi.involvedLanes}</span>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {kombi.rationale}
                  </p>

                  {/* Clickable Merged RSE Badges */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {kombi.involvedRseIds.map((rseId) => {
                      const r = rseById.get(rseId);
                      return (
                        <button
                          key={rseId}
                          type="button"
                          onClick={() => onSelectRse(rseId)}
                          className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50/80 px-2 py-0.5 text-[11px] font-medium text-teal-900 transition-colors hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200"
                        >
                          <span className="font-mono font-bold">{rseId}</span>
                          {r && <span className="max-w-[130px] truncate">{r.name}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4">
                  <MediaDropzone
                    refKey={refKey}
                    mediaRefLabel={kombi.mediaRef}
                    title={`${kombi.kombiId}: ${kombi.partName}`}
                    attachment={mediaMap[refKey] ?? mediaMap[`kombi:${kombi.kombiId}`]}
                    appMode={appMode}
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

      {/* Section 2: Foto-Verwaltung (IndexedDB) */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Camera className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>{tr(lang, 'Foto-Verwaltung (IndexedDB)', 'Photo Management (IndexedDB)')}</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {tr(lang, 'Lokale Fotos:', 'Local photos:')} <strong className="font-mono">{uploadedTotalCount}</strong> (
              {tr(lang, 'per Export als ZIP in', 'exportable as ZIP in')}{' '}
              <code className="font-mono text-[11px]">public/media/</code>
              {tr(lang, ' sicherbar)', ')')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'uploaded', label: `${tr(lang, 'Hochgeladen', 'Uploaded')} (${uploadedTotalCount})` },
                { id: 'events', label: `${tr(lang, 'Event-Medien', 'Event Media')} (${eventsWithMediaRef.length})` },
                { id: 'all_micro', label: `${tr(lang, 'Mikro-Iterationen', 'Micro-Iterations')} (${realMicroIterations.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSlotFilter(tab.id)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  slotFilter === tab.id
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-blue-500 dark:bg-blue-600'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Slot Grid */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {slotFilter === 'all_micro' &&
            realMicroIterations.map((m) => {
              const isEditing = editingMicroId === m.id;
              return (
                <div
                  key={m.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                          {m.subVersionId}
                        </span>
                        <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {m.detailBox}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectRse(m.rseId)}
                          className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                        >
                          {m.rseId}
                        </button>
                        {isEdit && !isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMicroId(m.id);
                              setDraft({
                                change: m.change,
                                result: m.result,
                                evaluation: m.evaluation,
                              });
                            }}
                            title="Mikro-Iteration bearbeiten"
                            className="rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-800 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing && draft ? (
                      <div className="mt-2 space-y-1.5 text-[11px]">
                        <textarea
                          rows={2}
                          value={draft.change}
                          onChange={(e) => setDraft({ ...draft, change: e.target.value })}
                          placeholder="Änderung / Beschreibung..."
                          className="w-full rounded border border-slate-300 bg-white p-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <textarea
                          rows={2}
                          value={draft.result}
                          onChange={(e) => setDraft({ ...draft, result: e.target.value })}
                          placeholder="Beobachtetes Ergebnis..."
                          className="w-full rounded border border-slate-300 bg-white p-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMicroId(null);
                              setDraft(null);
                            }}
                            className="rounded border border-slate-300 px-2 py-0.5 text-[10px]"
                          >
                            Abbrechen
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onEditMicroIteration(m.id, draft);
                              setEditingMicroId(null);
                              setDraft(null);
                            }}
                            className="inline-flex items-center gap-1 rounded bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                          >
                            <Check className="h-3 w-3" />
                            Speichern
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[11px] leading-snug text-slate-700 dark:text-slate-300 line-clamp-2">
                        {m.change}
                      </p>
                    )}
                  </div>

                  <div className="mt-2.5">
                    <EventMediaCarousel
                      eventId={m.id}
                      baseRefKey={`micro:${m.id}`}
                      mediaRef={m.mediaRef}
                      title={`${m.subVersionId} – ${m.rseId} (${m.detailBox})`}
                      emptyLabel="Foto(s) zu dieser Mikro-Iteration hinzufügen"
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

          {slotFilter === 'events' &&
            eventsWithMediaRef.map((ev) => {
              return (
                <div
                  key={ev.eventId}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                        {ev.eventId} · {ev.version.split(' ')[0]}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectRse(ev.rseId)}
                        className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                      >
                        {ev.rseId}
                      </button>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-snug text-slate-700 dark:text-slate-300 line-clamp-2">
                      {ev.stateDescription}
                    </p>
                  </div>
                  <div className="mt-2.5">
                    <EventMediaCarousel
                      eventId={ev.eventId}
                      mediaRef={ev.mediaRef}
                      title={`${ev.eventId} (${ev.rseId} · ${ev.version})`}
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

          {slotFilter === 'uploaded' &&
            (uploadedTotalCount === 0 ? (
              <div className="col-span-full flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 py-10 text-center text-xs text-slate-500 dark:border-slate-700">
                <RefreshCw className="h-6 w-6 opacity-40" />
                <p className="mt-2 font-medium">{tr(lang, 'Noch keine lokalen Fotos hochgeladen.', 'No local photos uploaded yet.')}</p>
                <p className="mt-0.5 text-[11px]">
                  {tr(
                    lang,
                    'Ziehen Sie PNG/JPG/WebP-Dateien auf beliebige Platzhalter-, Event- oder KOMBI-Dropzones.',
                    'Drag and drop PNG/JPG/WebP files onto any placeholder, event, or KOMBI dropzone.'
                  )}
                </p>
              </div>
            ) : (
              Object.values(mediaMap).map((att) => (
                <div
                  key={att.refKey}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                >
                  <div className="mb-2 truncate font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                    {att.refKey}
                  </div>
                  <MediaDropzone
                    refKey={att.refKey}
                    mediaRefLabel={att.refKey}
                    title={att.caption || att.fileName}
                    attachment={att}
                    appMode={appMode}
                    compact
                    onUploadFile={onUploadMedia}
                    onUpdateCaption={onUpdateMediaCaption}
                    onDelete={onDeleteMedia}
                    onOpenLightbox={onOpenLightbox}
                  />
                </div>
              ))
            ))}
        </div>
      </section>
    </div>
    <ScrollToTopButton containerRef={scrollRef} />
    </div>
  );
};
