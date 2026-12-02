import React, { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Trash2, X } from 'lucide-react';
import {
  NomenclatureLang,
  PhaseVersionConfig,
  SgeDataset,
  SgeVariationKind,
} from '../types/sge';
import { generateNextMicroId } from '../utils/sgeMutations';
import {
  VARIATION_MARKER_COLORS,
  formatSgeCodeUnicode,
  formatVariationCode,
} from '../utils/sgeVisualConfig';
import { ImageCropModal } from './ImageCropModal';

export interface MicroIterationSubmitPayload {
  id: string;
  rseId: string;
  versionKey: string;
  detailBox: string;
  subVersionId: string;
  variationType: SgeVariationKind;
  change: string;
  result: string;
  evaluation: string;
}

interface DraftPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

interface MicroIterationAddFormProps {
  rseId: string;
  dataset: SgeDataset;
  initialVersionKey: string;
  allowVersionSelect?: boolean;
  defaultDetailBox?: string;
  lang: NomenclatureLang;
  onSubmit: (payload: MicroIterationSubmitPayload, attachedPhotos: File[]) => void;
  onCancel: () => void;
}

const VARIATION_OPTIONS: SgeVariationKind[] = ['AV', 'PV', 'CV', 'REM'];

export const MicroIterationAddForm: React.FC<MicroIterationAddFormProps> = ({
  rseId,
  dataset,
  initialVersionKey,
  allowVersionSelect = false,
  defaultDetailBox = 'Box Manuell',
  lang,
  onSubmit,
  onCancel,
}) => {
  const [versionKey, setVersionKey] = useState(initialVersionKey);
  const [detailBox, setDetailBox] = useState(defaultDetailBox);
  const [subVersionId, setSubVersionId] = useState('');
  const [variationType, setVariationType] = useState<SgeVariationKind>('AV');
  const [change, setChange] = useState('');
  const [result, setResult] = useState('');
  const [evaluation, setEvaluation] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [draftPhotos, setDraftPhotos] = useState<DraftPhoto[]>([]);
  const [cropQueue, setCropQueue] = useState<File[]>([]);

  const formRef = useRef<HTMLDivElement>(null);
  const changeInputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVersionKey(initialVersionKey);
  }, [initialVersionKey]);

  // Smoothly scroll into view and focus the main text area when opened
  useEffect(() => {
    const t = window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      changeInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(t);
  }, []);

  // Revoke object URLs on unmount
  const draftPhotosRef = useRef(draftPhotos);
  draftPhotosRef.current = draftPhotos;
  useEffect(() => {
    return () => {
      for (const p of draftPhotosRef.current) {
        URL.revokeObjectURL(p.previewUrl);
      }
    };
  }, []);

  const selectedVer: PhaseVersionConfig | undefined = dataset.versions.find(
    (v) => v.versionKey === versionKey
  );
  const suggestedId = generateNextMicroId(dataset, versionKey, subVersionId || undefined);

  const enqueueFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const valid = Array.from(files).filter((f) => /^image\/(png|jpeg|jpg|webp)$/i.test(f.type));
    if (valid.length > 0) {
      setCropQueue((prev) => [...prev, ...valid]);
    }
  };

  const removeDraftPhoto = (photoId: string) => {
    setDraftPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== photoId);
    });
  };

  const handleSave = () => {
    if (!change.trim()) {
      setValidationError('Bitte beschreiben Sie die konstruktive / fertigungstechnische Änderung.');
      changeInputRef.current?.focus();
      return;
    }
    setValidationError(null);
    const createdId = generateNextMicroId(dataset, versionKey, subVersionId || undefined);
    onSubmit(
      {
        id: createdId,
        rseId,
        versionKey,
        detailBox: detailBox.trim() || 'Box Manuell',
        subVersionId: subVersionId.trim() || createdId,
        variationType,
        change: change.trim(),
        result: result.trim(),
        evaluation: evaluation.trim(),
      },
      draftPhotos.map((p) => p.file)
    );
  };

  const activeCropFile = cropQueue[0] ?? null;

  return (
    <>
      <div
        ref={formRef}
        onClick={(e) => e.stopPropagation()}
        className="mt-2 space-y-2 rounded-xl border-2 border-blue-400 bg-blue-50/75 p-3 text-xs shadow-sm dark:border-blue-700 dark:bg-blue-950/40"
      >
        <div className="flex items-center justify-between gap-2 font-bold text-blue-950 dark:text-blue-100">
          <span className="truncate">
            Neue Mikro-Iteration · {rseId} (
            {selectedVer ? formatSgeCodeUnicode(selectedVer.engineeringGenId) : versionKey})
          </span>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Formular schließen"
            className="rounded p-0.5 text-blue-800 hover:bg-blue-200/70 dark:text-blue-200 dark:hover:bg-blue-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {allowVersionSelect && (
          <div>
            <label className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              System-Version
            </label>
            <select
              value={versionKey}
              onChange={(e) => setVersionKey(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {dataset.versions.map((v) => (
                <option key={v.versionKey} value={v.versionKey}>
                  {formatSgeCodeUnicode(v.engineeringGenId)} · {v.phaseName}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-0.5 block text-[10px] font-semibold text-slate-600 dark:text-slate-300">
              Detail_Box
            </label>
            <input
              type="text"
              placeholder="z. B. Box A1"
              value={detailBox}
              onChange={(e) => setDetailBox(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-0.5 block text-[10px] font-semibold text-slate-600 dark:text-slate-300">
              Sub_Version_ID
            </label>
            <input
              type="text"
              placeholder={`Auto: ${suggestedId}`}
              value={subVersionId}
              onChange={(e) => setSubVersionId(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Variationsart */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
            Variationsart:
          </span>
          {VARIATION_OPTIONS.map((vKind) => {
            const col = VARIATION_MARKER_COLORS[vKind];
            const active = variationType === vKind;
            return (
              <button
                key={vKind}
                type="button"
                onClick={() => setVariationType(vKind)}
                style={{
                  backgroundColor: col.bg,
                  borderColor: col.border,
                  color: col.text,
                }}
                className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold transition-all ${
                  active
                    ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white'
                    : 'opacity-65 hover:opacity-100'
                }`}
              >
                {formatVariationCode(vKind, lang)}
              </button>
            );
          })}
        </div>

        <div>
          <textarea
            ref={changeInputRef}
            rows={2}
            placeholder="Konstruktive / Fertigungstechnische Änderung *"
            value={change}
            onChange={(e) => {
              setChange(e.target.value);
              if (validationError) setValidationError(null);
            }}
            className={`w-full rounded border bg-white p-1.5 text-xs text-slate-900 dark:bg-slate-900 dark:text-slate-100 ${
              validationError
                ? 'border-red-500 ring-1 ring-red-400'
                : 'border-slate-300 dark:border-slate-700'
            }`}
          />
          {validationError && (
            <div className="mt-0.5 text-[10.5px] font-semibold text-red-600 dark:text-red-400">
              {validationError}
            </div>
          )}
        </div>

        <textarea
          rows={2}
          placeholder="Beobachtetes Ergebnis (optional)"
          value={result}
          onChange={(e) => setResult(e.target.value)}
          className="w-full rounded border border-slate-300 bg-white p-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />

        {/* Draft Multi-Photo Attachment */}
        <div
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            enqueueFiles(e.dataTransfer.files);
          }}
          className="rounded-lg border border-dashed border-blue-300 bg-white/80 p-2 dark:border-blue-800 dark:bg-slate-900/70"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              enqueueFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
              Fotos für diese Mikro-Iteration ({draftPhotos.length})
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded bg-blue-100 px-2 py-0.5 text-[10.5px] font-semibold text-blue-900 hover:bg-blue-200 dark:bg-blue-900/60 dark:text-blue-200"
            >
              <ImagePlus className="h-3 w-3" />
              <span>{draftPhotos.length > 0 ? 'Weiteres Foto' : 'Foto(s) anhängen'}</span>
            </button>
          </div>

          {draftPhotos.length > 0 && (
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {draftPhotos.map((p, idx) => (
                <div
                  key={p.id}
                  className="group relative flex items-center justify-center overflow-hidden rounded border border-slate-200 bg-slate-100/80 p-0.5 dark:border-slate-700 dark:bg-slate-950"
                >
                  <img
                    src={p.previewUrl}
                    alt={`Foto ${idx + 1}`}
                    className="max-h-16 w-full object-contain"
                  />
                  <span className="absolute bottom-0.5 left-0.5 rounded bg-slate-900/75 px-1 font-mono text-[8.5px] font-bold text-white">
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeDraftPhoto(p.id)}
                    title="Foto entfernen"
                    className="absolute right-0.5 top-0.5 inline-flex h-5 w-5 items-center justify-center rounded bg-red-600/90 text-white hover:bg-red-700"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <input
            type="text"
            placeholder="Bewertung (z. B. Übernommen / Verworfen)"
            value={evaluation}
            onChange={(e) => setEvaluation(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSave();
              }
            }}
            className="min-w-[160px] flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Abbrechen
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 rounded bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Hinzufügen</span>
            </button>
          </div>
        </div>
      </div>

      <ImageCropModal
        file={activeCropFile}
        onCancel={() => setCropQueue((prev) => prev.slice(1))}
        onConfirm={(croppedFile) => {
          const previewUrl = URL.createObjectURL(croppedFile);
          setDraftPhotos((prev) => [
            ...prev,
            { id: `${Date.now()}_${Math.random()}`, file: croppedFile, previewUrl },
          ]);
          setCropQueue((prev) => prev.slice(1));
        }}
      />
    </>
  );
};
