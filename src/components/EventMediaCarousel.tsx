import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Plus,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import { AppMode, MediaAttachment, NomenclatureLang } from '../types/sge';
import { tr } from '../utils/i18n';
import { getEntityMediaList, getNextEntityMediaRefKey } from '../utils/storage';
import { ImageCropModal } from './ImageCropModal';
import { LightboxPayload } from './LightboxModal';

interface EventMediaCarouselProps {
  eventId: string;
  /** Optional custom storage namespace (defaults to `event:${eventId}`, e.g. `micro:${m.id}` for micro-iterations) */
  baseRefKey?: string;
  mediaRef?: string;
  title: string;
  emptyLabel?: string;
  mediaMap: Record<string, MediaAttachment>;
  appMode: AppMode;
  lang?: NomenclatureLang;
  compact?: boolean;
  /** When true (e.g. near-fullscreen detail pop-up), multiple photos render side-by-side in a responsive grid */
  galleryGrid?: boolean;
  onUploadFile: (refKey: string, file: File) => void;
  onUpdateCaption: (refKey: string, caption: string) => void;
  onDelete: (refKey: string) => void;
  onOpenLightbox: (payload: LightboxPayload) => void;
}

export const EventMediaCarousel: React.FC<EventMediaCarouselProps> = ({
  eventId,
  baseRefKey,
  mediaRef,
  title,
  emptyLabel,
  mediaMap,
  appMode,
  lang = 'de',
  compact = false,
  galleryGrid = false,
  onUploadFile,
  onUpdateCaption,
  onDelete,
  onOpenLightbox,
}) => {
  const isEdit = appMode === 'edit';
  const resolvedBaseKey = baseRefKey || `event:${eventId}`;
  const items = getEntityMediaList(resolvedBaseKey, mediaRef, mediaMap);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [pendingQueue, setPendingQueue] = useState<{ targetKey?: string; file: File }[]>([]);
  const uploadTargetKeyRef = useRef<string | undefined>(undefined);
  const reservedKeysRef = useRef<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  const safeIdx = items.length > 0 ? Math.min(activeIdx, items.length - 1) : 0;
  const current = items[safeIdx] ?? null;

  const [captionDraft, setCaptionDraft] = useState(current?.caption ?? '');
  useEffect(() => {
    setCaptionDraft(current?.caption ?? '');
  }, [current?.refKey, current?.caption]);

  // Clear local reservation once persisted into mediaMap
  useEffect(() => {
    for (const key of Array.from(reservedKeysRef.current)) {
      if (mediaMap[key]) reservedKeysRef.current.delete(key);
    }
  }, [mediaMap]);

  if (items.length === 0 && !isEdit) return null;

  const nextFreeKey = () => {
    const preferredFirst =
      mediaRef && !/[,;\n]/.test(mediaRef) ? mediaRef.trim() : undefined;
    const mergedMap: Record<string, MediaAttachment> = { ...mediaMap };
    for (const k of reservedKeysRef.current) {
      if (!mergedMap[k]) {
        mergedMap[k] = {
          refKey: k,
          fileName: '',
          mimeType: '',
          dataUrl: '',
          caption: '',
          sizeBytes: 0,
          updatedAt: '',
        };
      }
    }
    const key = getNextEntityMediaRefKey(resolvedBaseKey, mergedMap, preferredFirst);
    reservedKeysRef.current.add(key);
    return key;
  };

  const triggerUploadForKey = (explicitReplaceKey?: string) => {
    uploadTargetKeyRef.current = explicitReplaceKey;
    inputRef.current?.click();
  };

  const enqueueFiles = (files: FileList | null, explicitReplaceKey?: string) => {
    if (!files || files.length === 0) return;
    const imageFiles = Array.from(files).filter((f) =>
      /^image\/(png|jpeg|jpg|webp)$/i.test(f.type)
    );
    if (imageFiles.length === 0) return;
    const entries = imageFiles.map((file, idx) => ({
      targetKey: idx === 0 ? explicitReplaceKey : undefined,
      file,
    }));
    setPendingQueue((prev) => [...prev, ...entries]);
  };

  const activePending = pendingQueue[0] ?? null;

  return (
    <>
      <div
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          if (!isEdit) return;
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }
        }}
        onDragLeave={(e) => {
          if (!isEdit) return;
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDrop={(e) => {
          if (!isEdit) return;
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
          enqueueFiles(e.dataTransfer.files);
        }}
        className={`rounded-lg border p-1.5 transition-colors ${
          isDragging
            ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-950/40'
            : 'border-slate-200 bg-white dark:border-slate-700/80 dark:bg-slate-900/80'
        }`}
      >
        {isEdit && (
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              enqueueFiles(e.target.files, uploadTargetKeyRef.current);
              uploadTargetKeyRef.current = undefined;
              e.target.value = '';
            }}
          />
        )}

        {current ? (
          galleryGrid && items.length > 1 ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
                {items.map((item, idx) => (
                  <div
                    key={item.refKey}
                    className="flex flex-col rounded-md border border-slate-200 bg-slate-50/70 p-1.5 dark:border-slate-700 dark:bg-slate-950/60"
                  >
                    <div className="group relative flex items-center justify-center overflow-hidden rounded bg-slate-100/80 dark:bg-slate-900">
                      <img
                        src={item.dataUrl}
                        alt={item.caption || `${title} (${idx + 1}/${items.length})`}
                        onClick={() =>
                          onOpenLightbox({
                            src: item.dataUrl,
                            title: `${title} (${idx + 1}/${items.length})`,
                            caption: item.caption || undefined,
                            refPath: item.fileName,
                          })
                        }
                        className="max-h-52 w-full cursor-zoom-in object-contain"
                      />
                      <span className="absolute bottom-1 left-1 rounded-full bg-slate-900/75 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white tabular-nums">
                        {idx + 1}/{items.length}
                      </span>
                      <div className="absolute right-1 top-1 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenLightbox({
                              src: item.dataUrl,
                              title: `${title} (${idx + 1}/${items.length})`,
                              caption: item.caption || undefined,
                              refPath: item.fileName,
                            })
                          }
                          title={tr(lang, 'Vergrößern', 'Zoom in')}
                          className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-900/75 text-white hover:bg-slate-900"
                        >
                          <ZoomIn className="h-3 w-3" />
                        </button>
                        {isEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => triggerUploadForKey(item.refKey)}
                              title={tr(lang, 'Foto ersetzen (zuschneiden/drehen)', 'Replace photo (crop/rotate)')}
                              className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-900/75 text-white hover:bg-slate-900"
                            >
                              <Camera className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(item.refKey)}
                              title={tr(lang, 'Foto löschen', 'Delete photo')}
                              className="inline-flex h-6 w-6 items-center justify-center rounded bg-red-600/90 text-white hover:bg-red-700"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {isEdit ? (
                      <input
                        type="text"
                        defaultValue={item.caption ?? ''}
                        onBlur={(e) => {
                          if (e.target.value !== (item.caption ?? '')) {
                            onUpdateCaption(item.refKey, e.target.value);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                        }}
                        placeholder={tr(lang, 'Bildunterschrift...', 'Caption...')}
                        className="mt-1.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    ) : (
                      item.caption && (
                        <div className="mt-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                          {item.caption}
                        </div>
                      )
                    )}
                  </div>
                ))}
              </div>
              {isEdit && (
                <button
                  type="button"
                  onClick={() => triggerUploadForKey(undefined)}
                  className="inline-flex items-center gap-1 rounded-md border border-dashed border-blue-300 bg-blue-50/60 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
                >
                  <Plus className="h-3 w-3" />
                  <span>{tr(lang, 'Weiteres Foto hinzufügen', 'Add another photo')} ({items.length})</span>
                </button>
              )}
            </div>
          ) : (
          <div>
            {/* Single photo frame with < > arrows */}
            <div className="group relative flex items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-100/80 dark:border-slate-700 dark:bg-slate-950/70">
              <img
                src={current.dataUrl}
                alt={current.caption || title}
                onClick={() =>
                  onOpenLightbox({
                    src: current.dataUrl,
                    title: items.length > 1 ? `${title} (${safeIdx + 1}/${items.length})` : title,
                    caption: current.caption || undefined,
                    refPath: current.fileName,
                  })
                }
                className={`w-full cursor-zoom-in object-contain ${
                  compact ? 'max-h-28' : 'max-h-48'
                }`}
              />

              {/* Prev / Next Arrows for Multiple Photos */}
              {items.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveIdx((safeIdx - 1 + items.length) % items.length)}
                    aria-label={tr(lang, 'Vorheriges Foto', 'Previous photo')}
                    className="absolute left-1 top-1/2 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIdx((safeIdx + 1) % items.length)}
                    aria-label={tr(lang, 'Nächstes Foto', 'Next photo')}
                    className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/75 px-2 py-0.5 font-mono text-[9.5px] font-bold text-white tabular-nums">
                    {safeIdx + 1} / {items.length}
                  </span>
                </>
              )}

              {/* Top-Right Action Controls (Zoom, Add, Replace, Delete) */}
              <div className="absolute right-1 top-1 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onOpenLightbox({
                      src: current.dataUrl,
                      title: items.length > 1 ? `${title} (${safeIdx + 1}/${items.length})` : title,
                      caption: current.caption || undefined,
                      refPath: current.fileName,
                    })
                  }
                  title={tr(lang, 'Vergrößern', 'Zoom in')}
                  className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-900/75 text-white hover:bg-slate-900"
                >
                  <ZoomIn className="h-3 w-3" />
                </button>
                {isEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => triggerUploadForKey(undefined)}
                      title={tr(lang, 'Weiteres Foto hinzufügen', 'Add another photo')}
                      className="inline-flex h-6 w-6 items-center justify-center rounded bg-blue-600/90 text-white hover:bg-blue-700"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerUploadForKey(current.refKey)}
                      title={tr(lang, 'Aktuelles Foto ersetzen (zuschneiden/drehen)', 'Replace current photo (crop/rotate)')}
                      className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-900/75 text-white hover:bg-slate-900"
                    >
                      <Camera className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(current.refKey);
                        setActiveIdx((prev) => Math.max(0, prev - 1));
                      }}
                      title={tr(lang, 'Foto löschen', 'Delete photo')}
                      className="inline-flex h-6 w-6 items-center justify-center rounded bg-red-600/90 text-white hover:bg-red-700"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Caption */}
            {!compact && (
              <div className="mt-1.5">
                {isEdit ? (
                  <input
                    type="text"
                    value={captionDraft}
                    onChange={(e) => setCaptionDraft(e.target.value)}
                    onBlur={() => {
                      if (captionDraft !== current.caption) {
                        onUpdateCaption(current.refKey, captionDraft);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    }}
                    placeholder={tr(lang, 'Bildunterschrift...', 'Caption...')}
                    className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                ) : (
                  current.caption && (
                    <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                      {current.caption}
                    </div>
                  )
                )}
              </div>
            )}

            {/* Explicit Multi-Photo Add Button in Edit Mode */}
            {isEdit && (
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => triggerUploadForKey(undefined)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-dashed border-blue-300 bg-blue-50/50 px-2 py-1 text-[10.5px] font-semibold text-blue-700 transition-colors hover:border-blue-400 hover:bg-blue-100/70 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-300"
                >
                  <Plus className="h-3 w-3" />
                  <span>{tr(lang, 'Weiteres Foto hinzufügen', 'Add another photo')} ({items.length})</span>
                </button>
              </div>
            )}
          </div>
          )
        ) : (
          <button
            type="button"
            onClick={() => triggerUploadForKey(undefined)}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-slate-300 bg-slate-50/70 px-2.5 py-2 text-[11px] font-semibold text-slate-600 transition-colors hover:border-blue-400 hover:bg-blue-50/60 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>{emptyLabel ?? tr(lang, 'Foto(s) zu diesem Schritt hinzufügen', 'Add photo(s) to this step')}</span>
          </button>
        )}
      </div>

      <ImageCropModal
        file={activePending?.file ?? null}
        onCancel={() => setPendingQueue((prev) => prev.slice(1))}
        onConfirm={(croppedFile) => {
          if (activePending) {
            const targetKey = activePending.targetKey || nextFreeKey();
            onUploadFile(targetKey, croppedFile);
            if (!activePending.targetKey) {
              setActiveIdx(items.length);
            }
          }
          setPendingQueue((prev) => prev.slice(1));
        }}
      />
    </>
  );
};
