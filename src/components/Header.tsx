import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BarChart3,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileJson,
  FileSpreadsheet,
  FolderUp,
  GitBranch,
  Hash,
  LayoutGrid,
  Maximize2,
  Moon,
  PanelRight,
  Pencil,
  RotateCcw,
  Sun,
  Table2,
  Tag,
  Upload,
} from 'lucide-react';
import {
  AppMode,
  ColorMode,
  DetailLevel,
  DrawerDisplayMode,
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
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mediaCount: number;
  changeCount: number;
  onExcelFileSelected: (file: File) => void;
  onJsonBackupImport: (file: File) => void;
  onExportZip: () => void;
  onExportXlsx: () => void;
  onExportEmptyTemplate: () => void;
  onExportSampleProject: () => void;
  onExportJson: () => void;
  onResetLocalChanges: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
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
  collapsed,
  onToggleCollapsed,
  mediaCount,
  changeCount,
  onExcelFileSelected,
  onJsonBackupImport,
  onExportZip,
  onExportXlsx,
  onExportEmptyTemplate,
  onExportSampleProject,
  onExportJson,
  onResetLocalChanges,
  darkMode,
  onToggleDarkMode,
}) => {
  const excelInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const isEditMode = appMode === 'edit';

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

  // Responsive text visibility helper: completely hidden when collapsed, hides on narrower viewports so bar NEVER wraps
  const labelVis = collapsed ? 'hidden' : 'hidden xl:inline';
  const wideLabelVis = collapsed ? 'hidden' : 'hidden 2xl:inline';

  return (
    <header
      className={`sticky top-0 z-30 w-full max-w-full border-b transition-colors ${
        isEditMode
          ? 'border-amber-300 bg-amber-50/45 dark:border-amber-800/80 dark:bg-slate-900'
          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      {/* Strictly Single-Line Top Menu Bar (NEVER wraps; collapses smoothly to compact icon bar!) */}
      <div
        className={`flex w-full flex-nowrap items-center justify-between gap-1.5 whitespace-nowrap px-2.5 ${
          collapsed ? 'py-1' : 'py-1.5'
        }`}
      >
        {/* Left Zone: Brand + View Tabs + Perspective (ISEM | SGE) + Detail (0–3) + Kennung/Laufnr. + Detail-Mode + Photos */}
        <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-hidden">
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
            <span className={collapsed ? 'hidden' : 'hidden lg:inline'}>Duckomat</span>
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
                  <span className={labelVis}>{item.shortLabel}</span>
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
                  <span className={wideLabelVis}> · {d.text}</span>
                </button>
              ))}
            </div>
          )}

          {/* D) Global Label Mode Toggle: Kennung (E_{2,1}^{R3.1}) <-> Laufnummer (E03) */}
          <div
            role="group"
            aria-label="Anzeigeformat Kennung oder Laufnummer"
            title="Global zwischen SGE-Kennung (z. B. E₂,₁^R3.1) und Entwicklungsschritt-Laufnummer (z. B. E03) umschalten"
            className="inline-flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
          >
            <button
              type="button"
              onClick={() => onChangeLabelMode('kennung')}
              aria-pressed={labelMode === 'kennung'}
              title="SGE-Kennung anzeigen (z. B. E₂,₁^R3.1)"
              className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                labelMode === 'kennung'
                  ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Tag className="h-3 w-3 shrink-0" />
              <span className={wideLabelVis}>Kennung</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeLabelMode('laufnummer')}
              aria-pressed={labelMode === 'laufnummer'}
              title="Schritt-Laufnummer anzeigen (z. B. E03)"
              className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono font-semibold transition-colors whitespace-nowrap ${
                labelMode === 'laufnummer'
                  ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Hash className="h-3 w-3 shrink-0" />
              <span className={wideLabelVis}>E03</span>
            </button>
          </div>

          {/* E) Default Detail Drawer Open Mode: Right Sidebar vs Near-Fullscreen Pop-up */}
          <div
            role="group"
            aria-label="Standard-Öffnungsmodus für Detailinfos"
            title="Festlegen, ob Detailinfos standardmäßig am rechten Rand oder als Fast-Vollbild-Pop-up öffnen"
            className="inline-flex shrink-0 flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-[10.5px] dark:border-slate-700 dark:bg-slate-800/80"
          >
            <button
              type="button"
              onClick={() => onChangeDefaultDrawerMode('sidebar')}
              aria-pressed={defaultDrawerMode === 'sidebar'}
              title="Standard: Details am rechten Rand öffnen"
              className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                defaultDrawerMode === 'sidebar'
                  ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <PanelRight className="h-3 w-3 shrink-0" />
              <span className={wideLabelVis}>Rand</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeDefaultDrawerMode('popup')}
              aria-pressed={defaultDrawerMode === 'popup'}
              title="Standard: Details als Fast-Vollbild-Pop-up öffnen"
              className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold transition-colors whitespace-nowrap ${
                defaultDrawerMode === 'popup'
                  ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Maximize2 className="h-3 w-3 shrink-0" />
              <span className={wideLabelVis}>Pop-up</span>
            </button>
          </div>

          {/* F) Photos Toggle */}
          {showPhotoToggle && (
            <button
              type="button"
              onClick={onToggleShowPhotos}
              aria-pressed={showPhotos}
              title="Verknüpfte Fotos in Kacheln/Karten ein- oder ausblenden"
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-1.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                showPhotos
                  ? 'border-teal-400 bg-teal-50 text-teal-800 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Camera className="h-3.5 w-3.5 shrink-0" />
              <span className={wideLabelVis}>Fotos</span>
            </button>
          )}
        </div>

        {/* Right Zone: Präsentation/Bearbeiten + Export + Dark Mode + Import + Collapse Toggle */}
        <div className="flex shrink-0 flex-nowrap items-center gap-1">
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
              <span className={labelVis}>Präsentation</span>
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
              <span className={labelVis}>Bearbeiten</span>
              {changeCount > 0 && (
                <span className="rounded-full bg-white/80 px-1 font-mono text-[9px] font-bold text-slate-900">
                  {changeCount}
                </span>
              )}
            </button>
          </div>

          {/* Export / Import Dropdown */}
          <div ref={exportMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setExportOpen((p) => !p)}
              title="Export & Projektpaket"
              aria-label="Export"
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span className={labelVis}>Export</span>
              <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
            </button>

            {exportOpen && (
              <div className="absolute right-0 top-9 z-50 w-76 rounded-xl border border-slate-200 bg-white p-1.5 text-left whitespace-normal shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Speichern & Exportieren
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

          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'Helles Design aktivieren' : 'Dunkles Design aktivieren'}
            aria-label={darkMode ? 'Helles Design aktivieren' : 'Dunkles Design aktivieren'}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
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
          <button
            type="button"
            onClick={() => excelInputRef.current?.click()}
            title="Excel-Datenbank (.xlsx) importieren"
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-2 text-[11px] font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span className={labelVis}>Import</span>
          </button>

          {/* Collapse/Expand Menu Bar into Compact Icon Bar */}
          <button
            type="button"
            onClick={onToggleCollapsed}
            title={
              collapsed
                ? 'Menüband vollständig ausklappen'
                : 'Menüband als kompakte Icon-Leiste einklappen'
            }
            aria-label={collapsed ? 'Menüband ausklappen' : 'Menüband einklappen'}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Subtle Edit Mode Banner Strip (hidden when menu bar is collapsed to icon bar) */}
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
