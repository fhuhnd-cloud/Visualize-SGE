import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { DataTablesView } from './components/DataTablesView';
import { EntityEditModals, ModalState } from './components/EntityEditModals';
import { Header } from './components/Header';
import { IntegrationsAndMediaView } from './components/IntegrationsAndMediaView';
import { IntegrityBanner } from './components/IntegrityBanner';
import { LightboxModal, LightboxPayload } from './components/LightboxModal';
import { DrawerFocusRequest, RseDeepDiveDrawer } from './components/RseDeepDiveDrawer';
import { RseMatrixView } from './components/RseMatrixView';
import { Swimlane2DGraphView } from './components/Swimlane2DGraphView';
import { SwimlaneBoard } from './components/SwimlaneBoard';
import { VersionTimelineBar } from './components/VersionTimelineBar';
import {
  AppMode,
  ArrowDisplayMode,
  ColorMode,
  CustomPalette,
  DetailLevel,
  DrawerDisplayMode,
  DrawerFocusSection,
  EdgeCategory,
  FocusDetailMode,
  FontScale,
  LabelDisplayMode,
  MediaAttachment,
  NomenclatureLang,
  SgeDataset,
  SgeVariationFilterGroup,
  StatusCode,
  StatusColorGroup,
  WorkspaceView,
} from './types/sge';
import {
  classifyArrowType,
  downloadEmptySgeTemplateXlsx,
  downloadSampleProjectXlsx,
  downloadUpdatedXlsx,
  parseExcelBuffer,
  validateSgeDataset,
} from './utils/excelParser';
import {
  computeRseStatesAtVersion,
  computeTileSequenceNumbers,
  computeVersionKpis,
} from './utils/sgeAnalytics';
import {
  addEventReference,
  addMicroIteration,
  addRse,
  addVersionColumn,
  deleteArrow,
  deleteCause,
  deleteEventReference,
  deleteGenerationGroup,
  deleteKombi,
  deleteLearning,
  deleteMicroIteration,
  deleteRse,
  deleteRseEvent,
  deleteVersionColumn,
  reorderGenerationGroup,
  reorderVersionColumn,
  updateEventReference,
  updateGenerationGroup,
  updateMicroIteration,
  updateRse,
  updateSpur,
  updateVersionConfig,
  upsertArrow,
  upsertCause,
  upsertKombi,
  upsertLearning,
  upsertRseEvent,
} from './utils/sgeMutations';
import {
  clearPersistedDatasetInIndexedDb,
  createEmptyEdits,
  deleteMediaFromIndexedDb,
  downloadProjectJsonBackup,
  downloadProjectZipPackage,
  loadAllMediaFromIndexedDb,
  loadPaletteFromLocalStorage,
  loadPersistedDatasetFromIndexedDb,
  parseProjectJsonBackup,
  readImageFileAsAttachment,
  saveMediaToIndexedDb,
  savePaletteToLocalStorage,
  savePersistedDatasetToIndexedDb,
} from './utils/storage';
import { exportVisualizationAsPng, ImageExportMode } from './utils/imageExport';
import { loadSavedLang, saveLang, tr } from './utils/i18n';
import { localizeDatasetForDisplay } from './i18n/contentTranslations';

interface PublicXlsxCandidate {
  url: string;
  fileName: string;
  mtimeMs: number;
}

const FALLBACK_PUBLIC_XLSX: PublicXlsxCandidate[] = [
  {
    url: '/SGE_Entwicklungsdatenbank_Befuellt_DE_EN_v2.xlsx',
    fileName: 'SGE_Entwicklungsdatenbank_Befuellt_DE_EN_v2.xlsx',
    mtimeMs: 0,
  },
];

