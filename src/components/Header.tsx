import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BarChart2,
  BarChart3,
  Camera,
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
  FontScale,
  LabelDisplayMode,
  WorkspaceView,
} from '../types/sge';

interface HeaderProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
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
  onExportPng: () => void;
  isExportingPng?: boolean;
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
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onChangeView,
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
}) => {
  const headerRef = useRef<HTMLElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const exportBtnRef = useRef<HTMLButtonElement>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportMenuPos, setExportMenuPos] = useState<{ top: number; right: number } | null>(null);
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
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const toggleExportMenu = () => {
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

  const isEditMode = appMode === 'edit';
  const isSwimlane = activeView === 'swimlane2d';

  const viewItems: { key: WorkspaceView; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    {
      key: 'swimlane2d',
      label: '2D-Swimlane',
      shortLabel: 'Swimlane',
      icon: <GitBranch className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'board',
      label: 'SGE-Karten',
      shortLabel: 'Karten',
      icon: <LayoutGrid className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'matrix',
      label: 'Matrix & Kennzahlen',
      shortLabel: 'Matrix',
      icon: <BarChart3 className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'media',
      label: 'Fotos',
      shortLabel: 'Fotos',
      icon: <Camera className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      key: 'tables',
      label: 'Tabellen',
      shortLabel: 'Tabellen',
      icon: <Table2 className="h-3.5 w-3.5 shrink-0" />,
    },
  ];

  const showDetailSwitcher =
    activeView === 'board' || activeView === 'swimlane2d' || activeView === 'matrix';
  const showPhotoToggle =
    (activeView === 'swimlane2d' || activeView === 'board') && detailLevel >= 1;
  const showMinimalColorsToggle =
    (activeView === 'swimlane2d' || activeView === 'board') && detailLevel === 0;
  const showKombiLinesToggle =
    activeView === 'swimlane2d' || activeView === 'matrix' || activeView === 'board';

  // Priority-based responsive text reduction (measured via ResizeObserver on available width, NEVER wraps):
  // In collapsed single-row mode, labels collapse strictly in order:
  //   (Extras/Right first) -> Step 1: Group 3 (Views) -> Step 2: Group 2 (Arrow Mode)
  //   -> Step 3: Group 1 (Detail Levels, LAST text!) -> Step 4: Compact Zoom (remove slider + "Fit" word)
  const showCollapsedExtraText = headerWidth >= 2620;
  const showPrimaryText = collapsed ? headerWidth >= 2120 : headerWidth >= 1240;
  const showPhotoText = collapsed ? headerWidth >= 1900 : headerWidth >= 1520;
  const showBrandText = collapsed ? headerWidth >= 1840 : headerWidth >= 1100;
  const showGroup3ViewsText = collapsed ? headerWidth >= 1780 : headerWidth >= 1220;
  const showGroup2ArrowsText = collapsed ? headerWidth >= 1560 : headerWidth >= 1140;
  const showGroup1DetailText = collapsed ? headerWidth >= 1460 : headerWidth >= 1460;
  const isCompactZoom = collapsed && !showGroup1DetailText && headerWidth < 1300;

  const isAllArrowsActive = arrowMode === 'all' || arrowMode === 'causal' || arrowMode === 'flow';

  const FONT_STEPS: { id: FontScale; label: string }[] = [
    { id: 'sm', label: 'Klein (88 %)' },
    { id: 'md', label: 'Normal (100 %)' },
    { id: 'lg', label: 'Groß (114 %)' },
    { id: 'xl', label: 'Sehr groß (128 %)' },
  ];
  const fontIdx = Math.max(0, FONT_STEPS.findIndex((f) => f.id === fontScale));
  const currentFontLabel = FONT_STEPS[fontIdx]?.label ?? 'Normal (100 %)';

  /** Compact tile font-size switcher (A- / A / A+, persisted in localStorage) */
  const renderFontSizeControl = () => (
    <div
      role="group"
      aria-label="Kachel-Schriftgröße"
      title={`Kachel-Schriftgröße: ${currentFontLabel}`}
      className="inline-flex h-7 shrink-0 items-center rounded-lg border border-slate-300 bg-white p-0.5 text-[10.5px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
    >
      <button
        type="button"
        disabled={fontIdx <= 0}
        onClick={() => onChangeFontScale(FONT_STEPS[Math.max(0, fontIdx - 1)].id)}
        title="Schriftgröße verkleinern"
        aria-label="Schriftgröße verkleinern"
        className="rounded px-1 py-0.5 leading-none transition-colors hover:bg-slate-100 disabled:opacity-35 dark:hover:bg-slate-700"
      >
        A-
      </button>
      <button
        type="button"
        onClick={() => onChangeFontScale('md')}
        title={`Aktuell: ${currentFontLabel} – Klicken zum Zurücksetzen auf Normal`}
        aria-label={`Schriftgröße zurücksetzen (${currentFontLabel})`}
        className={`rounded px-1 py-0.5 leading-none transition-colors ${
          fontScale !== 'md'
            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
            : 'text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-700'
        }`}
      >
        A
      </button>
      <button
        type="button"
        disabled={fontIdx >= FONT_STEPS.length - 1}
        onClick={() =>
          onChangeFontScale(FONT_STEPS[Math.min(FONT_STEPS.length - 1, fontIdx + 1)].id)
        }
        title="Schriftgröße vergrößern"
        aria-label="Schriftgröße vergrößern"
        className="rounded px-1 py-0.5 leading-none transition-colors hover:bg-slate-100 disabled:opacity-35 dark:hover:bg-slate-700"
      >
        A+
      </button>
    </div>
  );

  /** Zoom widget: full (-, slider, %, +, Fit) or compact (-, %, +, icon-only Fit) once all menu texts are already collapsed */
  const renderZoomControl = (compactZoom = false) => (
    <div className="inline-flex h-6 shrink-0 items-center gap-0.5 rounded-md border border-slate-200 bg-white px-1 dark:border-slate-700 dark:bg-slate-800">
      <button
        type="button"
        onClick={() => onChangeZoom(Math.max(0.35, +(zoom - 0.1).toFixed(2)))}
        title="Verkleinern"
        aria-label="Verkleinern"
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
          aria-label="Zoomfaktor"
          className="h-1 w-20 shrink-0 cursor-pointer accent-blue-600"
        />
      )}
      <span className="w-8 shrink-0 text-center font-mono text-[10px] font-bold tabular-nums text-slate-700 dark:text-slate-200">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        onClick={() => onChangeZoom(Math.min(1.6, +(zoom + 0.1).toFixed(2)))}
        title="Vergrößern"
        aria-label="Vergrößern"
        className="rounded p-0.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
      >
        <ZoomIn className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onRequestFitZoom}
        title="An Bildschirmbreite anpassen (Fit-to-Screen)"
        aria-label="An Bildschirmbreite anpassen (Fit)"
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
        title="Alle ausgeklappten Spuren-, RSE- und Karten-Deep-Dives wieder einklappen"
        aria-label="Alle Deep Dives einklappen"
        className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-indigo-300 bg-indigo-50 px-1.5 text-[10.5px] font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200 whitespace-nowrap"
      >
        <Minimize2 className="h-3 w-3 shrink-0" />
        {(!compactMode || showCollapsedExtraText) && <span>Deep Dives einklappen</span>}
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
      {/* ROW 1: Strictly Single-Line Top Menu Bar (NEVER wraps; when collapsed, left & right live in ONE unified row so Zoom & right controls behave identically to left!) */}
      <div
        className={`flex w-full flex-nowrap items-center whitespace-nowrap px-2.5 ${
          collapsed
            ? 'gap-1 overflow-x-auto py-1'
            : 'justify-between gap-1.5 py-1.5'
        }`}
      >
        {/* Left Zone: Brand + View Tabs + Perspective + Detail + Fotos + Arrow Mode [+ ALL Row 2 controls when collapsed] */}
        <div
          className={`flex flex-nowrap items-center gap-1 ${
            collapsed ? 'shrink-0' : 'min-w-0 flex-1 overflow-x-auto'
          }`}
        >
          <button
            type="button"
            onClick={() => onChangeView('swimlane2d')}
            title="Duckomat SGE-Visualisierung – 2D-Swimlane"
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
            aria-label="Darstellungsart"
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
                  {showGroup3ViewsText && <span>{item.shortLabel}</span>}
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
            aria-label="Perspektive umschalten"
            title="Zwischen ISEM (Planungskategorien) und SGE (Variationsarten CV / AV / PV) umschalten"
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
              aria-label="Detailtiefe"
              title="Detailtiefe umschalten (0 Minimal → 3 Deep Dive)"
              className="inline-flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
            >
              {(
                [
                  { level: 0, num: '0', text: 'Minimal' },
                  { level: 1, num: '1', text: 'Kompakt' },
                  { level: 2, num: '2', text: 'Standard' },
                  { level: 3, num: '3', text: 'Deep Dive' },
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
                  {showGroup1DetailText && <span> · {d.text}</span>}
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
              title="Verknüpfte Fotos in Kacheln/Karten ein- oder ausblenden"
              className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                showPhotos
                  ? 'border-teal-400 bg-teal-50 text-teal-800 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Camera className="h-3.5 w-3.5 shrink-0" />
              {showPhotoText && <span>Fotos</span>}
            </button>
          )}
          {showMinimalColorsToggle && (
            <button
              type="button"
              onClick={onToggleShowMinimalColors}
              aria-pressed={showMinimalColors}
              title={
                showMinimalColors
                  ? 'Matrix-Hintergrundfarben (ISEM/SGE) in Ansicht 0 ausblenden'
                  : 'Matrix-Hintergrundfarben (ISEM/SGE) in Ansicht 0 einblenden'
              }
              className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                showMinimalColors
                  ? 'border-indigo-400 bg-indigo-50 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Palette className="h-3.5 w-3.5 shrink-0" />
              {showPhotoText && <span>Farben</span>}
            </button>
          )}

          {/* E) Arrow Mode Switcher directly right of Fotos: Alles | Fokus | Aus */}
          {isSwimlane && (
            <div
              role="group"
              aria-label="Pfeilmodus"
              title="Pfeildarstellung umschalten: Alles, Fokus (Hover/Auswahl) oder Aus"
              className="inline-flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
            >
              <button
                type="button"
                onClick={() => onChangeArrowMode('all')}
                aria-pressed={isAllArrowsActive}
                title="Alles: alle Pfeile anzeigen (Entwicklungsfluss + Wirkbeziehungen)"
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                  isAllArrowsActive
                    ? 'bg-slate-900 text-white shadow-2xs dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Network className="h-3 w-3 shrink-0" />
                {showGroup2ArrowsText && <span>Alles</span>}
              </button>
              <button
                type="button"
                onClick={() => onChangeArrowMode('focus')}
                aria-pressed={arrowMode === 'focus'}
                title="Fokus: Pfeile nur bei Hover oder Klick auf eine Kachel anzeigen"
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                  arrowMode === 'focus'
                    ? 'bg-slate-900 text-white shadow-2xs dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Crosshair className="h-3 w-3 shrink-0" />
                {showGroup2ArrowsText && <span>Fokus</span>}
              </button>
              <button
                type="button"
                onClick={() => onChangeArrowMode('off')}
                aria-pressed={arrowMode === 'off'}
                title="Aus: alle Pfeile ausblenden"
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                  arrowMode === 'off'
                    ? 'bg-slate-900 text-white shadow-2xs dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <EyeOff className="h-3 w-3 shrink-0" />
                {showGroup2ArrowsText && <span>Aus</span>}
              </button>
            </div>
          )}

          {/* F) Collapsed Bar: ALL Row 2 controls with icons + responsive labels (never wraps) */}
          {collapsed && (
            <>
              <div className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

              {/* Kennung / Laufnummer */}
              <div
                role="group"
                aria-label="Anzeigeformat Kennung oder Laufnummer"
                className="inline-flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
              >
                <button
                  type="button"
                  onClick={() => onChangeLabelMode('kennung')}
                  aria-pressed={labelMode === 'kennung'}
                  title="SGE-Kennung anzeigen (z. B. E₂,₁^3.1)"
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                    labelMode === 'kennung'
                      ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  <Tag className="h-3 w-3 shrink-0" />
                  {showCollapsedExtraText && <span>Kennung</span>}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLabelMode('laufnummer')}
                  aria-pressed={labelMode === 'laufnummer'}
                  title="Spaltenweise Laufnummer anzeigen (1, 2, 3...)"
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                    labelMode === 'laufnummer'
                      ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  <Hash className="h-3 w-3 shrink-0" />
                  {showCollapsedExtraText && <span>Laufnummer</span>}
                </button>
              </div>

              {/* Rand / Pop-up */}
              <div
                role="group"
                aria-label="Standard-Öffnungsmodus für Detailinfos"
                className="inline-flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
              >
                <button
                  type="button"
                  onClick={() => onChangeDefaultDrawerMode('sidebar')}
                  aria-pressed={defaultDrawerMode === 'sidebar'}
                  title="Details am rechten Rand öffnen"
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                    defaultDrawerMode === 'sidebar'
                      ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  <PanelRight className="h-3 w-3 shrink-0" />
                  {showCollapsedExtraText && <span>Rand</span>}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDefaultDrawerMode('popup')}
                  aria-pressed={defaultDrawerMode === 'popup'}
                  title="Details als Fast-Vollbild-Pop-up öffnen"
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                    defaultDrawerMode === 'popup'
                      ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  <Maximize2 className="h-3 w-3 shrink-0" />
                  {showCollapsedExtraText && <span>Pop-up</span>}
                </button>
              </div>

              {/* Optionale senkrechte gestrichelte KOMBI-Linien (in jeder Ansicht verfügbar) */}
              {showKombiLinesToggle && (
                <button
                  type="button"
                  onClick={onToggleShowKombiLines}
                  aria-pressed={showKombiLines}
                  title={
                    showKombiLines
                      ? 'Senkrechte gestrichelte KOMBI-Verbindungslinien ausblenden'
                      : 'Senkrechte gestrichelte KOMBI-Verbindungslinien mit Ansatz-Markierung einblenden'
                  }
                  className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                    showKombiLines
                      ? 'border-teal-500 bg-teal-50 text-teal-800 dark:border-teal-600 dark:bg-teal-950/60 dark:text-teal-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <GitCommitVertical className="h-3 w-3 shrink-0" />
                  {showCollapsedExtraText && <span>Kombi-Linien</span>}
                </button>
              )}

              {/* Direkter Bildexport (PNG ohne UI-Symbole) */}
              <button
                type="button"
                disabled={isExportingPng}
                onClick={onExportPng}
                title="Aktuelle Visualisierung als sauberes PNG-Bild ohne Schaltflächen-Symbole exportieren"
                aria-label="Als Bild (PNG) exportieren"
                className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 text-[10.5px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
              >
                {isExportingPng ? (
                  <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                ) : (
                  <ImageDown className="h-3 w-3 shrink-0" />
                )}
                {showCollapsedExtraText && <span>PNG</span>}
              </button>

              {isSwimlane && (
                <>
                  {/* Filter */}
                  <button
                    type="button"
                    onClick={onToggleFiltersOpen}
                    aria-pressed={filtersOpen}
                    title="Filterzeilen ein-/ausblenden (Pfeile & ISEM/SGE)"
                    className={`relative inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                      filtersOpen || activeFilterCount > 0
                        ? 'border-blue-400 bg-blue-50 text-blue-800 dark:border-blue-600 dark:bg-blue-950/60 dark:text-blue-200'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Filter className="h-3 w-3 shrink-0" />
                    {showCollapsedExtraText && <span>Filter</span>}
                    {activeFilterCount > 0 && (
                      <span className="rounded-full bg-blue-600 px-1 font-mono text-[8.5px] font-bold text-white">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>

                  {/* CV-Kacheln */}
                  <button
                    type="button"
                    onClick={onToggleShowCvCards}
                    aria-pressed={showCvCards}
                    title={showCvCards ? 'CV-Kacheln ausblenden' : 'CV-Kacheln anzeigen'}
                    className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                      showCvCards
                        ? 'border-blue-400 bg-blue-50 text-blue-800 dark:border-blue-600 dark:bg-blue-950/60 dark:text-blue-200'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Layers className="h-3 w-3 shrink-0" />
                    {showCollapsedExtraText && <span>CV-Kacheln</span>}
                  </button>

                  {/* Spur-Zusammenfassung */}
                  <button
                    type="button"
                    onClick={onToggleShowLaneSummary}
                    aria-pressed={showLaneSummary}
                    title={
                      showLaneSummary
                        ? 'Spur-Zusammenfassung ausblenden'
                        : 'Spur-Zusammenfassung anzeigen'
                    }
                    className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                      showLaneSummary
                        ? 'border-slate-400 bg-slate-200/80 text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <ListChecks className="h-3 w-3 shrink-0" />
                    {showCollapsedExtraText && <span>Spur-Zusammenfassung</span>}
                  </button>

                  {/* Balkendiagramm */}
                  <button
                    type="button"
                    onClick={onToggleShowVariationBars}
                    aria-pressed={showVariationBars}
                    title={
                      showVariationBars
                        ? 'Balkendiagramm ausblenden'
                        : 'Balkendiagramm anzeigen'
                    }
                    className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                      showVariationBars
                        ? 'border-slate-400 bg-slate-200/80 text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <BarChart2 className="h-3 w-3 shrink-0" />
                    {showCollapsedExtraText && <span>Balkendiagramm</span>}
                  </button>

                  {/* Alle Spuren ein-/ausklappen */}
                  <button
                    type="button"
                    onClick={onToggleAllLanes}
                    title={
                      allLanesCollapsed
                        ? 'Alle Systemspuren ausklappen'
                        : 'Alle Systemspuren einklappen'
                    }
                    className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 text-[10.5px] font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap"
                  >
                    {allLanesCollapsed ? (
                      <ChevronsUpDown className="h-3 w-3 shrink-0" />
                    ) : (
                      <ChevronsDownUp className="h-3 w-3 shrink-0" />
                    )}
                    {showCollapsedExtraText && (
                      <span>{allLanesCollapsed ? 'Alle Spuren auf' : 'Alle Spuren zu'}</span>
                    )}
                  </button>
                </>
              )}
            </>
          )}
        </div>

        {/* Right Zone (treated identically to left zone in collapsed unified row with ml-auto!) */}
        <div
          className={`flex shrink-0 flex-nowrap items-center gap-1 ${
            collapsed ? 'ml-auto pl-1' : ''
          }`}
        >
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
            aria-label="Globaler Modus"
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
              title="Präsentationsmodus (schreibgeschützt)"
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                !isEditMode
                  ? 'bg-slate-900 text-white shadow-2xs dark:bg-blue-600'
                  : 'text-slate-700 hover:text-slate-950 dark:text-slate-300'
              }`}
            >
              <Eye className="h-3.5 w-3.5 shrink-0" />
              {showPrimaryText && <span>Präsentation</span>}
            </button>
            <button
              type="button"
              onClick={() => onChangeAppMode('edit')}
              aria-pressed={isEditMode}
              title="Bearbeitungsmodus"
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                isEditMode
                  ? 'bg-amber-500 text-slate-950 shadow-2xs'
                  : 'text-slate-700 hover:text-slate-950 dark:text-slate-300'
              }`}
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" />
              {showPrimaryText && <span>Bearbeiten</span>}
              {changeCount > 0 && (
                <span className="rounded-full bg-white/80 px-1 font-mono text-[9px] font-bold text-slate-900">
                  {changeCount}
                </span>
              )}
            </button>
          </div>

          {/* Export / Import Dropdown */}
          <div className="relative shrink-0">
            <button
              ref={exportBtnRef}
              type="button"
              onClick={toggleExportMenu}
              title="Export & Projektpaket"
              aria-label="Export"
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-300 bg-white px-1.5 text-[11px] font-medium text-slate-900 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              {showPrimaryText && <span>Export</span>}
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
                  Speichern & Exportieren
                </div>
                <button
                  type="button"
                  disabled={isExportingPng}
                  onClick={() => {
                    setExportOpen(false);
                    onExportPng();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800"
                >
                  <ImageDown className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Aktuelle Ansicht als Bild (PNG)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Bereinigte Darstellung ohne Schaltflächen- & UI-Symbole
                    </div>
                  </div>
                </button>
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
                      Laufende .xlsx exportieren
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Aktualisiertes SGE-Workbook (Gₙ/Eₙ,ₘ, CV/AV/PV, Referenzen)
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
                      Leeres SGE-Excel-Template (.xlsx)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Inkl. Anleitungsblatt zu Gₙ, Eₙ,ₘ, CV/AV/PV & Referenzen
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
                      Duckomat-Beispielprojekt (.xlsx)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Vollständiger Beispieldatensatz im neuen SGE-Schema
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
                      Projektpaket als ZIP (XLSX + media/)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Inkl. {mediaCount} Fotos direkt unter public/media/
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
                      Projektpaket (JSON + Bilder) exportieren
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Kompletter Stand inkl. aller Bilder & Änderungen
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
                  <span>Projektpaket (JSON + Bilder) importieren...</span>
                </button>
                {changeCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      if (
                        window.confirm(
                          'Alle lokalen Bearbeitungen verwerfen und wieder aus der Original-Excel laden?'
                        )
                      ) {
                        onResetLocalChanges();
                      }
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/50"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" />
                    <span>Auf Original-Excel zurücksetzen</span>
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

          {/* Global Font Size Switcher (A- / A / A+) */}
          {renderFontSizeControl()}

          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'Helles Design aktivieren' : 'Dunkles Design aktivieren'}
            aria-label={darkMode ? 'Helles Design aktivieren' : 'Dunkles Design aktivieren'}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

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
            title="Excel-Datenbank (.xlsx) importieren"
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-900 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            {showPrimaryText && <span>Import</span>}
          </button>

          {/* Collapse/Expand Menu Bar */}
          <button
            type="button"
            onClick={onToggleCollapsed}
            title={
              collapsed
                ? 'Menüband vollständig ausklappen'
                : 'Menüband als kompakte Einzeilen-Leiste einklappen'
            }
            aria-label={collapsed ? 'Menüband ausklappen' : 'Menüband einklappen'}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* ROW 2 (Expanded Menu Bar): 1) Kennung/Laufnr., 2) Rand/Pop-up, 3) Filter, 4) CV-Kacheln, 5) Spur-Zusammenfassung, 6) Balkendiagramm, 7) Alle Spuren | Right: [Deep Dives einklappen] + Zoom */}
      {!collapsed && (
        <div className="flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto border-t border-slate-200/80 bg-slate-50/70 px-2.5 py-1 text-[10.5px] whitespace-nowrap dark:border-slate-800 dark:bg-slate-900/80">
          {/* 1) Kennung / Laufnummer (1, 2, 3...) */}
          <div
            role="group"
            aria-label="Anzeigeformat Kennung oder Laufnummer"
            title="Zwischen SGE-Kennung (z. B. E₂,₁^3.1) und spaltenweiser Laufnummer (1, 2, 3...) umschalten"
            className="inline-flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 dark:border-slate-700 dark:bg-slate-800/80"
          >
            <button
              type="button"
              onClick={() => onChangeLabelMode('kennung')}
              aria-pressed={labelMode === 'kennung'}
              title="SGE-Kennung anzeigen (z. B. E₂,₁^3.1)"
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                labelMode === 'kennung'
                  ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Tag className="h-3 w-3 shrink-0" />
              <span>Kennung</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeLabelMode('laufnummer')}
              aria-pressed={labelMode === 'laufnummer'}
              title="Spaltenweise Laufnummer anzeigen (1, 2, 3...)"
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                labelMode === 'laufnummer'
                  ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Hash className="h-3 w-3 shrink-0" />
              <span>Laufnummer</span>
            </button>
          </div>

          {/* 2) Rand / Pop-up */}
          <div
            role="group"
            aria-label="Standard-Öffnungsmodus für Detailinfos"
            title="Festlegen, ob Detailinfos standardmäßig am rechten Rand oder als Fast-Vollbild-Pop-up öffnen"
            className="inline-flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 dark:border-slate-700 dark:bg-slate-800/80"
          >
            <button
              type="button"
              onClick={() => onChangeDefaultDrawerMode('sidebar')}
              aria-pressed={defaultDrawerMode === 'sidebar'}
              title="Details am rechten Rand öffnen"
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                defaultDrawerMode === 'sidebar'
                  ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <PanelRight className="h-3 w-3 shrink-0" />
              <span>Rand</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeDefaultDrawerMode('popup')}
              aria-pressed={defaultDrawerMode === 'popup'}
              title="Details als Fast-Vollbild-Pop-up öffnen"
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                defaultDrawerMode === 'popup'
                  ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Maximize2 className="h-3 w-3 shrink-0" />
              <span>Pop-up</span>
            </button>
          </div>

          {/* 2b) Optionale senkrechte gestrichelte KOMBI-Verbindungslinien (in jeder Ansicht verfügbar) */}
          {showKombiLinesToggle && (
            <button
              type="button"
              onClick={onToggleShowKombiLines}
              aria-pressed={showKombiLines}
              title={
                showKombiLines
                  ? 'Senkrechte gestrichelte KOMBI-Verbindungslinien ausblenden'
                  : 'Dezente senkrechte gestrichelte KOMBI-Verbindungslinien mit Ansatz-Markierung einblenden'
              }
              className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 font-semibold transition-colors whitespace-nowrap ${
                showKombiLines
                  ? 'border-teal-500 bg-teal-50 text-teal-800 dark:border-teal-600 dark:bg-teal-950/60 dark:text-teal-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <GitCommitVertical className="h-3 w-3 shrink-0" />
              <span>Kombi-Linien</span>
            </button>
          )}

          {/* 2c) Bildexport (PNG ohne UI-Symbole) */}
          <button
            type="button"
            disabled={isExportingPng}
            onClick={onExportPng}
            title="Aktuelle Visualisierung als sauberes Bild (PNG) ohne Schaltflächen-Symbole exportieren"
            className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            {isExportingPng ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
            ) : (
              <ImageDown className="h-3 w-3 shrink-0" />
            )}
            <span>Bild (PNG)</span>
          </button>

          {isSwimlane && (
            <>
              <div className="h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

              {/* 3) Filter */}
              <button
                type="button"
                onClick={onToggleFiltersOpen}
                aria-pressed={filtersOpen}
                title="Filterzeilen (Pfeilfilter & ISEM/SGE-Kategorien) ein- oder ausblenden"
                className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 font-semibold transition-colors whitespace-nowrap ${
                  filtersOpen || activeFilterCount > 0
                    ? 'border-blue-400 bg-blue-50 text-blue-800 dark:border-blue-600 dark:bg-blue-950/60 dark:text-blue-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Filter className="h-3 w-3 shrink-0" />
                <span>Filter</span>
                {activeFilterCount > 0 && (
                  <span className="rounded-full bg-blue-600 px-1.5 font-mono text-[9px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {/* 4) CV-Kacheln */}
              <button
                type="button"
                onClick={onToggleShowCvCards}
                aria-pressed={showCvCards}
                title="Unveränderte Carryover-Kacheln (CV) ein- oder ausblenden"
                className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 font-semibold transition-colors whitespace-nowrap ${
                  showCvCards
                    ? 'border-blue-400 bg-blue-50 text-blue-800 dark:border-blue-600 dark:bg-blue-950/60 dark:text-blue-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Layers className="h-3 w-3 shrink-0" />
                <span>CV-Kacheln</span>
              </button>

              {/* 5) Spur-Zusammenfassung */}
              <button
                type="button"
                onClick={onToggleShowLaneSummary}
                aria-pressed={showLaneSummary}
                title="Spur-Zusammenfassungen direkt in der Spur-Überschriftszeile ein- oder ausblenden"
                className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 font-semibold transition-colors whitespace-nowrap ${
                  showLaneSummary
                    ? 'border-slate-400 bg-slate-200/80 text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <ListChecks className="h-3 w-3 shrink-0" />
                <span>Spur-Zusammenfassung</span>
              </button>

              {/* 6) Balkendiagramm */}
              <button
                type="button"
                onClick={onToggleShowVariationBars}
                aria-pressed={showVariationBars}
                title="Gestapelte Variations-Balkendiagramme ein- oder ausblenden"
                className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 font-semibold transition-colors whitespace-nowrap ${
                  showVariationBars
                    ? 'border-slate-400 bg-slate-200/80 text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <BarChart2 className="h-3 w-3 shrink-0" />
                <span>Balkendiagramm</span>
              </button>

              {/* 7) Alle Spuren ein-/ausklappen */}
              <button
                type="button"
                onClick={onToggleAllLanes}
                title={
                  allLanesCollapsed
                    ? 'Alle Systemspuren ausklappen'
                    : 'Alle Systemspuren einklappen'
                }
                className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                {allLanesCollapsed ? (
                  <ChevronsUpDown className="h-3 w-3 shrink-0" />
                ) : (
                  <ChevronsDownUp className="h-3 w-3 shrink-0" />
                )}
                <span>{allLanesCollapsed ? 'Alle Spuren ausklappen' : 'Alle Spuren einklappen'}</span>
              </button>

              {/* Right-aligned: [Alle Deep Dives einklappen] directly left of Zoom Controls */}
              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                {renderCollapseDeepDivesButton(false)}
                {renderZoomControl()}
              </div>
            </>
          )}
        </div>
      )}

      {/* Subtle Edit Mode Banner Strip (hidden when menu bar is collapsed) */}
      {isEditMode && !collapsed && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 bg-amber-50 px-4 py-1 text-[11px] text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2 font-medium">
            <Pencil className="h-3 w-3 shrink-0" />
            <span>
              <strong>Bearbeitungsmodus aktiv:</strong> Alle Texte, ISEM-Farbcodes, Pfeile,
              Ursachen, Learnings & Fotos können direkt bearbeitet, hinzugefügt oder gelöscht
              werden (automatisch lokal in IndexedDB gesichert).
            </span>
          </div>
          <button
            type="button"
            onClick={() => onChangeAppMode('presentation')}
            className="rounded border border-amber-400 bg-white px-2 py-0.5 text-[10px] font-bold text-amber-950 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
          >
            Zurück zur Präsentation
          </button>
        </div>
      )}
    </header>
  );
};
