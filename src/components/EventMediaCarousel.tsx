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
import { AppMode, MediaAttachment } from '../types/sge';
import { getEventMediaList, getNextEventMediaRefKey } from '../utils/storage';
import { ImageCropModal } from './ImageCropModal';
import { LightboxPayload } from './LightboxModal';

interface EventMediaCarouselProps {
  eventId: string;
  mediaRef?: string;
  title: string;
  mediaMap: Record<string, MediaAttachment>;
  appMode: AppMode;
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
  mediaRef,
  title,
  mediaMap,
  appMode,
  compact = false,
  galleryGrid = false,
  onUploadFile,
  onUpdateCaption,
  onDelete,
  onOpenLightbox,
}) => {
  const isEdit = appMode === 'edit';
  const items = getEventMediaList(eventId, mediaRef, mediaMap);
  const [activeIdx, setActiveIdx] = useState(0);
  const [pendingUpload, setPendingUpload] = useState<{ targetKey: string; file: File } | null>(
    null
  );
  const [uploadTargetKey, setUploadTargetKey] = useState<string>('');
  const inputRef = useRef<HTMLInputElement>(null);

  const safeIdx = items.length > 0 ? Math.min(activeIdx, items.length - 1) : 0;
  const current = items[safeIdx] ?? null;

  const [captionDraft, setCaptionDraft] = useState(current?.caption ?? '');
  useEffect(() => {
    setCaptionDraft(current?.caption ?? '');
  }, [current?.refKey, current?.caption]);

  if (items.length === 0 && !isEdit) return null;

  const triggerUploadForKey = (key: string) => {
    setUploadTargetKey(key);
    inputRef.current?.click();
  };

  const handleFileChange = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.type.match(/^image\/(png|jpeg|jpg|webp)$/i)) return;
    const targetKey = uploadTargetKey || getNextEventMediaRefKey(eventId, mediaMap);
    setPendingUpload({ targetKey, file });
  };

  return (
    <>
      <div
        onClick={(e) => e.stopPropagation()}
        className="rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-700/80 dark:bg-slate-900/80"
      >
        {isEdit && (
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              handleFileChange(e.target.files);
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
                          title="Vergrößern"
                          className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-900/75 text-white hover:bg-slate-900"
                        >
                          <ZoomIn className="h-3 w-3" />
                        </button>
                        {isEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => triggerUploadForKey(item.refKey)}
                              title="Foto ersetzen (zuschneiden/drehen)"
                              className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-900/75 text-white hover:bg-slate-900"
                            >
                              <Camera className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(item.refKey)}
                              title="Foto löschen"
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
                        placeholder="Bildunterschrift..."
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
                  onClick={() =>
                    triggerUploadForKey(getNextEventMediaRefKey(eventId, mediaMap))
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-dashed border-blue-300 bg-blue-50/60 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
                >
                  <Plus className="h-3 w-3" />
                  <span>Weiteres Foto hinzufügen</span>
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
                    aria-label="Vorheriges Foto"
                    className="absolute left-1 top-1/2 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIdx((safeIdx + 1) % items.length)}
                    aria-label="Nächstes Foto"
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
                  title="Vergrößern"
                  className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-900/75 text-white hover:bg-slate-900"
                >
                  <ZoomIn className="h-3 w-3" />
                </button>
                {isEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        triggerUploadForKey(getNextEventMediaRefKey(eventId, mediaMap))
                      }
                      title="Weiteres Foto hinzufügen"
                      className="inline-flex h-6 w-6 items-center justify-center rounded bg-blue-600/90 text-white hover:bg-blue-700"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerUploadForKey(current.refKey)}
                      title="Aktuelles Foto ersetzen (zuschneiden/drehen)"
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
                      title="Foto löschen"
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
                    placeholder="Bildunterschrift..."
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
          </div>
          )
        ) : (
          <button
            type="button"
            onClick={() => triggerUploadForKey(getNextEventMediaRefKey(eventId, mediaMap))}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-slate-300 bg-slate-50/70 px-2.5 py-2 text-[11px] font-semibold text-slate-600 transition-colors hover:border-blue-400 hover:bg-blue-50/60 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>Foto zu diesem Schritt hinzufügen</span>
          </button>
        )}
      </div>

      <ImageCropModal
        file={pendingUpload?.file ?? null}
        onCancel={() => setPendingUpload(null)}
        onConfirm={(croppedFile) => {
          if (pendingUpload) {
            onUploadFile(pendingUpload.targetKey, croppedFile);
            if (items.length > 0 && pendingUpload.targetKey !== current?.refKey) {
              setActiveIdx(items.length);
            }
          }
          setPendingUpload(null);
        }}
      />
    </>
  );
};