async function discoverNewestPublicXlsxCandidates(): Promise<PublicXlsxCandidate[]> {
  try {
    const res = await fetch('/__public-xlsx-manifest.json', { cache: 'no-store' });
    if (res.ok) {
      const parsed = (await res.json()) as PublicXlsxCandidate[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to build-time injected manifest
  }
  if (typeof __PUBLIC_XLSX_FILES__ !== 'undefined' && __PUBLIC_XLSX_FILES__.length > 0) {
    return __PUBLIC_XLSX_FILES__;
  }
  return FALLBACK_PUBLIC_XLSX;
}

export default function App() {
  const [dataset, setDataset] = useState<SgeDataset | null>(null);
  const rawWorkbookRef = useRef<{
    buffer: ArrayBuffer;
    fileName: string;
    isBundledDefault: boolean;
  } | null>(null);
  const [changeCount, setChangeCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [importError, setImportError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Classic clean 2D-Swimlane overview is the default spotlight view
  const [activeView, setActiveView] = useState<WorkspaceView>('swimlane2d');
  const [appMode, setAppMode] = useState<AppMode>('presentation');
  const [detailLevel, setDetailLevel] = useState<DetailLevel>(1);
  const [lang, setLang] = useState<NomenclatureLang>(() => loadSavedLang());

  const langRef = useRef<NomenclatureLang>(lang);
  langRef.current = lang;
  const prevLangRef = useRef<NomenclatureLang>(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    saveLang(lang);
    // Skip on initial mount: loadBundledDefault handles initial load using langRef.current
    if (prevLangRef.current === lang) {
      return;
    }
    prevLangRef.current = lang;
    // When switching language (DE <-> EN), re-parse from the corresponding worksheet set (DE vs *_EN)
    const wb = rawWorkbookRef.current;
    if (wb) {
      const { dataset: parsed } = parseExcelBuffer(wb.buffer, wb.fileName, wb.isBundledDefault, lang);
      setDataset(parsed);
      return;
    }
    // If initial dataset came from IndexedDB, fetch the bundled workbook buffer so language switching works immediately
    let cancelled = false;
    (async () => {
      const candidates = await discoverNewestPublicXlsxCandidates();
      for (const cand of candidates) {
        const res = await fetchWorkbookBuffer(cand.url);
        if (res && !cancelled) {
          rawWorkbookRef.current = {
            buffer: res.buffer,
            fileName: cand.fileName,
            isBundledDefault: true,
          };
          const { dataset: parsed } = parseExcelBuffer(res.buffer, cand.fileName, true, lang);
          setDataset(parsed);
          break;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lang]);

  const [darkMode, setDarkMode] = useState(false);
  const [fontScale, setFontScale] = useState<FontScale>(() => {
    try {
      const saved = window.localStorage.getItem('sge_font_scale_v1');
      if (
        saved === 'sm' ||
        saved === 'md' ||
        saved === 'lg' ||
        saved === 'xl' ||
        saved === '2xl' ||
        saved === '3xl'
      ) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'md';
  });

  useEffect(() => {
    document.documentElement.dataset.fontScale = fontScale;
    try {
      window.localStorage.setItem('sge_font_scale_v1', fontScale);
    } catch {
      // Ignore storage errors
    }
  }, [fontScale]);

  const [columnWidthScale, setColumnWidthScale] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem('sge_col_width_scale_v1'));
      if (Number.isFinite(saved) && saved >= 0.5 && saved <= 1.2) return saved;
    } catch {
      // Ignore storage errors
    }
    return 1;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('sge_col_width_scale_v1', String(columnWidthScale));
    } catch {
      // Ignore storage errors
    }
  }, [columnWidthScale]);

  // Shared top-visible RSE anchor across view switches (Swimlane <-> Matrix, DetailLevel 0..3)
  const [sharedTopAnchorRseId, setSharedTopAnchorRseId] = useState<string | null>(null);

  const [integrityOpen, setIntegrityOpen] = useState(false);
  const [integrityDismissed, setIntegrityDismissed] = useState(false);
  const [integrityManualOpen, setIntegrityManualOpen] = useState(false);
  const [integrityTriggerNonce, setIntegrityTriggerNonce] = useState(0);
  const [topMenuCollapsed, setTopMenuCollapsed] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Version Slider, Perspective Filters (ISEM vs SGE), Color Mode (default: ISEM), Label Mode, Default Drawer Mode, Photos, Palette, Search
  const [selectedVersionIndex, setSelectedVersionIndex] = useState<number>(6);
  const [activeColorFilters, setActiveColorFilters] = useState<StatusColorGroup[]>([]);
  const [activeVariationFilters, setActiveVariationFilters] = useState<SgeVariationFilterGroup[]>([]);
  const [colorMode, setColorMode] = useState<ColorMode>('planning');
  const [labelMode, setLabelMode] = useState<LabelDisplayMode>('kennung');
  const [defaultDrawerMode, setDefaultDrawerMode] = useState<DrawerDisplayMode>('sidebar');
  const [drawerDisplayMode, setDrawerDisplayMode] = useState<DrawerDisplayMode>('sidebar');
  const [focusDetailMode, setFocusDetailMode] = useState<FocusDetailMode>(() => {
    try {
      const saved = window.localStorage.getItem('sge_focus_detail_mode_v1');
      if (saved === 'fixed' || saved === 'adaptive') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'fixed';
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('sge_focus_detail_mode_v1', focusDetailMode);
    } catch {
      // Ignore storage errors
    }
  }, [focusDetailMode]);
  const [drawerFocusRequest, setDrawerFocusRequest] = useState<DrawerFocusRequest | null>(null);
  const [showPhotos, setShowPhotos] = useState<boolean>(true);
  const [showMinimalColors, setShowMinimalColors] = useState<boolean>(true);
  const [showKombiLines, setShowKombiLines] = useState<boolean>(false);
  const [isExportingPng, setIsExportingPng] = useState<boolean>(false);
  const [palette, setPalette] = useState<CustomPalette>(() => loadPaletteFromLocalStorage());
  const [searchQuery, setSearchQuery] = useState('');

  // Shared 2D-Swimlane toolbar controls lifted to Header Row 1 + Row 2 + Collapsed Bar
  // Default arrow mode: 'focus' for detailLevel >= 1, automatically 'all' for detailLevel === 0
  // Filter rows are visible by default on startup (toggleable via Filter button)
  const [arrowMode, setArrowMode] = useState<ArrowDisplayMode>('focus');
  const [filtersOpen, setFiltersOpen] = useState<boolean>(true);
  const [filtersOpenNonce, setFiltersOpenNonce] = useState<number>(0);
  const [activeArrowFilterCount, setActiveArrowFilterCount] = useState<number>(0);
  const [showCvCards, setShowCvCards] = useState<boolean>(false);
  const [showLaneSummary, setShowLaneSummary] = useState<boolean>(false);
  const [showVariationBars, setShowVariationBars] = useState<boolean>(true);
  const [allLanesCollapsed, setAllLanesCollapsed] = useState<boolean>(false);
  const [toggleAllLanesSignal, setToggleAllLanesSignal] = useState<{
    action: 'collapse' | 'expand';
    nonce: number;
  } | null>(null);
  const [hasAnyDeepDive, setHasAnyDeepDive] = useState<boolean>(false);
  const [collapseDeepDivesNonce, setCollapseDeepDivesNonce] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [isFitMode, setIsFitMode] = useState<boolean>(true);
  const [fitZoomRequestNonce, setFitZoomRequestNonce] = useState<number>(0);

  const handleChangeDetailLevel = useCallback((level: DetailLevel) => {
    setDetailLevel(level);
    // Detail level 0 (Minimal) defaults to 'all' (Alles), all other views (1-3) default to 'focus' (Fokus)
    setArrowMode(level === 0 ? 'all' : 'focus');
    // Always start in Fit-to-Screen when switching between views 0–3
    setIsFitMode(true);
  }, []);

  const handleChangeView = useCallback((view: WorkspaceView) => {
    setActiveView(view);
    setIsFitMode(true);
  }, []);

  const handleCollapseAllDeepDives = useCallback(() => {
    setCollapseDeepDivesNonce((n) => n + 1);
    if (detailLevel === 3) {
      handleChangeDetailLevel(1);
    }
  }, [detailLevel, handleChangeDetailLevel]);

  const handleToggleFiltersOpen = useCallback(() => {
    setFiltersOpen((prev) => {
      const next = !prev;
      if (next) setFiltersOpenNonce((n) => n + 1);
      return next;
    });
  }, []);

  const handleChangeZoom = useCallback((nextZoom: number) => {
    setIsFitMode(false);
    setZoom(Math.min(1.6, Math.max(0.35, nextZoom)));
  }, []);

  const handleRequestFitZoom = useCallback(() => {
    setIsFitMode(true);
    setFitZoomRequestNonce((n) => n + 1);
  }, []);

  const handleToggleAllLanes = useCallback(() => {
    setToggleAllLanesSignal({
      action: allLanesCollapsed ? 'expand' : 'collapse',
      nonce: Date.now(),
    });
  }, [allLanesCollapsed]);

  const tileNumberByNodeKey = useMemo(() => {
    if (!dataset) return new Map<string, number>();
    return computeTileSequenceNumbers(dataset);
  }, [dataset]);

  // Right / Pop-up Detail Drawer (RSE or Arrow), Edit Modal, and Lightbox
  const [selectedRseId, setSelectedRseId] = useState<string | null>(null);
  const [selectedArrowId, setSelectedArrowId] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [lightboxItem, setLightboxItem] = useState<LightboxPayload | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

  const openRseDetail = useCallback(
    (rseId: string, verIdx?: number, focusSection?: DrawerFocusSection) => {
      const wasClosed = !selectedRseId && !selectedArrowId;
      if (wasClosed) {
        setDrawerDisplayMode(defaultDrawerMode);
      }
      setSelectedArrowId(null);
      setSelectedRseId(rseId);
      if (verIdx !== undefined) {
        setSelectedVersionIndex(verIdx);
      }
      const targetVerKey =
        verIdx !== undefined && dataset?.versions[verIdx]
          ? dataset.versions[verIdx].versionKey
          : undefined;
      if (focusSection || targetVerKey) {
        setDrawerFocusRequest({
          versionKey: targetVerKey,
          section: focusSection,
          nonce: Date.now(),
        });
      }
    },
    [selectedRseId, selectedArrowId, defaultDrawerMode, dataset]
  );

  const openArrowDetail = useCallback(
    (arrowId: string) => {
      const wasClosed = !selectedRseId && !selectedArrowId;
      if (wasClosed) {
        setDrawerDisplayMode(defaultDrawerMode);
      }
      setSelectedRseId(null);
      setSelectedArrowId(arrowId);
    },
    [selectedRseId, selectedArrowId, defaultDrawerMode]
  );

  // Close Detail Drawer on click outside (in both Sidebar and Pop-up mode) WITHOUT blocking mousewheel scrolling on the main view!
  useEffect(() => {
    if (!selectedRseId && !selectedArrowId) return;
    const onPointerDown = (e: PointerEvent) => {
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    };
    const onClick = (e: MouseEvent) => {
      if (modal || lightboxItem) return;
      const start = pointerDownPosRef.current;
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
        return; // Ignore drag-pan gestures
      }
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest(
          '[data-drawer-root], [data-interactive-node], [role="dialog"], header, button, a, input, select, textarea'
        )
      ) {
        return;
      }
      setSelectedRseId(null);
      setSelectedArrowId(null);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('click', onClick, true);
    };
  }, [selectedRseId, selectedArrowId, modal, lightboxItem]);

  // Locally persisted media (IndexedDB)
  const [mediaMap, setMediaMap] = useState<Record<string, MediaAttachment>>({});

  const showToast = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const fetchWorkbookBuffer = async (
    url: string
  ): Promise<{ buffer: ArrayBuffer; fileName: string } | null> => {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return null;
      const buffer = await res.arrayBuffer();
      if (buffer.byteLength < 4) return null;
      // Verify XLSX (ZIP) magic bytes "PK" so Vite SPA HTML fallbacks are never parsed as XLSX
      const sig = new Uint8Array(buffer, 0, 2);
      if (sig[0] !== 0x50 || sig[1] !== 0x4b) return null;
      const fileName = url.replace(/^\//, '');
      return { buffer, fileName };
    } catch {
      return null;
    }
  };

  const loadBundledDefault = useCallback(async (ignoreSaved = false) => {
    setLoading(true);
    setImportError(null);
    try {
      const candidates = await discoverNewestPublicXlsxCandidates();
      const newestCandidate = candidates[0];

      if (!ignoreSaved) {
        const persisted = await loadPersistedDatasetFromIndexedDb();
        // Verify schema has modern G_n hierarchy (auto-migrate legacy G_0 workbooks, keep user-added G_3+)
        const hasLegacyGen = persisted?.dataset?.versions?.some((v) =>
          /^G_?0$/i.test(v.generationId)
        );
        const hasNewSchema =
          Boolean(persisted?.dataset?.versions?.[0]?.generationId) &&
          !hasLegacyGen &&
          Boolean(persisted?.dataset?.rseList?.[0]?.systemDomain) &&
          Array.isArray(persisted?.dataset?.events?.[0]?.references);
        const persistedSavedMs = persisted?.savedAt ? Date.parse(persisted.savedAt) : 0;
        const shouldUpgradeToNewestPublic =
          Boolean(persisted?.dataset?.isBundledDefault) &&
          Boolean(newestCandidate) &&
          ((persisted?.changeCount ?? 0) === 0 ||
            persisted?.dataset?.sourceName !== newestCandidate.fileName ||
            (newestCandidate.mtimeMs > 0 && newestCandidate.mtimeMs > persistedSavedMs));

        if (
          persisted?.dataset &&
          persisted.dataset.rseList.length > 0 &&
          hasNewSchema &&
          !shouldUpgradeToNewestPublic
        ) {
          // Auto-migrate any legacy EdgeCategory strings in persisted IndexedDB arrows
          const validEdgeCats = new Set<EdgeCategory>([
            'revised',
            'carriedOver',
            'problemFor',
            'enables',
            'combinedWith',
          ]);
          const migratedArrows = persisted.dataset.arrows.map((a) =>
            validEdgeCats.has(a.category)
              ? a
              : { ...a, category: classifyArrowType(a.arrowType, a.rationale) }
          );
          setDataset({ ...persisted.dataset, arrows: migratedArrows });
          setChangeCount(persisted.changeCount ?? 0);
          setSelectedVersionIndex(Math.max(0, persisted.dataset.versions.length - 1));
          setIntegrityDismissed(false);
          setIntegrityManualOpen(false);
          setIntegrityTriggerNonce((n) => n + 1);
          setLoading(false);
          return;
        }
        if (shouldUpgradeToNewestPublic) {
          await clearPersistedDatasetInIndexedDb();
        }
      }

      let loaded: { buffer: ArrayBuffer; fileName: string } | null = null;
      for (const cand of candidates) {
        const res = await fetchWorkbookBuffer(cand.url);
        if (res) {
          loaded = { buffer: res.buffer, fileName: cand.fileName };
          break;
        }
      }
      if (!loaded) {
        throw new Error('Keine gültige .xlsx-Datenbank im Ordner public/ gefunden');
      }
      rawWorkbookRef.current = {
        buffer: loaded.buffer,
        fileName: loaded.fileName,
        isBundledDefault: true,
      };
      const { dataset: parsed, report: nextReport } = parseExcelBuffer(
        loaded.buffer,
        loaded.fileName,
        true,
        langRef.current
      );
      setDataset(parsed);
      setChangeCount(0);
      setSelectedVersionIndex(Math.max(0, parsed.versions.length - 1));
      setIntegrityDismissed(false);
      setIntegrityManualOpen(false);
      setIntegrityOpen(nextReport.errorCount > 0);
      setIntegrityTriggerNonce((n) => n + 1);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unbekannter Ladefehler';
      setImportError(
        `Standard-Datenbank aus public/ konnte nicht geladen werden: ${msg}. Ziehen Sie eine .xlsx-Datei ins Fenster.`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllMediaFromIndexedDb().then(setMediaMap);
    loadBundledDefault(false);
  }, [loadBundledDefault]);

  const mutateDataset = useCallback(
    (updater: (prev: SgeDataset) => SgeDataset, toastMsg?: string) => {
      setDataset((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        setChangeCount((c) => {
          const nextCount = c + 1;
          savePersistedDatasetToIndexedDb(next, nextCount);
          return nextCount;
        });
        return next;
      });
      if (toastMsg) showToast(toastMsg);
    },
    [showToast]
  );

  const report = useMemo(() => (dataset ? validateSgeDataset(dataset) : null), [dataset]);

  // Auto-close Excel import status banner after 4s when 0 errors (permanent when errors > 0 or manually opened)
  useEffect(() => {
    if (!report || integrityTriggerNonce === 0) return;
    if (report.errorCount > 0 || integrityManualOpen || integrityOpen || integrityDismissed) {
      return;
    }
    const timer = window.setTimeout(() => {
      setIntegrityDismissed(true);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [report, integrityTriggerNonce, integrityManualOpen, integrityOpen, integrityDismissed]);

  const displayDataset = useMemo(
    () => (dataset ? localizeDatasetForDisplay(dataset, lang) : null),
    [dataset, lang]
  );

  const selectedVersion = useMemo(() => {
    const src = displayDataset ?? dataset;
    if (!src || src.versions.length === 0) return null;
    const clamped = Math.min(Math.max(0, selectedVersionIndex), src.versions.length - 1);
    return src.versions[clamped];
  }, [displayDataset, dataset, selectedVersionIndex]);

  const rseStates = useMemo(() => {
    const src = displayDataset ?? dataset;
    if (!src || !selectedVersion) return new Map();
    return computeRseStatesAtVersion(src, selectedVersion);
  }, [displayDataset, dataset, selectedVersion]);

  const versionKpi = useMemo(() => {
    const src = displayDataset ?? dataset;
    if (!src || !selectedVersion) return null;
    return computeVersionKpis(src, selectedVersion, rseStates);
  }, [displayDataset, dataset, selectedVersion, rseStates]);

  const rseIdSet = useMemo(
    () => new Set(dataset?.rseList.map((r) => r.rseId) ?? []),
    [dataset]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable ||
        target?.closest('[role="dialog"], [role="listbox"], [role="menu"]')
      ) {
        return;
      }

      if (e.key === 'Escape' && !lightboxItem && !modal) {
        setSelectedRseId(null);
        setSelectedArrowId(null);
        return;
      }

      // Global 4-way keyboard scrolling for all views with a scrollable workspace container
      if (
        !modal &&
        !lightboxItem &&
        !e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight')
      ) {
        const scrollEl = document.querySelector<HTMLElement>('[data-main-scroll-container="true"]');
        if (!scrollEl) return;

        const canScrollY = scrollEl.scrollHeight > scrollEl.clientHeight + 1;
        const canScrollX = scrollEl.scrollWidth > scrollEl.clientWidth + 1;
        const step = e.repeat ? 85 : 130;
        const behavior: ScrollBehavior = e.repeat ? 'auto' : 'smooth';

        if (e.key === 'ArrowUp' && canScrollY) {
          e.preventDefault();
          scrollEl.scrollBy({ top: -step, behavior });
        } else if (e.key === 'ArrowDown' && canScrollY) {
          e.preventDefault();
          scrollEl.scrollBy({ top: step, behavior });
        } else if (e.key === 'ArrowLeft' && canScrollX) {
          e.preventDefault();
          scrollEl.scrollBy({ left: -step, behavior });
        } else if (e.key === 'ArrowRight' && canScrollX) {
          e.preventDefault();
          scrollEl.scrollBy({ left: step, behavior });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem, modal]);

  const handleExcelFileSelected = useCallback(
    async (file: File) => {
      if (!file.name.match(/\.(xlsx|xls)$/i)) {
        setImportError(`Ungültiges Dateiformat ("${file.name}"). Bitte eine .xlsx-Datei auswählen.`);
        return;
      }
      try {
        setImportError(null);
        const buffer = await file.arrayBuffer();
        rawWorkbookRef.current = {
          buffer,
          fileName: file.name,
          isBundledDefault: false,
        };
        const { dataset: parsed, report: nextReport } = parseExcelBuffer(
          buffer,
          file.name,
          false,
          langRef.current
        );
        await clearPersistedDatasetInIndexedDb();
        setDataset(parsed);
        setChangeCount(0);
        setSelectedVersionIndex(Math.max(0, parsed.versions.length - 1));
        setSelectedRseId(null);
        setSelectedArrowId(null);
        setActiveColorFilters([]);
        setActiveVariationFilters([]);
        setSearchQuery('');
        setIntegrityDismissed(false);
        setIntegrityManualOpen(false);
        setIntegrityOpen(nextReport.errorCount > 0);
        setIntegrityTriggerNonce((n) => n + 1);
        showToast(
          `Importiert: ${parsed.rseList.length} RSE, ${parsed.events.length} Events (${nextReport.errorCount} Fehler)`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unbekannter Fehler';
        setImportError(`Excel-Import fehlgeschlagen: ${msg}`);
      }
    },
    [showToast]
  );

  const handleResetLocalChanges = useCallback(async () => {
    await clearPersistedDatasetInIndexedDb();
    await loadBundledDefault(true);
    showToast('Original-Excel wiederhergestellt');
  }, [loadBundledDefault, showToast]);

  const handleChangePalette = useCallback((next: CustomPalette) => {
    setPalette(next);
    savePaletteToLocalStorage(next);
  }, []);

  const handleToggleColorFilter = useCallback((group: StatusColorGroup) => {
    setActiveColorFilters((prev) =>
      prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]
    );
  }, []);

  const handleToggleVariationFilter = useCallback((group: SgeVariationFilterGroup) => {
    setActiveVariationFilters((prev) =>
      prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]
    );
  }, []);

  const handleQuickStatusChange = useCallback(
    (rseId: string, versionKey: string, nextStatus: StatusCode) => {
      mutateDataset(
        (prev) => upsertRseEvent(prev, { rseId, versionKey, statusCode: nextStatus }),
        `${rseId} (${versionKey}) → ${nextStatus}`
      );
    },
    [mutateDataset]
  );

  const handleUploadMedia = useCallback(
    async (refKey: string, file: File) => {
      try {
        const existingCaption = mediaMap[refKey]?.caption ?? '';
        const attachment = await readImageFileAsAttachment(file, refKey, existingCaption);
        await saveMediaToIndexedDb(attachment);
        setMediaMap((prev) => ({ ...prev, [refKey]: attachment }));
        showToast(`Foto "${file.name}" gespeichert (${refKey})`);
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Foto-Upload fehlgeschlagen.');
      }
    },
    [mediaMap, showToast]
  );

  const handleUpdateMediaCaption = useCallback(
    async (refKey: string, caption: string) => {
      const existing = mediaMap[refKey];
      if (!existing) return;
      const updated: MediaAttachment = {
        ...existing,
        caption,
        updatedAt: new Date().toISOString(),
      };
      await saveMediaToIndexedDb(updated);
      setMediaMap((prev) => ({ ...prev, [refKey]: updated }));
      showToast('Bildunterschrift gespeichert');
    },
    [mediaMap, showToast]
  );

  const handleDeleteMedia = useCallback(
    async (refKey: string) => {
      await deleteMediaFromIndexedDb(refKey);
      setMediaMap((prev) => {
        const next = { ...prev };
        delete next[refKey];
        return next;
      });
      showToast('Foto entfernt');
    },
    [showToast]
  );

  const handleJsonBackupImport = useCallback(
    async (file: File) => {
      try {
        const backup = await parseProjectJsonBackup(file);
        if (backup.dataset) {
          setDataset(backup.dataset);
          setChangeCount(1);
          await savePersistedDatasetToIndexedDb(backup.dataset, 1);
        }
        setPalette(backup.palette);
        savePaletteToLocalStorage(backup.palette);

        const nextMedia: Record<string, MediaAttachment> = { ...mediaMap };
        for (const item of Object.values(backup.media)) {
          await saveMediaToIndexedDb(item);
          nextMedia[item.refKey] = item;
        }
        setMediaMap(nextMedia);
        showToast(
          `Projektpaket geladen (${Object.keys(backup.media).length} Fotos wiederhergestellt)`
        );
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : 'JSON-Backup konnte nicht geladen werden.'
        );
      }
    },
    [mediaMap, showToast]
  );

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      if (!isDraggingFile) setIsDraggingFile(true);
    }
  };
  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingFile(false);
  };
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (file.name.match(/\.(xlsx|xls)$/i)) {
      handleExcelFileSelected(file);
    } else if (file.name.match(/\.json$/i)) {
      handleJsonBackupImport(file);
    }
  };

  const mediaCount = Object.keys(mediaMap).length;
  const showTimelineBar =
    !topMenuCollapsed && dataset && (activeView === 'board' || activeView === 'matrix');

  const handleExportPng = useCallback(
    async (mode: ImageExportMode) => {
      if (isExportingPng) return;
      setIsExportingPng(true);
      try {
        const viewTag =
          activeView === 'swimlane2d'
            ? tr(lang, `Swimlane_Ansicht${detailLevel}`, `Swimlane_View${detailLevel}`)
            : activeView === 'board'
              ? tr(lang, `Karten_Ansicht${detailLevel}`, `Cards_View${detailLevel}`)
              : activeView === 'matrix'
                ? 'Matrix'
                : activeView;
        const modeTag = colorMode === 'planning' ? 'ISEM' : 'SGE';
        const suffix =
          mode === 'view-with-legend'
            ? tr(lang, `${viewTag}_${modeTag}_mit_Legende`, `${viewTag}_${modeTag}_with_Legend`)
            : mode === 'view-without-legend'
              ? `${viewTag}_${modeTag}`
              : mode === 'legend-row'
                ? tr(lang, `Legende_${modeTag}_Zeile`, `Legend_${modeTag}_Row`)
                : tr(lang, `Legende_${modeTag}_Kasten`, `Legend_${modeTag}_Box`);
        const fileName = `Duckomat_${suffix}.png`;
        const result = await exportVisualizationAsPng({
          fileName,
          darkMode,
          mode,
          colorMode,
          palette,
          lang,
          activeView,
          detailLevel,
          showMinimalColors,
          showKombiLines,
          showCvCards,
          arrowMode,
          activeColorFilters,
          activeVariationFilters,
          legendScope:
            activeView === 'matrix' && (mode === 'legend-row' || mode === 'legend-box')
              ? 'matrix-chart'
              : 'view',
        });
        const label =
          mode === 'legend-row'
            ? tr(lang, 'Legende (Zeile)', 'Legend (Row)')
            : mode === 'legend-box'
              ? tr(lang, 'Legende (Kasten)', 'Legend (Box)')
              : mode === 'view-with-legend'
                ? tr(lang, 'Anzeige mit Legende', 'View with Legend')
                : tr(lang, 'Anzeige ohne Legende', 'View without Legend');
        showToast(
          result.format === 'png'
            ? tr(
                lang,
                `${label} als PNG exportiert (${result.width} × ${result.height} px)`,
                `${label} exported as PNG (${result.width} × ${result.height} px)`
              )
            : tr(
                lang,
                `${label} als SVG exportiert (${result.width} × ${result.height} px)`,
                `${label} exported as SVG (${result.width} × ${result.height} px)`
              )
        );
      } catch (err) {
        setImportError(
          err instanceof Error
            ? err.message
            : tr(lang, 'Bildexport fehlgeschlagen.', 'Image export failed.')
        );
      } finally {
        setIsExportingPng(false);
      }
    },
    [
      isExportingPng,
      activeView,
      detailLevel,
      colorMode,
      darkMode,
      palette,
      lang,
      showMinimalColors,
      showKombiLines,
      showCvCards,
      arrowMode,
      activeColorFilters,
      activeVariationFilters,
      showToast,
    ]
  );

  const handleExportMatrixSectionPng = useCallback(
    async (section: 'matrix-chart' | 'matrix-table', mode?: ImageExportMode) => {
      if (isExportingPng) return;
      setIsExportingPng(true);
      try {
        const modeTag = colorMode === 'planning' ? 'ISEM' : 'SGE';
        const isChart = section === 'matrix-chart';
        const effectiveMode: ImageExportMode = mode ?? 'view-with-legend';
        const isStandaloneLegend =
          effectiveMode === 'legend-row' || effectiveMode === 'legend-box';

        const fileName = isChart
          ? effectiveMode === 'view-with-legend'
            ? tr(
                lang,
                `Duckomat_Matrix_Saeulendiagramm_${modeTag}_mit_Legende.png`,
                `Duckomat_Matrix_BarChart_${modeTag}_with_Legend.png`
              )
            : effectiveMode === 'view-without-legend'
              ? tr(
                  lang,
                  `Duckomat_Matrix_Saeulendiagramm_${modeTag}.png`,
                  `Duckomat_Matrix_BarChart_${modeTag}.png`
                )
              : effectiveMode === 'legend-row'
                ? tr(
                    lang,
                    `Duckomat_Matrix_Legende_${modeTag}_Zeile.png`,
                    `Duckomat_Matrix_Legend_${modeTag}_Row.png`
                  )
                : tr(
                    lang,
                    `Duckomat_Matrix_Legende_${modeTag}_Kasten.png`,
                    `Duckomat_Matrix_Legend_${modeTag}_Box.png`
                  )
          : tr(
              lang,
              `Duckomat_Matrix_Tabelle_${modeTag}.png`,
              `Duckomat_Matrix_Table_${modeTag}.png`
            );

        const result = await exportVisualizationAsPng({
          fileName,
          darkMode,
          mode: effectiveMode,
          colorMode,
          palette,
          lang,
          activeView,
          detailLevel,
          showMinimalColors,
          showKombiLines,
          showCvCards,
          arrowMode,
          activeColorFilters,
          activeVariationFilters,
          legendScope: isChart ? 'matrix-chart' : 'view',
          targetSelector: isStandaloneLegend ? undefined : `[data-export-section="${section}"]`,
          neutralizeSelection: true,
        });

        const label = isChart
          ? effectiveMode === 'view-with-legend'
            ? tr(lang, 'Säulendiagramm (mit Legende)', 'Bar Chart (with Legend)')
            : effectiveMode === 'view-without-legend'
              ? tr(lang, 'Säulendiagramm (ohne Legende)', 'Bar Chart (without Legend)')
              : effectiveMode === 'legend-row'
                ? tr(lang, 'Matrix-Legende (Zeile)', 'Matrix Legend (Row)')
                : tr(lang, 'Matrix-Legende (Kasten)', 'Matrix Legend (Box)')
          : tr(lang, 'Matrix-Tabelle', 'Matrix Table');

        showToast(
          result.format === 'png'
            ? tr(
                lang,
                `${label} als PNG exportiert (${result.width} × ${result.height} px)`,
                `${label} exported as PNG (${result.width} × ${result.height} px)`
              )
            : tr(
                lang,
                `${label} als SVG exportiert (${result.width} × ${result.height} px)`,
                `${label} exported as SVG (${result.width} × ${result.height} px)`
              )
        );
      } catch (err) {
        setImportError(
          err instanceof Error
            ? err.message
            : tr(lang, 'Bildexport fehlgeschlagen.', 'Image export failed.')
        );
      } finally {
        setIsExportingPng(false);
      }
    },
    [
      isExportingPng,
      activeView,
      detailLevel,
      colorMode,
      darkMode,
      palette,
      lang,
      showMinimalColors,
      showKombiLines,
      showCvCards,
      arrowMode,
      activeColorFilters,
      activeVariationFilters,
      showToast,
    ]
  );

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="flex h-screen w-screen flex-col overflow-hidden bg-[#F8FAFC] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100"
    >
      {report && dataset && (
        <Header
          activeView={activeView}
          onChangeView={handleChangeView}
          lang={lang}
          onChangeLang={setLang}
          appMode={appMode}
          onChangeAppMode={setAppMode}
          detailLevel={detailLevel}
          onChangeDetailLevel={handleChangeDetailLevel}
          colorMode={colorMode}
          onChangeColorMode={setColorMode}
          labelMode={labelMode}
          onChangeLabelMode={setLabelMode}
          defaultDrawerMode={defaultDrawerMode}
          onChangeDefaultDrawerMode={(m) => {
            setDefaultDrawerMode(m);
            if (selectedRseId || selectedArrowId) setDrawerDisplayMode(m);
          }}
          focusDetailMode={focusDetailMode}
          onChangeFocusDetailMode={setFocusDetailMode}
          showPhotos={showPhotos}
          onToggleShowPhotos={() => setShowPhotos((p) => !p)}
          showMinimalColors={showMinimalColors}
          onToggleShowMinimalColors={() => setShowMinimalColors((p) => !p)}
          showKombiLines={showKombiLines}
          onToggleShowKombiLines={() => setShowKombiLines((p) => !p)}
          arrowMode={arrowMode}
          onChangeArrowMode={setArrowMode}
          filtersOpen={filtersOpen}
          activeFilterCount={
            activeArrowFilterCount +
            (colorMode === 'planning' ? activeColorFilters.length : activeVariationFilters.length)
          }
          onToggleFiltersOpen={handleToggleFiltersOpen}
          showCvCards={showCvCards}
          onToggleShowCvCards={() =>
            setShowCvCards((prev) => {
              const next = !prev;
              if (!next) {
                setActiveColorFilters((curr) => curr.filter((g) => g !== 'CV'));
                setActiveVariationFilters((curr) => curr.filter((g) => g !== 'CV'));
              }
              return next;
            })
          }
          showLaneSummary={showLaneSummary}
          onToggleShowLaneSummary={() => setShowLaneSummary((p) => !p)}
          showVariationBars={showVariationBars}
          onToggleShowVariationBars={() => setShowVariationBars((p) => !p)}
          allLanesCollapsed={allLanesCollapsed}
          onToggleAllLanes={handleToggleAllLanes}
          hasAnyDeepDive={hasAnyDeepDive}
          onCollapseAllDeepDives={handleCollapseAllDeepDives}
          zoom={zoom}
          isFitMode={isFitMode}
          onChangeZoom={handleChangeZoom}
          onRequestFitZoom={handleRequestFitZoom}
          collapsed={topMenuCollapsed}
          onToggleCollapsed={() => setTopMenuCollapsed((p) => !p)}
          mediaCount={mediaCount}
          changeCount={changeCount}
          onExcelFileSelected={handleExcelFileSelected}
          onJsonBackupImport={handleJsonBackupImport}
          onExportPng={handleExportPng}
          isExportingPng={isExportingPng}
          columnWidthScale={columnWidthScale}
          onChangeColumnWidthScale={setColumnWidthScale}
          onExportZip={() => {
            downloadProjectZipPackage(dataset, palette, mediaMap);
            showToast('ZIP-Projektpaket (XLSX + public/media/) erstellt');
          }}
          onExportXlsx={() => {
            downloadUpdatedXlsx(dataset, createEmptyEdits(), mediaMap);
            showToast('Aktualisierte SGE-.xlsx exportiert');
          }}
          onExportEmptyTemplate={() => {
            downloadEmptySgeTemplateXlsx();
            showToast('Leeres SGE-Excel-Template inkl. Anleitung heruntergeladen');
          }}
          onExportSampleProject={() => {
            downloadSampleProjectXlsx(dataset, mediaMap);
            showToast('Duckomat-Beispielprojekt (.xlsx) heruntergeladen');
          }}
          onExportJson={() => {
            downloadProjectJsonBackup(dataset, palette, mediaMap);
            showToast('Projektpaket (JSON + Bilder) exportiert');
          }}
          onResetLocalChanges={handleResetLocalChanges}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((p) => !p)}
          fontScale={fontScale}
          onChangeFontScale={setFontScale}
          importErrorCount={report.errorCount}
          importWarningCount={report.warningCount}
          onOpenImportStatus={() => {
            setIntegrityDismissed(false);
            setIntegrityManualOpen(true);
            setIntegrityOpen(true);
          }}
        />
      )}

      {importError && (
        <div className="flex items-center justify-between gap-4 border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
          <span>{importError}</span>
          <button
            type="button"
            onClick={() => setImportError(null)}
            className="font-semibold underline whitespace-nowrap"
          >
            {tr(lang, 'Schließen', 'Close')}
          </button>
        </div>
      )}

      {report && dataset && !integrityDismissed && (!topMenuCollapsed || integrityManualOpen) && (
        <IntegrityBanner
          sourceName={dataset.sourceName}
          isBundledDefault={dataset.isBundledDefault && changeCount === 0}
          report={report}
          lang={lang}
          isExpanded={integrityOpen}
          onToggleExpand={() => {
            setIntegrityManualOpen(true);
            setIntegrityOpen((p) => !p);
          }}
          onReloadDefault={handleResetLocalChanges}
          onDismiss={() => {
            setIntegrityDismissed(true);
            setIntegrityManualOpen(false);
          }}
          onJumpToRse={(rseId) => {
            setSelectedArrowId(null);
            setSelectedRseId(rseId);
          }}
          rseIdSet={rseIdSet}
        />
      )}

      {showTimelineBar && displayDataset && (
        <VersionTimelineBar
          versions={displayDataset.versions}
          selectedVersionIndex={selectedVersionIndex}
          onSelectVersionIndex={setSelectedVersionIndex}
          appMode={appMode}
          lang={lang}
          onOpenModal={setModal}
          kpi={versionKpi}
          activeColorFilters={activeColorFilters}
          onToggleColorFilter={handleToggleColorFilter}
          onSetColorFilters={setActiveColorFilters}
          activeVariationFilters={activeVariationFilters}
          onToggleVariationFilter={handleToggleVariationFilter}
          onSetVariationFilters={setActiveVariationFilters}
          colorMode={colorMode}
          onChangeColorMode={setColorMode}
          showCvCards={showCvCards}
          palette={palette}
          onChangePalette={handleChangePalette}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />
      )}

      {/* Main Workspace */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {loading ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
            <p className="text-sm font-medium">
              {tr(
                lang,
                'Lade SGE_Entwicklungsdatenbank_Befuellt_DE_EN_v2.xlsx (Model of SGE)...',
                'Loading SGE_Entwicklungsdatenbank_Befuellt_DE_EN_v2.xlsx (Model of SGE)...'
              )}
            </p>
          </div>
        ) : !dataset || !selectedVersion ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <Upload className="h-10 w-10 text-slate-400" />
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
              {tr(lang, 'Keine SGE-Datenbank geladen', 'No SGE database loaded')}
            </h2>
            <p className="max-w-md text-xs text-slate-500">
              {tr(
                lang,
                'Ziehen Sie ',
                'Drag and drop '
              )}
              <code>SGE_Entwicklungsdatenbank_Befuellt_DE_EN_v2.xlsx</code>
              {tr(lang, ' per Drag & Drop hierher.', ' here.')}
            </p>
          </div>
        ) : (
          <>
            {/* View 1 (Default): Bereinigte 2D-Swimlane-Entwicklungsansicht (G_n / E_{n,m}, ohne CV-Kästen) */}
            {activeView === 'swimlane2d' && displayDataset && (
              <Swimlane2DGraphView
                dataset={displayDataset}
                appMode={appMode}
                detailLevel={detailLevel}
                colorMode={colorMode}
                onChangeColorMode={setColorMode}
                labelMode={labelMode}
                tileNumberByNodeKey={tileNumberByNodeKey}
                showPhotos={showPhotos}
                onToggleShowPhotos={() => setShowPhotos((p) => !p)}
                showMinimalColors={showMinimalColors}
                showKombiLines={showKombiLines}
                columnWidthScale={columnWidthScale}
                initialTopAnchorRseId={sharedTopAnchorRseId}
                onTopAnchorRseChange={setSharedTopAnchorRseId}
                drawerDisplayMode={drawerDisplayMode}
                focusDetailMode={focusDetailMode}
                selectedVersionKey={selectedVersion.versionKey}
                onClearSelection={() => {
                  setSelectedRseId(null);
                  setSelectedArrowId(null);
                }}
                arrowMode={arrowMode}
                onChangeArrowMode={setArrowMode}
                filtersOpen={filtersOpen}
                filtersOpenNonce={filtersOpenNonce}
                onCloseAllFilters={() => setFiltersOpen(false)}
                onActiveArrowFilterCountChange={setActiveArrowFilterCount}
                showCvCards={showCvCards}
                showLaneSummary={showLaneSummary}
                showVariationBars={showVariationBars}
                toggleAllLanesSignal={toggleAllLanesSignal}
                onAllLanesCollapsedChange={setAllLanesCollapsed}
                collapseDeepDivesNonce={collapseDeepDivesNonce}
                onHasAnyDeepDiveChange={setHasAnyDeepDive}
                zoom={zoom}
                isFitMode={isFitMode}
                fitZoomRequestNonce={fitZoomRequestNonce}
                onZoomSync={setZoom}
                onFitModeChange={setIsFitMode}
                lang={lang}
                palette={palette}
                activeColorFilters={activeColorFilters}
                onToggleColorFilter={handleToggleColorFilter}
                onSetColorFilters={setActiveColorFilters}
                activeVariationFilters={activeVariationFilters}
                onToggleVariationFilter={handleToggleVariationFilter}
                onSetVariationFilters={setActiveVariationFilters}
                searchQuery={searchQuery}
                darkMode={darkMode}
                mediaMap={mediaMap}
                selectedRseId={selectedRseId}
                selectedArrowId={selectedArrowId}
                topMenuCollapsed={topMenuCollapsed}
                onToggleTopMenu={() => setTopMenuCollapsed((p) => !p)}
                onCollapseGlobalDeepDive={() => {
                  if (detailLevel === 3) handleChangeDetailLevel(1);
                }}
                onReorderVersion={(versionKey, dir) =>
                  mutateDataset(
                    (prev) => reorderVersionColumn(prev, versionKey, dir),
                    'Spaltenreihenfolge aktualisiert'
                  )
                }
                onReorderGeneration={(genId, dir) =>
                  mutateDataset(
                    (prev) => reorderGenerationGroup(prev, genId, dir),
                    'Generationsreihenfolge aktualisiert'
                  )
                }
                onDeleteVersion={(versionKey) =>
                  mutateDataset(
                    (prev) => deleteVersionColumn(prev, versionKey),
                    'Spalte gelöscht'
                  )
                }
                onDeleteGeneration={(genId) =>
                  mutateDataset(
                    (prev) => deleteGenerationGroup(prev, genId),
                    `Produktgeneration ${genId} gelöscht`
                  )
                }
                onSelectRse={openRseDetail}
                onSelectArrow={openArrowDetail}
                onQuickStatusChange={handleQuickStatusChange}
                onAddEventReference={(eventId, ref) =>
                  mutateDataset(
                    (prev) => addEventReference(prev, eventId, ref),
                    'Referenz hinzugefügt'
                  )
                }
                onUpdateEventReference={(eventId, refId, patch) =>
                  mutateDataset(
                    (prev) => updateEventReference(prev, eventId, refId, patch),
                    'Referenz-Variationsart aktualisiert'
                  )
                }
                onDeleteEventReference={(eventId, refId) =>
                  mutateDataset(
                    (prev) => deleteEventReference(prev, eventId, refId),
                    'Referenz entfernt'
                  )
                }
                onAddMicroIteration={(input) =>
                  mutateDataset(
                    (prev) => addMicroIteration(prev, input),
                    `Mikro-Iteration für ${input.rseId} hinzugefügt`
                  )
                }
                onOpenModal={setModal}
                onUploadMedia={handleUploadMedia}
                onUpdateMediaCaption={handleUpdateMediaCaption}
                onDeleteMedia={handleDeleteMedia}
                onOpenLightbox={setLightboxItem}
              />
            )}

            {/* View 2: SGE-Karten & Versions-Slider */}
            {activeView === 'board' && displayDataset && (
              <SwimlaneBoard
                dataset={displayDataset}
                selectedVersion={selectedVersion}
                rseStates={rseStates}
                appMode={appMode}
                detailLevel={detailLevel}
                labelMode={labelMode}
                tileNumberByNodeKey={tileNumberByNodeKey}
                showPhotos={showPhotos}
                showMinimalColors={showMinimalColors}
                lang={lang}
                activeColorFilters={activeColorFilters}
                activeVariationFilters={activeVariationFilters}
                colorMode={colorMode}
                palette={palette}
                searchQuery={searchQuery}
                selectedRseId={selectedRseId}
                mediaMap={mediaMap}
                onSelectRse={(id) => {
                  if (selectedRseId === id) {
                    setSelectedRseId(null);
                  } else {
                    openRseDetail(id);
                  }
                }}
                onQuickStatusChange={handleQuickStatusChange}
                onAddEventReference={(eventId, ref) =>
                  mutateDataset(
                    (prev) => addEventReference(prev, eventId, ref),
                    'Referenz hinzugefügt'
                  )
                }
                onUpdateEventReference={(eventId, refId, patch) =>
                  mutateDataset(
                    (prev) => updateEventReference(prev, eventId, refId, patch),
                    'Referenz aktualisiert'
                  )
                }
                onDeleteEventReference={(eventId, refId) =>
                  mutateDataset(
                    (prev) => deleteEventReference(prev, eventId, refId),
                    'Referenz entfernt'
                  )
                }
                onOpenModal={setModal}
              />
            )}

            {/* View 3: SGE-Matrix, gestapelte SGE-Balkendiagramme & KOMBI-Übersicht */}
            {activeView === 'matrix' && displayDataset && (
              <RseMatrixView
                dataset={displayDataset}
                appMode={appMode}
                detailLevel={detailLevel}
                lang={lang}
                labelMode={labelMode}
                tileNumberByNodeKey={tileNumberByNodeKey}
                selectedVersionIndex={selectedVersionIndex}
                selectedVersion={selectedVersion}
                showKombiLines={showKombiLines}
                initialTopAnchorRseId={sharedTopAnchorRseId}
                onTopAnchorRseChange={setSharedTopAnchorRseId}
                activeColorFilters={activeColorFilters}
                activeVariationFilters={activeVariationFilters}
                colorMode={colorMode}
                palette={palette}
                searchQuery={searchQuery}
                selectedRseId={selectedRseId}
                mediaMap={mediaMap}
                onSelectRse={(id) => openRseDetail(id)}
                onSelectVersionIndex={setSelectedVersionIndex}
                onOpenModal={setModal}
                onUploadMedia={handleUploadMedia}
                onUpdateMediaCaption={handleUpdateMediaCaption}
                onDeleteMedia={handleDeleteMedia}
                onOpenLightbox={setLightboxItem}
                onExportSectionPng={handleExportMatrixSectionPng}
                isExportingPng={isExportingPng}
              />
            )}

            {/* View 4: Foto-Verwaltung & 20 Platzhalter-Hub */}
            {activeView === 'media' && displayDataset && (
              <IntegrationsAndMediaView
                dataset={displayDataset}
                appMode={appMode}
                lang={lang}
                palette={palette}
                mediaMap={mediaMap}
                onSelectRse={(id) => openRseDetail(id)}
                onEditMicroIteration={(microId, patch) =>
                  mutateDataset(
                    (prev) => updateMicroIteration(prev, microId, patch),
                    `Mikro-Iteration ${microId} aktualisiert`
                  )
                }
                onOpenModal={setModal}
                onUploadMedia={handleUploadMedia}
                onUpdateMediaCaption={handleUpdateMediaCaption}
                onDeleteMedia={handleDeleteMedia}
                onOpenLightbox={setLightboxItem}
              />
            )}

            {/* View 5: Alle Tabellen */}
            {activeView === 'tables' && displayDataset && (
              <div className="flex-1 overflow-hidden">
                <DataTablesView
                  dataset={displayDataset}
                  appMode={appMode}
                  lang={lang}
                  palette={palette}
                  onSelectRse={(id) => openRseDetail(id)}
                  onOpenModal={setModal}
                />
              </div>
            )}

            {/* Non-Blocking Floating Detail Drawer (Right Sidebar OR Centered Near-Fullscreen Pop-up)
                — Main view remains 100% scrollable while open; clicking outside closes automatically! */}
            {(selectedRseId || selectedArrowId) && displayDataset && (
              <div
                className={
                  drawerDisplayMode === 'popup'
                    ? 'pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-slate-950/25 p-4'
                    : 'pointer-events-none fixed inset-y-0 right-0 z-40 flex justify-end'
                }
              >
                <div className="pointer-events-auto flex h-full max-w-[95vw] items-center">
                  <RseDeepDiveDrawer
                    rseId={selectedRseId}
                    arrowId={selectedArrowId}
                    dataset={displayDataset}
                    selectedVersion={selectedVersion}
                    appMode={appMode}
                    lang={lang}
                    colorMode={colorMode}
                    labelMode={labelMode}
                    tileNumberByNodeKey={tileNumberByNodeKey}
                    displayMode={drawerDisplayMode}
                    onChangeDisplayMode={setDrawerDisplayMode}
                    focusRequest={drawerFocusRequest}
                    palette={palette}
                    mediaMap={mediaMap}
                    onClose={() => {
                      setSelectedRseId(null);
                      setSelectedArrowId(null);
                    }}
                    onSelectRse={(id) => {
                      setSelectedArrowId(null);
                      setSelectedRseId(id);
                    }}
                    onSelectVersionIndex={setSelectedVersionIndex}
                    onQuickStatusChange={handleQuickStatusChange}
                    onAddEventReference={(eventId, ref) =>
                      mutateDataset(
                        (prev) => addEventReference(prev, eventId, ref),
                        'Referenz hinzugefügt'
                      )
                    }
                    onUpdateEventReference={(eventId, refId, patch) =>
                      mutateDataset(
                        (prev) => updateEventReference(prev, eventId, refId, patch),
                        'Referenz aktualisiert'
                      )
                    }
                    onDeleteEventReference={(eventId, refId) =>
                      mutateDataset(
                        (prev) => deleteEventReference(prev, eventId, refId),
                        'Referenz entfernt'
                      )
                    }
                    onAddMicroIteration={(input) =>
                      mutateDataset(
                        (prev) => addMicroIteration(prev, input),
                        `Mikro-Iteration für ${input.rseId} hinzugefügt`
                      )
                    }
                    onEditMicroIteration={(microId, patch) =>
                      mutateDataset(
                        (prev) => updateMicroIteration(prev, microId, patch),
                        `Mikro-Iteration ${microId} aktualisiert`
                      )
                    }
                    onDeleteMicroIteration={(microId) =>
                      mutateDataset(
                        (prev) => deleteMicroIteration(prev, microId),
                        `Mikro-Iteration ${microId} gelöscht`
                      )
                    }
                    onOpenModal={setModal}
                    onUploadMedia={handleUploadMedia}
                    onUpdateMediaCaption={handleUpdateMediaCaption}
                    onDeleteMedia={handleDeleteMedia}
                    onOpenLightbox={setLightboxItem}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {dataset && (
        <EntityEditModals
          modal={modal}
          dataset={dataset}
          palette={palette}
          onClose={() => setModal(null)}
          onAddRse={(input) => {
            let createdId = '';
            mutateDataset((prev) => {
              const res = addRse(prev, input);
              createdId = res.createdRseId;
              return res.dataset;
            }, tr(lang, 'Neues TSE angelegt', 'New SSE created'));
            if (createdId) setSelectedRseId(createdId);
          }}
          onUpdateRse={(rseId, patch) =>
            mutateDataset(
              (prev) => updateRse(prev, rseId, patch),
              tr(lang, `TSE ${rseId} gespeichert`, `SSE ${rseId} saved`)
            )
          }
          onDeleteRse={(rseId) => {
            mutateDataset(
              (prev) => deleteRse(prev, rseId),
              tr(lang, `TSE ${rseId} gelöscht`, `SSE ${rseId} deleted`)
            );
            if (selectedRseId === rseId) setSelectedRseId(null);
          }}
          onUpsertEvent={(input) =>
            mutateDataset(
              (prev) => upsertRseEvent(prev, input),
              `Event für ${input.rseId} (${input.versionKey}) gespeichert`
            )
          }
          onDeleteEvent={(eventId) =>
            mutateDataset((prev) => deleteRseEvent(prev, eventId), `Event ${eventId} gelöscht`)
          }
          onUpsertArrow={(input) =>
            mutateDataset(
              (prev) => upsertArrow(prev, input),
              `Wirkpfeil ${input.fromRseId} → ${input.toRseId} gespeichert`
            )
          }
          onDeleteArrow={(arrowId) => {
            mutateDataset((prev) => deleteArrow(prev, arrowId), `Wirkpfeil ${arrowId} gelöscht`);
            if (selectedArrowId === arrowId) setSelectedArrowId(null);
          }}
          onUpsertKombi={(input) =>
            mutateDataset((prev) => upsertKombi(prev, input), 'Bauteil-Integration gespeichert')
          }
          onDeleteKombi={(kombiId) =>
            mutateDataset((prev) => deleteKombi(prev, kombiId), `${kombiId} gelöscht`)
          }
          onUpsertCause={(input, attachToEventId) =>
            mutateDataset(
              (prev) => upsertCause(prev, input, attachToEventId),
              'Ursache / Befund gespeichert'
            )
          }
          onDeleteCause={(causeId) =>
            mutateDataset((prev) => deleteCause(prev, causeId), `Ursache ${causeId} gelöscht`)
          }
          onUpsertLearning={(input) =>
            mutateDataset((prev) => upsertLearning(prev, input), 'Methodik-Learning gespeichert')
          }
          onDeleteLearning={(learningId) =>
            mutateDataset(
              (prev) => deleteLearning(prev, learningId),
              `Learning ${learningId} gelöscht`
            )
          }
          onUpdateSpur={(spurId, patch) =>
            mutateDataset(
              (prev) => updateSpur(prev, spurId, patch),
              tr(lang, `Teilsystem ${spurId} gespeichert`, `Subsystem ${spurId} saved`)
            )
          }
          onUpdateVersion={(versionKey, patch) =>
            mutateDataset(
              (prev) => updateVersionConfig(prev, versionKey, patch),
              `Spalte gespeichert`
            )
          }
          onAddVersion={(input) =>
            mutateDataset(
              (prev) => addVersionColumn(prev, input),
              `Spalte ${input.engineeringGenId} (${input.generationId}) hinzugefügt`
            )
          }
          onDeleteVersion={(versionKey) =>
            mutateDataset(
              (prev) => deleteVersionColumn(prev, versionKey),
              `Spalte entfernt`
            )
          }
          onUpdateGeneration={(oldGenId, patch) =>
            mutateDataset(
              (prev) => updateGenerationGroup(prev, oldGenId, patch),
              `Produktgeneration ${patch.generationId} gespeichert`
            )
          }
          onDeleteGeneration={(genId) =>
            mutateDataset(
              (prev) => deleteGenerationGroup(prev, genId),
              `Produktgeneration ${genId} entfernt`
            )
          }
        />
      )}

      <LightboxModal item={lightboxItem} onClose={() => setLightboxItem(null)} />

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white shadow-xl dark:border-slate-600 dark:bg-slate-800">
          {toast}
        </div>
      )}

      {isDraggingFile && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px]">
          <div className="flex flex-col items-center rounded-xl border-2 border-dashed border-blue-500 bg-white px-10 py-8 text-center shadow-2xl dark:border-blue-400 dark:bg-slate-900">
            <Upload className="h-9 w-9 text-blue-600 dark:text-blue-400" />
            <p className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              {tr(
                lang,
                'SGE Excel-Datenbank (.xlsx) oder Projektpaket (.json) ablegen',
                'Drop SGE Excel Database (.xlsx) or Project Package (.json)'
              )}
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              {tr(
                lang,
                'Unterstützt Gₙ/Eₙ,ₘ, CV/AV/PV (inkl. automatischer GV→AV Migration) & RSE_Referenzen',
                'Supports Gₙ/Eₙ,ₘ, CV/AV/PV (incl. automatic GV→AV migration) & RSE_References'
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
