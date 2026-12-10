import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  BarChart2,
  BarChart3,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ChevronsDownUp,
  ChevronsUpDown,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  Filter,
  FolderUp,
  GitBranch,
  GitCommitVertical,
  Hash,
  ImageDown,
  Layers,
  LayoutGrid,
  ListChecks,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Network,
  Palette,
  PanelRight,
  Pencil,
  RotateCcw,
  Scan,
  Settings,
  Sun,
  Table2,
  Tag,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AppMode,
  ArrowDisplayMode,
  ColorMode,
  DetailLevel,
  DrawerDisplayMode,
  FocusDetailMode,
  FontScale,
  LabelDisplayMode,
  NomenclatureLang,
  WorkspaceView,
} from '../types/sge';
import { ImageExportMode } from '../utils/imageExport';
import { getDetailLevelText, getViewLabels, tr } from '../utils/i18n';

interface HeaderProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  lang: NomenclatureLang;
  onChangeLang: (lang: NomenclatureLang) => void;
  appMode: AppMode;
  onChangeAppMode: (mode: AppMode) => void;
  detailLevel: DetailLevel;
  onChangeDetailLevel: (level: DetailLevel) => void;
  colorMode: ColorMode;
  onChangeColorMode: (mode: ColorMode) => void;
  labelMode: LabelDisplayMode;
  onChangeLabelMode: (mode: LabelDisplayMode) => void;
  defaultDrawerMode: DrawerDisplayMode;
  onChangeDefaultDrawerMode: (mode: DrawerDisplayMode) => void;
  focusDetailMode: FocusDetailMode;
  onChangeFocusDetailMode: (mode: FocusDetailMode) => void;
  showPhotos: boolean;
  onToggleShowPhotos: () => void;
  showMinimalColors: boolean;
  onToggleShowMinimalColors: () => void;
  showKombiLines: boolean;
  onToggleShowKombiLines: () => void;
  // Swimlane toolbar controls (Row 1 Arrow Mode + Row 2 + Collapsed Bar)
  arrowMode: ArrowDisplayMode;
  onChangeArrowMode: (mode: ArrowDisplayMode) => void;
  filtersOpen: boolean;
  activeFilterCount: number;
  onToggleFiltersOpen: () => void;
  showCvCards: boolean;
  onToggleShowCvCards: () => void;
  showLaneSummary: boolean;
  onToggleShowLaneSummary: () => void;
  showVariationBars: boolean;
  onToggleShowVariationBars: () => void;
  allLanesCollapsed: boolean;
  onToggleAllLanes: () => void;
  hasAnyDeepDive: boolean;
  onCollapseAllDeepDives: () => void;
  zoom: number;
  isFitMode: boolean;
  onChangeZoom: (nextZoom: number) => void;
  onRequestFitZoom: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mediaCount: number;
  changeCount: number;
  onExcelFileSelected: (file: File) => void;
  onJsonBackupImport: (file: File) => void;
  onExportPng: (mode: ImageExportMode) => void;
  isExportingPng?: boolean;
  columnWidthScale: number;
  onChangeColumnWidthScale: (scale: number) => void;
  onExportZip: () => void;
  onExportXlsx: () => void;
  onExportEmptyTemplate: () => void;
  onExportSampleProject: () => void;
  onExportJson: () => void;
  onResetLocalChanges: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  fontScale: FontScale;
  onChangeFontScale: (scale: FontScale) => void;
  importErrorCount: number;
  importWarningCount: number;
  onOpenImportStatus: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onChangeView,
  lang,
  onChangeLang,
  appMode,
  onChangeAppMode,
  detailLevel,
  onChangeDetailLevel,
  colorMode,
  onChangeColorMode,
  labelMode,
  onChangeLabelMode,
  defaultDrawerMode,
  onChangeDefaultDrawerMode,
  focusDetailMode,
  onChangeFocusDetailMode,
  showPhotos,
  onToggleShowPhotos,
  showMinimalColors,
  onToggleShowMinimalColors,
  showKombiLines,
  onToggleShowKombiLines,
  arrowMode,
  onChangeArrowMode,
  filtersOpen,
  activeFilterCount,
  onToggleFiltersOpen,
  showCvCards,
  onToggleShowCvCards,
  showLaneSummary,
  onToggleShowLaneSummary,
  showVariationBars,
  onToggleShowVariationBars,
  allLanesCollapsed,
  onToggleAllLanes,
  hasAnyDeepDive,
  onCollapseAllDeepDives,
  zoom,
  isFitMode,
  onChangeZoom,
  onRequestFitZoom,
  collapsed,
  onToggleCollapsed,
  mediaCount,
  changeCount,
  onExcelFileSelected,
  onJsonBackupImport,
  onExportPng,
  isExportingPng = false,
  columnWidthScale,
  onChangeColumnWidthScale,
  onExportZip,
  onExportXlsx,
  onExportEmptyTemplate,
  onExportSampleProject,
  onExportJson,
  onResetLocalChanges,
  darkMode,
  onToggleDarkMode,
  fontScale,
  onChangeFontScale,
  importErrorCount,
  importWarningCount,
  onOpenImportStatus,
}) => {
  const headerRef = useRef<HTMLElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const exportBtnRef = useRef<HTMLButtonElement>(null);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const settingsBtnRef = useRef<HTMLButtonElement>(null);
  const imageMenuRef = useRef<HTMLDivElement>(null);
  const imageBtnRef = useRef<HTMLButtonElement>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportMenuPos, setExportMenuPos] = useState<{ top: number; right: number } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsMenuPos, setSettingsMenuPos] = useState<{ top: number; right: number } | null>(
    null
  );
  const [imageMenuOpen, setImageMenuOpen] = useState(false);
  const [imageMenuPos, setImageMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [headerWidth, setHeaderWidth] = useState<number>(
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setHeaderWidth(el.clientWidth);
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(target) &&
        exportBtnRef.current &&
        !exportBtnRef.current.contains(target)
      ) {
        setExportOpen(false);
      }
      if (
        settingsMenuRef.current &&
        !settingsMenuRef.current.contains(target) &&
        settingsBtnRef.current &&
        !settingsBtnRef.current.contains(target)
      ) {
        setSettingsOpen(false);
      }
      if (
        imageMenuRef.current &&
        !imageMenuRef.current.contains(target) &&
        imageBtnRef.current &&
        !imageBtnRef.current.contains(target)
      ) {
        setImageMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportOpen(false);
        setSettingsOpen(false);
        setImageMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const toggleExportMenu = () => {
    setSettingsOpen(false);
    setImageMenuOpen(false);
    setExportOpen((prev) => {
      const next = !prev;
      if (next && exportBtnRef.current) {
        const rect = exportBtnRef.current.getBoundingClientRect();
        setExportMenuPos({
          top: rect.bottom + 6,
          right: Math.max(8, window.innerWidth - rect.right),
        });
      }
      return next;
    });
  };

  const toggleSettingsMenu = () => {
    setExportOpen(false);
    setImageMenuOpen(false);
    setSettingsOpen((prev) => {
      const next = !prev;
      if (next && settingsBtnRef.current) {
        const rect = settingsBtnRef.current.getBoundingClientRect();
        setSettingsMenuPos({
          top: rect.bottom + 6,
          right: Math.max(8, window.innerWidth - rect.right),
        });
      }
      return next;
    });
  };

  const toggleImageMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    setExportOpen(false);
    setSettingsOpen(false);
    const btn = e.currentTarget;
    imageBtnRef.current = btn;
    setImageMenuOpen((prev) => {
      const next = !prev;
      if (next) {
        const rect = btn.getBoundingClientRect();
        const menuW = 304;
        const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - menuW - 8));
        setImageMenuPos({
          top: rect.bottom + 6,
          left,
        });
      }
      return next;
    });
  };

  const IMAGE_EXPORT_ITEMS: { mode: ImageExportMode; title: string; subtitle: string }[] = [
    {
      mode: 'view-with-legend',
      title: tr(lang, 'Aktuelle Anzeige als Bild (mit Legende)', 'Export Current View as Image (with Legend)'),
      subtitle: tr(
        lang,
        'Bereinigte Darstellung inkl. passender ISEM-/SGE-Legende',
        'Clean visualization including matching ISEM/SGE legend'
      ),
    },
    {
      mode: 'view-without-legend',
      title: tr(lang, 'Aktuelle Anzeige als Bild (ohne Legende)', 'Export Current View as Image (no Legend)'),
      subtitle: tr(
        lang,
        'Bereinigte Darstellung ohne Schaltflächen- & UI-Symbole',
        'Clean visualization without toolbar buttons & UI icons'
      ),
    },
    {
      mode: 'legend-row',
      title: tr(lang, 'Legende als Bild (Zeile)', 'Export Legend as Image (Row)'),
      subtitle: tr(
        lang,
        `Alle sichtbaren ${colorMode === 'planning' ? 'ISEM' : 'SGE'}-Elemente in einer horizontalen Zeile`,
        `All visible ${colorMode === 'planning' ? 'ISEM' : 'SGE'} items in a single horizontal row`
      ),
    },
    {
      mode: 'legend-box',
      title: tr(lang, 'Legende als Bild (Kasten)', 'Export Legend as Image (Box)'),
      subtitle: tr(
        lang,
        `Kompakte, schmalere ${colorMode === 'planning' ? 'ISEM' : 'SGE'}-Box über mehrere Zeilen`,
        `Compact multi-row ${colorMode === 'planning' ? 'ISEM' : 'SGE'} legend box`
      ),
    },
  ];

  const isEditMode = appMode === 'edit';
  const isSwimlane = activeView === 'swimlane2d';

  const viewItems: { key: WorkspaceView; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    {
      key: 'swimlane2d',
      ...getViewLabels('swimlane2d', lang),
      icon: <GitBranch className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'board',
      ...getViewLabels('board', lang),
      icon: <LayoutGrid className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'matrix',
      ...getViewLabels('matrix', lang),
      icon: <BarChart3 className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'media',
      ...getViewLabels('media', lang),
      icon: <Camera className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'tables',
      ...getViewLabels('tables', lang),
      icon: <Table2 className="h-3.5 w-3.5 shrink-0" />,
    },
  ];

  const showDetailSwitcher =
    activeView === 'board' || activeView === 'swimlane2d' || activeView === 'matrix';
  const showPhotoToggle =
    detailLevel >= 1 && (activeView === 'swimlane2d' || activeView === 'board');
  const showMinimalColorsToggle =
    (activeView === 'swimlane2d' || activeView === 'board') && detailLevel === 0;
  const showKombiLinesToggle =
    activeView === 'swimlane2d' || activeView === 'matrix' || activeView === 'board';

  // 6-level priority-based responsive text reduction (measured via ResizeObserver on available width).
  // Text labels hide strictly in order 1 -> 6 BEFORE a horizontal scrollbar is needed:
  //   1. Export, Einstellungen, Import (and Fotos/Farben toggle text)
  //   2. Präsentation, Bearbeiten
  //   3. Duckomat
  //   4. Swimlane, Karten, Matrix, Fotos, Tabellen
  //   5. Alles, Fokus, Aus
  //   6. Ansichten 0–3 (0 · Minimal, 1 · Kompakt, 2 · Standard, 3 · Deep Dive)
  const showCollapsedExtraText = headerWidth >= 2500;
  const showUtilityText = collapsed ? headerWidth >= 2100 : headerWidth >= 1700;
  const showPhotoText = showUtilityText;
  const showModeText = collapsed ? headerWidth >= 1920 : headerWidth >= 1510;
  const showBrandText = collapsed ? headerWidth >= 1760 : headerWidth >= 1360;
  const showViewsText = collapsed ? headerWidth >= 1680 : headerWidth >= 1280;
  const showArrowsText = collapsed ? headerWidth >= 1440 : headerWidth >= 1040;
  const showDetailText = collapsed ? headerWidth >= 1320 : headerWidth >= 920;
  const isCompactZoom = collapsed && !showDetailText && headerWidth < 1200;

  const isAllArrowsActive = arrowMode === 'all' || arrowMode === 'causal' || arrowMode === 'flow';

  const FONT_STEPS: { id: FontScale; pct: string; label: string }[] = [
    { id: 'sm', pct: '88 %', label: tr(lang, 'Klein (88 %)', 'Small (88%)') },
    { id: 'md', pct: '100 %', label: tr(lang, 'Normal (100 %)', 'Normal (100%)') },
    { id: 'lg', pct: '114 %', label: tr(lang, 'Groß (114 %)', 'Large (114%)') },
    { id: 'xl', pct: '128 %', label: tr(lang, 'Sehr groß (128 %)', 'Very Large (128%)') },
    { id: '2xl', pct: '142 %', label: tr(lang, 'Extra groß (142 %)', 'Extra Large (142%)') },
    { id: '3xl', pct: '156 %', label: tr(lang, 'Maximal (156 %)', 'Maximum (156%)') },
  ];
  const fontIdx = Math.max(0, FONT_STEPS.findIndex((f) => f.id === fontScale));
  const currentFontLabel = FONT_STEPS[fontIdx]?.label ?? 'Normal (100%)';
  const showDirectPngButton = isSwimlane;

  /** Zoom widget: full (-, slider, %, +, Fit) or compact (-, %, +, icon-only Fit) once all menu texts are already collapsed */
  const renderZoomControl = (compactZoom = false) => (
    <div className="inline-flex h-6 shrink-0 items-center gap-0.5 rounded-md border border-slate-200 bg-white px-1 dark:border-slate-700 dark:bg-slate-800">
      <button
        type="button"
        onClick={() => onChangeZoom(Math.max(0.35, +(zoom - 0.1).toFixed(2)))}
        title={tr(lang, 'Verkleinern', 'Zoom out')}
        aria-label={tr(lang, 'Verkleinern', 'Zoom out')}
        className="rounded p-0.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
      >
        <ZoomOut className="h-3.5 w-3.5" />
      </button>
      {!compactZoom && (
        <input
          type="range"
          min={35}
          max={160}
          step={5}
          value={Math.round(zoom * 100)}
          onChange={(e) => onChangeZoom(Number(e.target.value) / 100)}
          aria-label={tr(lang, 'Zoomfaktor', 'Zoom factor')}
          className="h-1 w-20 shrink-0 cursor-pointer accent-blue-600"
        />
      )}
      <span className="w-8 shrink-0 text-center font-mono text-[10px] font-bold tabular-nums text-slate-700 dark:text-slate-200">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        onClick={() => onChangeZoom(Math.min(1.6, +(zoom + 0.1).toFixed(2)))}
        title={tr(lang, 'Vergrößern', 'Zoom in')}
        aria-label={tr(lang, 'Vergrößern', 'Zoom in')}
        className="rounded p-0.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
      >
        <ZoomIn className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onRequestFitZoom}
        title={tr(lang, 'An Bildschirmbreite anpassen (Fit-to-Screen)', 'Fit to screen width')}
        aria-label={tr(lang, 'An Bildschirmbreite anpassen (Fit)', 'Fit to screen width')}
        className={`inline-flex shrink-0 items-center gap-0.5 rounded py-0.5 text-[10px] font-semibold transition-colors ${
          compactZoom ? 'px-1' : 'px-1.5'
        } ${
          isFitMode
            ? 'bg-blue-600 text-white'
            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
        }`}
      >
        <Scan className="h-3 w-3 shrink-0" />
        {!compactZoom && <span>Fit</span>}
      </button>
    </div>
  );

  /** Compact "Alle Deep Dives einklappen" button placed directly left of Zoom */
  const renderCollapseDeepDivesButton = (compactMode: boolean) =>
    hasAnyDeepDive ? (
      <button
        type="button"
        onClick={onCollapseAllDeepDives}
        title={tr(
          lang,
          'Alle ausgeklappten Teilsystem-, TSE- und Karten-Deep-Dives wieder einklappen',
          'Collapse all expanded subsystem, SSE, and card deep dives'
        )}
        aria-label={tr(lang, 'Alle Deep Dives einklappen', 'Collapse all deep dives')}
        className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-indigo-300 bg-indigo-50 px-1.5 text-[10.5px] font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200 whitespace-nowrap"
      >
        <Minimize2 className="h-3 w-3 shrink-0" />
        {(!compactMode || showCollapsedExtraText) && (
          <span>{tr(lang, 'Deep Dives einklappen', 'Collapse Deep Dives')}</span>
        )}
      </button>
    ) : null;

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-30 w-full max-w-full border-b transition-colors ${
        isEditMode
          ? 'border-amber-300 bg-amber-50/45 dark:border-amber-800/80 dark:bg-slate-900'
          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      {/* ROW 1: Unified Single-Line Top Menu Bar — ALL items from Brand to Import/Collapse are equal peers in ONE flex row */}
      <div
        className={`flex w-full flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap px-2.5 ${
          collapsed ? 'py-1' : 'py-1.5'
        }`}
      >
          <button
            type="button"
            onClick={() => onChangeView('swimlane2d')}
            title={tr(lang, 'Duckomat SGE-Visualisierung – 2D-Swimlane', 'Duckomat SGE Visualization – 2D Swimlane')}
            className="flex shrink-0 items-center gap-1.5 text-left text-sm font-bold tracking-tight text-slate-900 transition-opacity hover:opacity-80 dark:text-slate-100"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-blue-600 dark:text-blue-400"
            >
              <rect x="2.5" y="3.5" width="7" height="5.5" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
              <rect x="14.5" y="3.5" width="7" height="5.5" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
              <rect x="14.5" y="15" width="7" height="5.5" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
              <path d="M9.5 6.25H14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M6 9V17.75H14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {showBrandText && <span>Duckomat</span>}
          </button>

          {/* A) Darstellungsart (View Switcher) */}
          <nav
            aria-label={tr(lang, 'Darstellungsart', 'View mode')}
            className="flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 dark:border-slate-700 dark:bg-slate-800/80"
          >
            {viewItems.map((item) => {
              const isActive = activeView === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onChangeView(item.key)}
                  title={item.label}
                  aria-label={item.label}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-white font-semibold text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {item.icon}
                  {showViewsText && <span>{item.shortLabel}</span>}
                  {item.key === 'media' && mediaCount > 0 && (
                    <span className="rounded-full bg-teal-100 px-1 font-mono text-[9px] font-bold text-teal-800 dark:bg-teal-900/70 dark:text-teal-200">
                      {mediaCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* B) Global Perspective Switcher: ISEM | SGE */}
          <div
            role="group"
            aria-label={tr(lang, 'Perspektive umschalten', 'Switch perspective')}
            title={tr(
              lang,
              'Zwischen ISEM (Planungskategorien) und SGE (Variationsarten CV / AV / PV) umschalten',
              'Switch between ISEM (planning categories) and SGE (variation types CV / AV / PV)'
            )}
            className="inline-flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
          >
            {(
              [
                { id: 'planning', label: 'ISEM' },
                { id: 'variation', label: 'SGE' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeColorMode(m.id)}
                aria-pressed={colorMode === m.id}
                className={`rounded-md px-1.5 py-0.5 font-bold transition-colors whitespace-nowrap ${
                  colorMode === m.id
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* C) Detailtiefe (0 – 3) */}
          {showDetailSwitcher && (
            <div
              role="group"
              aria-label={tr(lang, 'Detailtiefe', 'Detail level')}
              title={tr(lang, 'Detailtiefe umschalten (0 Minimal → 3 Deep Dive)', 'Switch detail level (0 Minimal → 3 Deep Dive)')}
              className="inline-flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
            >
              {(
                [
                  { level: 0, num: '0', text: getDetailLevelText(0, lang) },
                  { level: 1, num: '1', text: getDetailLevelText(1, lang) },
                  { level: 2, num: '2', text: getDetailLevelText(2, lang) },
                  { level: 3, num: '3', text: getDetailLevelText(3, lang) },
                ] as const
              ).map((d) => (
                <button
                  key={d.level}
                  type="button"
                  onClick={() => onChangeDetailLevel(d.level)}
                  aria-pressed={detailLevel === d.level}
                  title={`${d.num} · ${d.text}`}
                  className={`rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                    detailLevel === d.level
                      ? 'bg-slate-900 text-white dark:bg-blue-600'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <span>{d.num}</span>
                  {showDetailText && <span> · {d.text}</span>}
                </button>
              ))}
            </div>
          )}

          {/* D) Photos Toggle (Views 1-3) OR View 0 Matrix Colors Toggle */}
          {showPhotoToggle && (
            <button
              type="button"
              onClick={onToggleShowPhotos}
              aria-pressed={showPhotos}
              title={tr(lang, 'Verknüpfte Fotos in Kacheln/Karten ein- oder ausblenden', 'Show or hide linked photos in tiles/cards')}
              className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                showPhotos
                  ? 'border-teal-400 bg-teal-50 text-teal-800 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Camera className="h-3.5 w-3.5 shrink-0" />
              {showPhotoText && <span>{tr(lang, 'Fotos', 'Photos')}</span>}
            </button>
          )}
          {showMinimalColorsToggle && (
            <button
              type="button"
              onClick={onToggleShowMinimalColors}
              aria-pressed={showMinimalColors}
              title={
                showMinimalColors
                  ? tr(
                      lang,
                      'Matrix-Hintergrundfarben (ISEM/SGE) in Ansicht 0 ausblenden',
                      'Hide matrix background colors (ISEM/SGE) in View 0'
                    )
                  : tr(
                      lang,
                      'Matrix-Hintergrundfarben (ISEM/SGE) in Ansicht 0 einblenden',
                      'Show matrix background colors (ISEM/SGE) in View 0'
                    )
              }
              className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                showMinimalColors
                  ? 'border-indigo-400 bg-indigo-50 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Palette className="h-3.5 w-3.5 shrink-0" />
              {showPhotoText && <span>{tr(lang, 'Farben', 'Colors')}</span>}
            </button>
          )}

          {/* E) Arrow Mode Switcher directly right of Fotos: Alles | Fokus | Aus */}
          {isSwimlane && (
            <div
              role="group"
              aria-label={tr(lang, 'Pfeilmodus', 'Arrow mode')}
              title={tr(
                lang,
                'Pfeildarstellung umschalten: Alles, Fokus (Hover/Auswahl) oder Aus',
                'Switch arrow display: All, Focus (hover/selection), or Off'
              )}
              className="inline-flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
            >
              <button
                type="button"
                onClick={() => onChangeArrowMode('all')}
                aria-pressed={isAllArrowsActive}
                title={tr(
                  lang,
                  'Alles: alle Pfeile anzeigen (Entwicklungsfluss + Wirkbeziehungen)',
                  'All: show all arrows (development flow + causal relationships)'
                )}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                  isAllArrowsActive
                    ? 'bg-slate-900 text-white shadow-2xs dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Network className="h-3 w-3 shrink-0" />
                {showArrowsText && <span>{tr(lang, 'Alles', 'All')}</span>}
              </button>
              <button
                type="button"
                onClick={() => onChangeArrowMode('focus')}
                aria-pressed={arrowMode === 'focus'}
                title={tr(
                  lang,
                  'Fokus: Pfeile nur bei Hover oder Klick auf eine Kachel anzeigen',
                  'Focus: show arrows only on hover or tile click'
                )}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                  arrowMode === 'focus'
                    ? 'bg-slate-900 text-white shadow-2xs dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Crosshair className="h-3 w-3 shrink-0" />
                {showArrowsText && <span>{tr(lang, 'Fokus', 'Focus')}</span>}
              </button>
              <button
                type="button"
                onClick={() => onChangeArrowMode('off')}
                aria-pressed={arrowMode === 'off'}
                title={tr(lang, 'Aus: alle Pfeile ausblenden', 'Off: hide all arrows')}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                  arrowMode === 'off'
                    ? 'bg-slate-900 text-white shadow-2xs dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <EyeOff className="h-3 w-3 shrink-0" />
                {showArrowsText && <span>{tr(lang, 'Aus', 'Off')}</span>}
              </button>
            </div>
          )}

          {/* F) Collapsed Bar: Swimlane quick controls + View 0 PNG export (Settings are cleanly in Einstellungen dropdown) */}
          {collapsed && isSwimlane && (
            <>
              <div className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

              {/* Direkter Bildexport (4 Optionen) in Swimlanes */}
              {showDirectPngButton && (
                <button
                  type="button"
                  disabled={isExportingPng}
                  onClick={toggleImageMenu}
                  aria-expanded={imageMenuOpen}
                  title={tr(
                    lang,
                    'Bildexport-Optionen (Anzeige mit/ohne Legende, Legende als Zeile/Kasten)',
                    'Image export options (view with/without legend, legend as row/box)'
                  )}
                  aria-label={tr(lang, 'Bildexport-Optionen öffnen', 'Open image export options')}
                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-indigo-300 bg-indigo-50 px-1.5 text-[10.5px] font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200 whitespace-nowrap"
                >
                  {isExportingPng ? (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                  ) : (
                    <ImageDown className="h-3 w-3 shrink-0" />
                  )}
                  {showCollapsedExtraText && <span>{tr(lang, 'Bild (PNG)', 'Image (PNG)')}</span>}
                  <ChevronDown className="h-2.5 w-2.5 shrink-0 opacity-70" />
                </button>
              )}

              {/* Filter */}
              <button
                type="button"
                onClick={onToggleFiltersOpen}
                aria-pressed={filtersOpen}
                title={tr(
                  lang,
                  'Filterzeilen ein-/ausblenden (Pfeile & ISEM/SGE)',
                  'Show or hide filter rows (arrows & ISEM/SGE)'
                )}
                className={`relative inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                  filtersOpen || activeFilterCount > 0
                    ? 'border-blue-400 bg-blue-50 text-blue-800 dark:border-blue-600 dark:bg-blue-950/60 dark:text-blue-200'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Filter className="h-3 w-3 shrink-0" />
                {showCollapsedExtraText && <span>{tr(lang, 'Filter', 'Filters')}</span>}
                {activeFilterCount > 0 && (
                  <span className="rounded-full bg-blue-600 px-1 font-mono text-[8.5px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {/* Teilsystem-Zusammenfassung */}
              <button
                type="button"
                onClick={onToggleShowLaneSummary}
                aria-pressed={showLaneSummary}
                title={
                  showLaneSummary
                    ? tr(lang, 'Teilsystem-Zusammenfassung ausblenden', 'Hide subsystem summary')
                    : tr(lang, 'Teilsystem-Zusammenfassung anzeigen', 'Show subsystem summary')
                }
                className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                  showLaneSummary
                    ? 'border-slate-400 bg-slate-200/80 text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <ListChecks className="h-3 w-3 shrink-0" />
                {showCollapsedExtraText && <span>{tr(lang, 'Teilsystem-Zusammenfassung', 'Subsystem Summary')}</span>}
              </button>

              {/* Balkendiagramm */}
              <button
                type="button"
                onClick={onToggleShowVariationBars}
                aria-pressed={showVariationBars}
                title={
                  showVariationBars
                    ? tr(lang, 'Balkendiagramm ausblenden', 'Hide bar chart')
                    : tr(lang, 'Balkendiagramm anzeigen', 'Show bar chart')
                }
                className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                  showVariationBars
                    ? 'border-slate-400 bg-slate-200/80 text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <BarChart2 className="h-3 w-3 shrink-0" />
                {showCollapsedExtraText && <span>{tr(lang, 'Balkendiagramm', 'Bar Chart')}</span>}
              </button>

              {/* Alle Teilsysteme ein-/ausklappen */}
              <button
                type="button"
                onClick={onToggleAllLanes}
                title={
                  allLanesCollapsed
                    ? tr(lang, 'Alle Teilsysteme ausklappen', 'Expand all subsystems')
                    : tr(lang, 'Alle Teilsysteme einklappen', 'Collapse all subsystems')
                }
                className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 text-[10.5px] font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap"
              >
                {allLanesCollapsed ? (
                  <ChevronsUpDown className="h-3 w-3 shrink-0" />
                ) : (
                  <ChevronsDownUp className="h-3 w-3 shrink-0" />
                )}
                {showCollapsedExtraText && (
                  <span>
                    {allLanesCollapsed
                      ? tr(lang, 'Alle Teilsysteme auf', 'Expand All Subsystems')
                      : tr(lang, 'Alle Teilsysteme zu', 'Collapse All Subsystems')}
                  </span>
                )}
              </button>
            </>
          )}

        {/* Flexible spacer pushing right-hand items flush right within the same unified flex row */}
        <div className="min-w-1 flex-1" />

          {/* When collapsed: Deep Dives einklappen directly left of Zoom (compact once all texts are collapsed!) */}
          {collapsed && isSwimlane && (
            <>
              {renderCollapseDeepDivesButton(true)}
              {renderZoomControl(isCompactZoom)}
              <div className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
            </>
          )}

          {/* Global Mode Switcher */}
          <div
            role="group"
            aria-label={tr(lang, 'Globaler Modus', 'Global mode')}
            className={`inline-flex shrink-0 items-center rounded-lg border p-0.5 shadow-2xs ${
              isEditMode
                ? 'border-amber-400 bg-amber-100/80 dark:border-amber-600 dark:bg-amber-950/60'
                : 'border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={() => onChangeAppMode('presentation')}
              aria-pressed={!isEditMode}
              title={tr(lang, 'Präsentationsmodus (schreibgeschützt)', 'Presentation mode (read-only)')}
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                !isEditMode
                  ? 'bg-slate-900 text-white shadow-2xs dark:bg-blue-600'
                  : 'text-slate-700 hover:text-slate-950 dark:text-slate-300'
              }`}
            >
              <Eye className="h-3.5 w-3.5 shrink-0" />
              {showModeText && <span>{tr(lang, 'Präsentation', 'Presentation')}</span>}
            </button>
            <button
              type="button"
              onClick={() => onChangeAppMode('edit')}
              aria-pressed={isEditMode}
              title={tr(lang, 'Bearbeitungsmodus', 'Edit mode')}
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                isEditMode
                  ? 'bg-amber-500 text-slate-950 shadow-2xs'
                  : 'text-slate-700 hover:text-slate-950 dark:text-slate-300'
              }`}
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" />
              {showModeText && <span>{tr(lang, 'Bearbeiten', 'Edit')}</span>}
              {changeCount > 0 && (
                <span className="rounded-full bg-white/80 px-1 font-mono text-[9px] font-bold text-slate-900">
                  {changeCount}
                </span>
              )}
            </button>
          </div>

          {/* Compact DE / EN Language Switcher */}
          <button
            type="button"
            onClick={() => onChangeLang(lang === 'de' ? 'en' : 'de')}
            title={tr(lang, 'Sprache auf Englisch (EN) umstellen', 'Switch language to German (DE)')}
            aria-label={tr(lang, 'Sprache umschalten (DE/EN)', 'Switch language (DE/EN)')}
            className="inline-flex h-7 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-1.5 font-mono text-[10.5px] font-bold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            {lang.toUpperCase()}
          </button>

          {/* Export / Import Dropdown */}
          <div className="relative shrink-0">
            <button
              ref={exportBtnRef}
              type="button"
              onClick={toggleExportMenu}
              title={tr(lang, 'Export & Projektpaket', 'Export & Project Package')}
              aria-label="Export"
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-300 bg-white px-1.5 text-[11px] font-medium text-slate-900 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              {showUtilityText && <span>Export</span>}
              <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
            </button>

            {exportOpen && (
              <div
                ref={exportMenuRef}
                style={
                  exportMenuPos
                    ? { top: `${exportMenuPos.top}px`, right: `${exportMenuPos.right}px` }
                    : undefined
                }
                className="fixed z-50 w-76 rounded-xl border border-slate-200 bg-white p-1.5 text-left whitespace-normal shadow-xl dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {tr(lang, 'Bildexport (PNG)', 'Image Export (PNG)')}
                </div>
                {IMAGE_EXPORT_ITEMS.map((item) => (
                  <button
                    key={item.mode}
                    type="button"
                    disabled={isExportingPng}
                    onClick={() => {
                      setExportOpen(false);
                      onExportPng(item.mode);
                    }}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800"
                  >
                    <ImageDown className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                ))}
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {tr(lang, 'Daten & Projektpaket', 'Data & Project Package')}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onExportXlsx();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {tr(lang, 'Laufende .xlsx exportieren', 'Export Current .xlsx')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tr(
                        lang,
                        'Aktualisiertes SGE-Workbook (Gₙ/Eₙ,ₘ, CV/AV/PV, Referenzen)',
                        'Updated SGE workbook (Gₙ/Eₙ,ₘ, CV/AV/PV, references)'
                      )}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onExportEmptyTemplate();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {tr(lang, 'Leeres SGE-Excel-Template (.xlsx)', 'Empty SGE Excel Template (.xlsx)')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tr(
                        lang,
                        'Inkl. Anleitungsblatt zu Gₙ, Eₙ,ₘ, CV/AV/PV & Referenzen',
                        'Incl. guide sheet on Gₙ, Eₙ,ₘ, CV/AV/PV & references'
                      )}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onExportSampleProject();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {tr(lang, 'Duckomat-Beispielprojekt (.xlsx)', 'Duckomat Sample Project (.xlsx)')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tr(
                        lang,
                        'Vollständiger Beispieldatensatz im neuen SGE-Schema',
                        'Complete sample dataset in the SGE schema'
                      )}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onExportZip();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Archive className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {tr(lang, 'Projektpaket als ZIP (XLSX + media/)', 'Project Package as ZIP (XLSX + media/)')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tr(
                        lang,
                        `Inkl. ${mediaCount} Fotos direkt unter public/media/`,
                        `Incl. ${mediaCount} photos under public/media/`
                      )}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onExportJson();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <FileJson className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {tr(lang, 'Projektpaket (JSON + Bilder) exportieren', 'Export Project Package (JSON + Images)')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tr(
                        lang,
                        'Kompletter Stand inkl. aller Bilder & Änderungen',
                        'Full state including all images & edits'
                      )}
                    </div>
                  </div>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    jsonInputRef.current?.click();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <FolderUp className="h-4 w-4 shrink-0 text-slate-500" />
                  <span>{tr(lang, 'Projektpaket (JSON + Bilder) importieren...', 'Import Project Package (JSON + Images)...')}</span>
                </button>
                {changeCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      if (
                        window.confirm(
                          tr(
                            lang,
                            'Alle lokalen Bearbeitungen verwerfen und wieder aus der Original-Excel laden?',
                            'Discard all local edits and reload from the original Excel workbook?'
                          )
                        )
                      ) {
                        onResetLocalChanges();
                      }
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/50"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" />
                    <span>{tr(lang, 'Auf Original-Excel zurücksetzen', 'Reset to Original Excel')}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onJsonBackupImport(f);
              e.target.value = '';
            }}
          />

          {/* Einstellungen Dropdown (Gear Icon: Kennung/Laufnummer, Rand/Pop-up, Kombi-Linien, CV-Kacheln, Schriftgröße, Dark Mode, Excel-Importstatus) */}
          <div className="relative shrink-0">
            <button
              ref={settingsBtnRef}
              type="button"
              onClick={toggleSettingsMenu}
              aria-expanded={settingsOpen}
              title={tr(
                lang,
                'Einstellungen (Anzeige, Kombi-Linien, CV-Kacheln, Schriftgröße, Dark Mode, Importstatus)',
                'Settings (display, combined lines, CV tiles, font size, dark mode, import status)'
              )}
              aria-label={tr(lang, 'Einstellungen', 'Settings')}
              className={`relative inline-flex h-7 items-center gap-1 rounded-lg border px-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                settingsOpen
                  ? 'border-blue-500 bg-blue-50 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-100'
                  : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Settings className="h-3.5 w-3.5 shrink-0" />
              {showUtilityText && <span>{tr(lang, 'Einstellungen', 'Settings')}</span>}
              <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
              {importErrorCount > 0 && (
                <span
                  title={tr(lang, `${importErrorCount} Excel-Importfehler`, `${importErrorCount} Excel import errors`)}
                  className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-600 ring-2 ring-white dark:ring-slate-900"
                />
              )}
            </button>

            {settingsOpen && (
              <div
                ref={settingsMenuRef}
                style={
                  settingsMenuPos
                    ? { top: `${settingsMenuPos.top}px`, right: `${settingsMenuPos.right}px` }
                    : undefined
                }
                className="fixed z-50 w-80 rounded-xl border border-slate-200 bg-white p-2.5 text-left whitespace-normal shadow-xl dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5 dark:border-slate-800">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {tr(lang, 'Einstellungen', 'Settings')}
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  {/* 0) Sprache (DE / EN) */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {tr(lang, 'Sprache', 'Language')}
                    </span>
                    <div
                      role="group"
                      aria-label={tr(lang, 'Sprache wählen', 'Select language')}
                      className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
                    >
                      <button
                        type="button"
                        onClick={() => onChangeLang('de')}
                        aria-pressed={lang === 'de'}
                        className={`rounded-md px-2 py-0.5 font-mono font-bold transition-colors ${
                          lang === 'de'
                            ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                        }`}
                      >
                        DE
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeLang('en')}
                        aria-pressed={lang === 'en'}
                        className={`rounded-md px-2 py-0.5 font-mono font-bold transition-colors ${
                          lang === 'en'
                            ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                        }`}
                      >
                        EN
                      </button>
                    </div>
                  </div>
                  {/* 1) Kennung / Laufnummer */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {tr(lang, 'Kachel-Beschriftung', 'Tile Label')}
                    </span>
                    <div
                      role="group"
                      aria-label={tr(lang, 'Anzeigeformat Kennung oder Laufnummer', 'Display format ID or sequence number')}
                      className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
                    >
                      <button
                        type="button"
                        onClick={() => onChangeLabelMode('kennung')}
                        aria-pressed={labelMode === 'kennung'}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition-colors ${
                          labelMode === 'kennung'
                            ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                        }`}
                      >
                        <Tag className="h-3 w-3 shrink-0" />
                        <span>{tr(lang, 'Kennung', 'Code')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeLabelMode('laufnummer')}
                        aria-pressed={labelMode === 'laufnummer'}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition-colors ${
                          labelMode === 'laufnummer'
                            ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                        }`}
                      >
                        <Hash className="h-3 w-3 shrink-0" />
                        <span>{tr(lang, 'Laufnr.', 'Seq #')}</span>
                      </button>
                    </div>
                  </div>

                  {/* 2) Rand / Pop-up */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {tr(lang, 'Detailansicht', 'Detail View')}
                    </span>
                    <div
                      role="group"
                      aria-label={tr(lang, 'Standard-Öffnungsmodus für Detailinfos', 'Default detail view mode')}
                      className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
                    >
                      <button
                        type="button"
                        onClick={() => onChangeDefaultDrawerMode('sidebar')}
                        aria-pressed={defaultDrawerMode === 'sidebar'}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition-colors ${
                          defaultDrawerMode === 'sidebar'
                            ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                        }`}
                      >
                        <PanelRight className="h-3 w-3 shrink-0" />
                        <span>{tr(lang, 'Rand', 'Sidebar')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeDefaultDrawerMode('popup')}
                        aria-pressed={defaultDrawerMode === 'popup'}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition-colors ${
                          defaultDrawerMode === 'popup'
                            ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                        }`}
                      >
                        <Maximize2 className="h-3 w-3 shrink-0" />
                        <span>{tr(lang, 'Pop-up', 'Pop-up')}</span>
                      </button>
                    </div>
                  </div>

                  {/* 2b) Fokus-Kacheln bei Klick: Immer Detail (3/2) vs. Ansichtsstufe (0–3) */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-medium text-slate-700 dark:text-slate-200"
                      title={tr(
                        lang,
                        'Steuert die Detailtiefe der Kacheln im Fokus-Netzwerk links neben dem Detailfenster',
                        'Controls tile detail depth in the focus network beside the detail drawer'
                      )}
                    >
                      {tr(lang, 'Fokus-Kacheln', 'Focus Tiles')}
                    </span>
                    <div
                      role="group"
                      aria-label={tr(lang, 'Detailtiefe der Fokus-Kacheln', 'Focus tile detail behavior')}
                      className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
                    >
                      <button
                        type="button"
                        onClick={() => onChangeFocusDetailMode('fixed')}
                        aria-pressed={focusDetailMode === 'fixed'}
                        title={tr(
                          lang,
                          'Immer wie bisher: Hauptkachel Stufe 3, verbundene Kacheln Stufe 2',
                          'Always detailed: main tile Level 3, connected tiles Level 2'
                        )}
                        className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                          focusDetailMode === 'fixed'
                            ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {tr(lang, 'Immer Detail', 'Always Detail')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeFocusDetailMode('adaptive')}
                        aria-pressed={focusDetailMode === 'adaptive'}
                        title={tr(
                          lang,
                          'Passt sich der Ansichtsstufe an (Stufe 0 & 1 → Kompakt, 2 → Standard, 3 → Deep Dive)',
                          'Adapts to active view level (Level 0 & 1 → Compact, 2 → Standard, 3 → Deep Dive)'
                        )}
                        className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                          focusDetailMode === 'adaptive'
                            ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {tr(lang, 'Wie Ansicht', 'Match Level')}
                      </button>
                    </div>
                  </div>

                  {/* 3) Kombi-Linien */}
                  {showKombiLinesToggle && (
                    <button
                      type="button"
                      onClick={onToggleShowKombiLines}
                      aria-pressed={showKombiLines}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                        <GitCommitVertical className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                        <span>{tr(lang, 'Kombi-Linien', 'Combined Lines')}</span>
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          showKombiLines
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {showKombiLines ? tr(lang, 'An', 'On') : tr(lang, 'Aus', 'Off')}
                      </span>
                    </button>
                  )}

                  {/* 4) CV-Kacheln */}
                  <button
                    type="button"
                    onClick={onToggleShowCvCards}
                    aria-pressed={showCvCards}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                      <Layers className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      <span>{tr(lang, 'CV-Kacheln (Carryover)', 'CV Tiles (Carryover)')}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        showCvCards
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {showCvCards ? tr(lang, 'An', 'On') : tr(lang, 'Aus', 'Off')}
                    </span>
                  </button>

                  {/* 5) Schriftgröße (erweiterte Skala bis 156 %) */}
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {tr(lang, 'Schriftgröße', 'Font Size')}
                      </span>
                      <span className="font-mono text-[10.5px] font-bold text-blue-700 dark:text-blue-300">
                        {currentFontLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {FONT_STEPS.map((step) => (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => onChangeFontScale(step.id)}
                          aria-pressed={fontScale === step.id}
                          title={step.label}
                          className={`rounded-md border px-1 py-1 font-mono text-[10px] font-bold transition-colors ${
                            fontScale === step.id
                              ? 'border-blue-600 bg-blue-600 text-white shadow-2xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {step.pct.replace(' ', '')}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 5b) Spaltenbreite aller Inhaltsspalten (50 % – 120 %) */}
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {tr(lang, 'Spaltenbreite', 'Column Width')}
                      </span>
                      <span className="font-mono text-[10.5px] font-bold text-blue-700 dark:text-blue-300">
                        {Math.round(columnWidthScale * 100)} %
                      </span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={120}
                      step={5}
                      value={Math.round(columnWidthScale * 100)}
                      onChange={(e) => onChangeColumnWidthScale(Number(e.target.value) / 100)}
                      aria-label={tr(lang, 'Breite der Inhaltsspalten', 'Content column width')}
                      className="h-1.5 w-full cursor-pointer accent-blue-600"
                    />
                    <div className="mt-1.5 grid grid-cols-4 gap-1">
                      {[0.5, 0.75, 1.0, 1.2].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => onChangeColumnWidthScale(preset)}
                          aria-pressed={Math.abs(columnWidthScale - preset) < 0.01}
                          className={`rounded-md border px-1 py-0.5 font-mono text-[10px] font-bold transition-colors ${
                            Math.abs(columnWidthScale - preset) < 0.01
                              ? 'border-blue-600 bg-blue-600 text-white shadow-2xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {Math.round(preset * 100)}%
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 6) Dark Mode */}
                  <button
                    type="button"
                    onClick={onToggleDarkMode}
                    aria-pressed={darkMode}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                      {darkMode ? (
                        <Sun className="h-3.5 w-3.5 text-amber-500" />
                      ) : (
                        <Moon className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                      )}
                      <span>Dark Mode</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        darkMode
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {darkMode ? tr(lang, 'An', 'On') : tr(lang, 'Aus', 'Off')}
                    </span>
                  </button>

                  <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                    {/* 7) Excel-Importstatus jederzeit wieder öffnen */}
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        onOpenImportStatus();
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{tr(lang, 'Excel-Importstatus', 'Excel Import Status')}</span>
                      </span>
                      {importErrorCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-700 dark:bg-red-950/70 dark:text-red-300">
                          <AlertCircle className="h-3 w-3" />
                          {importErrorCount} {tr(lang, 'Fehler', 'Errors')}
                        </span>
                      ) : importWarningCount > 0 ? (
                        <span className="rounded-full bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                          {importWarningCount} {tr(lang, 'Hinweise', 'Warnings')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          {tr(lang, '0 Fehler', '0 Errors')}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onExcelFileSelected(f);
              e.target.value = '';
            }}
          />
          {/* Import Button: unobtrusive Standard Black on White (inverted from dark fill) */}
          <button
            type="button"
            onClick={() => excelInputRef.current?.click()}
            title={tr(lang, 'Excel-Datenbank (.xlsx) importieren', 'Import Excel workbook (.xlsx)')}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-900 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            {showUtilityText && <span>Import</span>}
          </button>

          {/* Collapse/Expand Menu Bar */}
          <button
            type="button"
            onClick={onToggleCollapsed}
            title={
              collapsed
                ? tr(lang, 'Menüband vollständig ausklappen', 'Expand full menu bar')
                : tr(lang, 'Menüband als kompakte Einzeilen-Leiste einklappen', 'Collapse menu bar to single line')
            }
            aria-label={
              collapsed
                ? tr(lang, 'Menüband ausklappen', 'Expand menu bar')
                : tr(lang, 'Menüband einklappen', 'Collapse menu bar')
            }
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
      </div>

      {/* ROW 2 (Expanded Menu Bar): Clean Swimlane workspace controls + dedicated PNG button in View 0 */}
      {!collapsed && isSwimlane && (
        <div className="flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto border-t border-slate-200/80 bg-slate-50/70 px-2.5 py-1 text-[10.5px] whitespace-nowrap dark:border-slate-800 dark:bg-slate-900/80">
          {/* Dedicated 4-option PNG Export button in all Swimlane views */}
          {showDirectPngButton && (
            <>
              <button
                type="button"
                disabled={isExportingPng}
                onClick={toggleImageMenu}
                aria-expanded={imageMenuOpen}
                title={tr(
                  lang,
                  'Bildexport-Optionen (Anzeige mit/ohne Legende, Legende als Zeile/Kasten)',
                  'Image export options (view with/without legend, legend as row/box)'
                )}
                className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-indigo-300 bg-indigo-50 px-2 font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-900/60 whitespace-nowrap"
              >
                {isExportingPng ? (
                  <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                ) : (
                  <ImageDown className="h-3 w-3 shrink-0" />
                )}
                <span>{tr(lang, 'Bild (PNG)', 'Image (PNG)')}</span>
                <ChevronDown className="h-3 w-3 shrink-0 opacity-70" />
              </button>
              <div className="h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
            </>
          )}

          {/* Filter */}
          <button
            type="button"
            onClick={onToggleFiltersOpen}
            aria-pressed={filtersOpen}
            title={tr(
              lang,
              'Filterzeilen (Pfeilfilter & ISEM/SGE-Kategorien) ein- oder ausblenden',
              'Show or hide filter rows (arrow filters & ISEM/SGE categories)'
            )}
            className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 font-semibold transition-colors whitespace-nowrap ${
              filtersOpen || activeFilterCount > 0
                ? 'border-blue-400 bg-blue-50 text-blue-800 dark:border-blue-600 dark:bg-blue-950/60 dark:text-blue-200'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Filter className="h-3 w-3 shrink-0" />
            <span>{tr(lang, 'Filter', 'Filters')}</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-blue-600 px-1.5 font-mono text-[9px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Teilsystem-Zusammenfassung */}
          <button
            type="button"
            onClick={onToggleShowLaneSummary}
            aria-pressed={showLaneSummary}
            title={tr(
              lang,
              'Teilsystem-Zusammenfassungen direkt in der Teilsystem-Überschriftszeile ein- oder ausblenden',
              'Show or hide subsystem summaries in subsystem headers'
            )}
            className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 font-semibold transition-colors whitespace-nowrap ${
              showLaneSummary
                ? 'border-slate-400 bg-slate-200/80 text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <ListChecks className="h-3 w-3 shrink-0" />
            <span>{tr(lang, 'Teilsystem-Zusammenfassung', 'Subsystem Summary')}</span>
          </button>

          {/* Balkendiagramm */}
          <button
            type="button"
            onClick={onToggleShowVariationBars}
            aria-pressed={showVariationBars}
            title={tr(
              lang,
              'Gestapelte Variations-Balkendiagramme ein- oder ausblenden',
              'Show or hide stacked variation bar charts'
            )}
            className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 font-semibold transition-colors whitespace-nowrap ${
              showVariationBars
                ? 'border-slate-400 bg-slate-200/80 text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <BarChart2 className="h-3 w-3 shrink-0" />
            <span>{tr(lang, 'Balkendiagramm', 'Bar Chart')}</span>
          </button>

          {/* Alle Teilsysteme ein-/ausklappen */}
          <button
            type="button"
            onClick={onToggleAllLanes}
            title={
              allLanesCollapsed
                ? tr(lang, 'Alle Teilsysteme ausklappen', 'Expand all subsystems')
                : tr(lang, 'Alle Teilsysteme einklappen', 'Collapse all subsystems')
            }
            className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            {allLanesCollapsed ? (
              <ChevronsUpDown className="h-3 w-3 shrink-0" />
            ) : (
              <ChevronsDownUp className="h-3 w-3 shrink-0" />
            )}
            <span>
              {allLanesCollapsed
                ? tr(lang, 'Alle Teilsysteme ausklappen', 'Expand All Subsystems')
                : tr(lang, 'Alle Teilsysteme einklappen', 'Collapse All Subsystems')}
            </span>
          </button>

          {/* Right-aligned: [Alle Deep Dives einklappen] directly left of Zoom Controls */}
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {renderCollapseDeepDivesButton(false)}
            {renderZoomControl()}
          </div>
        </div>
      )}

      {/* Subtle Edit Mode Banner Strip (hidden when menu bar is collapsed) */}
      {isEditMode && !collapsed && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 bg-amber-50 px-4 py-1 text-[11px] text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2 font-medium">
            <Pencil className="h-3 w-3 shrink-0" />
            <span>
              <strong>{tr(lang, 'Bearbeitungsmodus aktiv:', 'Edit mode active:')}</strong>{' '}
              {tr(
                lang,
                'Alle Texte, Farbcodes, Pfeile, Ursachen, Learnings & Fotos können direkt bearbeitet, hinzugefügt oder gelöscht werden (automatisch lokal in IndexedDB gesichert).',
                'All texts, color codes, arrows, causes, learnings & photos can be edited, added, or deleted directly (auto-saved locally in IndexedDB).'
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onChangeAppMode('presentation')}
            className="rounded border border-amber-400 bg-white px-2 py-0.5 text-[10px] font-bold text-amber-950 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
          >
            {tr(lang, 'Zurück zur Präsentation', 'Back to Presentation')}
          </button>
        </div>
      )}
      {/* Floating 4-option Image Export Popover (opened from Swimlane toolbar in expanded or collapsed mode) */}
      {imageMenuOpen && (
        <div
          ref={imageMenuRef}
          style={
            imageMenuPos
              ? { top: `${imageMenuPos.top}px`, left: `${imageMenuPos.left}px` }
              : undefined
          }
          className="fixed z-50 w-76 rounded-xl border border-slate-200 bg-white p-1.5 text-left whitespace-normal shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {tr(lang, 'Bildexport', 'Image Export')} ({colorMode === 'planning' ? 'ISEM' : 'SGE'})
          </div>
          {IMAGE_EXPORT_ITEMS.map((item) => (
            <button
              key={item.mode}
              type="button"
              disabled={isExportingPng}
              onClick={() => {
                setImageMenuOpen(false);
                onExportPng(item.mode);
              }}
              className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800"
            >
              <ImageDown className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {item.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </header>
  );
};
