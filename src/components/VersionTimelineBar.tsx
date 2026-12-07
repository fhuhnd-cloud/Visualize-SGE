import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Info,
  Palette,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AppMode,
  ColorMode,
  CustomPalette,
  NomenclatureLang,
  PhaseVersionConfig,
  SgeVariationFilterGroup,
  StatusColorGroup,
} from '../types/sge';
import { VersionKpiSnapshot } from '../utils/sgeAnalytics';
import {
  DEFAULT_SGE_PALETTE,
  VARIATION_MARKER_COLORS,
  formatSgeCodeUnicode,
  formatVariationCode,
  getIsemLegendItems,
  getModelSgeLegendItems,
  getSgeLegendItems,
  stripVersionPrefix,
} from '../utils/sgeVisualConfig';
import { tr } from '../utils/i18n';
import { ModalState } from './EntityEditModals';
import { SgeIndexSpan } from './SgeStage3DetailPanel';

interface VersionTimelineBarProps {
  versions: PhaseVersionConfig[];
  selectedVersionIndex: number;
  onSelectVersionIndex: (index: number) => void;
  appMode?: AppMode;
  lang?: NomenclatureLang;
  onOpenModal?: (modal: ModalState) => void;
  kpi: VersionKpiSnapshot | null;
  activeColorFilters: StatusColorGroup[];
  onToggleColorFilter: (group: StatusColorGroup) => void;
  onSetColorFilters: (groups: StatusColorGroup[]) => void;
  activeVariationFilters?: SgeVariationFilterGroup[];
  onToggleVariationFilter?: (group: SgeVariationFilterGroup) => void;
  onSetVariationFilters?: (groups: SgeVariationFilterGroup[]) => void;
  colorMode: ColorMode;
  onChangeColorMode: (mode: ColorMode) => void;
  showCvCards?: boolean;
  palette: CustomPalette;
  onChangePalette: (next: CustomPalette) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export const VersionTimelineBar: React.FC<VersionTimelineBarProps> = ({
  versions,
  selectedVersionIndex,
  onSelectVersionIndex,
  appMode = 'presentation',
  lang = 'en',
  onOpenModal,
  kpi,
  activeColorFilters,
  onToggleColorFilter,
  onSetColorFilters,
  activeVariationFilters = [],
  onToggleVariationFilter,
  onSetVariationFilters,
  colorMode,
  onChangeColorMode,
  showCvCards = true,
  palette,
  onChangePalette,
  searchQuery,
  onSearchChange,
}) => {
  const isEdit = appMode === 'edit';
  const [infoOpen, setInfoOpen] = useState<boolean>(true);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const paletteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (paletteRef.current && !paletteRef.current.contains(e.target as Node)) {
        setPaletteOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const currentVersion = versions[selectedVersionIndex] ?? versions[versions.length - 1];

  const hasFilters =
    (colorMode === 'planning' ? activeColorFilters.length > 0 : activeVariationFilters.length > 0) ||
    searchQuery.trim().length > 0;

  return (
    <div
      data-timeline-bar="true"
      className="z-20 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Row 1: Interactive Version Slider & Clickable Milestone Pills */}
      <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-1.5 dark:border-slate-800/80 dark:bg-slate-950/50">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Prev/Slider/Next + Current Version Title */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={selectedVersionIndex <= 0}
                onClick={() => onSelectVersionIndex(Math.max(0, selectedVersionIndex - 1))}
                aria-label={tr(lang, 'Vorherige System-Version', 'Previous system version')}
                title={tr(lang, 'Vorherige Generation (←)', 'Previous generation (←)')}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={selectedVersionIndex >= versions.length - 1}
                onClick={() =>
                  onSelectVersionIndex(Math.min(versions.length - 1, selectedVersionIndex + 1))
                }
                aria-label={tr(lang, 'Nächste System-Version', 'Next system version')}
                title={tr(lang, 'Nächste Generation (→)', 'Next generation (→)')}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Interactive Range Slider */}
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 dark:border-slate-700 dark:bg-slate-900">
              <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {formatSgeCodeUnicode(versions[0]?.engineeringGenId ?? 'G_1')}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0, versions.length - 1)}
                step={1}
                value={selectedVersionIndex}
                onChange={(e) => onSelectVersionIndex(Number(e.target.value))}
                aria-label={tr(lang, 'System-Generation auswählen', 'Select system generation')}
                className="h-1.5 w-32 cursor-pointer accent-blue-600 sm:w-44 dark:accent-blue-400"
              />
              <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {formatSgeCodeUnicode(versions[versions.length - 1]?.engineeringGenId ?? 'E_{2,6}')}
              </span>
            </div>

            {currentVersion && (
              <div className="flex items-center gap-2">
                <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white dark:bg-blue-600">
                  <SgeIndexSpan code={currentVersion.generationId} /> ·{' '}
                  <SgeIndexSpan code={currentVersion.engineeringGenId} />
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {stripVersionPrefix(currentVersion.phaseName)}
                </span>
                <button
                  type="button"
                  onClick={() => setInfoOpen((prev) => !prev)}
                  aria-pressed={infoOpen}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    infoOpen
                      ? 'border-blue-500 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Info className="h-3 w-3" />
                  <span>{tr(lang, 'Systemstand', 'System State')}</span>
                </button>
                {isEdit && onOpenModal && (
                  <button
                    type="button"
                    onClick={() => onOpenModal({ kind: 'edit-version', version: currentVersion })}
                    title={tr(lang, 'Aktuelle Generation / Meilenstein bearbeiten', 'Edit current generation / milestone')}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <Edit3 className="h-3 w-3" />
                    <span>{tr(lang, 'Phase', 'Phase')}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right: Live KPI Rollup for selected version */}
          {kpi && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
              <span className="rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {tr(lang, 'Aktiv:', 'Active:')} <strong className="font-mono">{kpi.activeCount}</strong>
              </span>
              <span
                className="rounded-md border px-2 py-1 font-medium"
                style={{
                  backgroundColor: palette.EC.bg,
                  borderColor: palette.EC.border,
                  color: palette.EC.text,
                }}
              >
                EC: <strong className="font-mono">{kpi.plannedChanges}</strong>
              </span>
              <span
                className="rounded-md border px-2 py-1 font-medium"
                style={{
                  backgroundColor: palette.UD.bg,
                  borderColor: palette.UD.border,
                  color: palette.UD.text,
                }}
              >
                UD: <strong className="font-mono">{kpi.unplannedDeviations}</strong>
                {kpi.unplannedDeviations > 0 && (
                  <span className="ml-1 opacity-80">
                    ({Math.round(kpi.unplannedRatio * 100)}%)
                  </span>
                )}
              </span>
              <span
                className="rounded-md border px-2 py-1 font-medium"
                style={{
                  backgroundColor: palette.CV.bg,
                  borderColor: palette.CV.border,
                  color: palette.CV.text,
                }}
              >
                {formatVariationCode('CV', lang)}:{' '}
                <strong className="font-mono">{Math.round(kpi.carryoverRatio * 100)}%</strong>
              </span>
              {kpi.removedTotalCount > 0 && (
                <span
                  className="rounded-md border border-dashed px-2 py-1 font-medium"
                  style={{
                    backgroundColor: palette.REM.bg,
                    borderColor: palette.REM.border,
                    color: palette.REM.text,
                  }}
                >
                  {tr(lang, 'Entfernt:', 'Removed:')} <strong className="font-mono">{kpi.removedTotalCount}</strong>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Version Stepper Pills */}
        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {versions.map((ver, idx) => {
            const isSelected = idx === selectedVersionIndex;
            const isPast = idx < selectedVersionIndex;
            return (
              <div key={ver.versionKey} className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectVersionIndex(idx)}
                  className={`group flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-all ${
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white shadow-xs dark:border-blue-400 dark:bg-blue-600'
                      : isPast
                        ? 'border-slate-300 bg-white text-slate-800 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        : 'border-slate-200 bg-slate-100/70 text-slate-600 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                  }`}
                >
                  <span className="font-bold">
                    <SgeIndexSpan code={ver.engineeringGenId} />
                  </span>
                  <span className="hidden lg:inline max-w-[115px] truncate text-[10.5px] opacity-85">
                    {stripVersionPrefix(ver.phaseName)}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Live Reactive Version System State Info Card (always reflects currently selected generation!) */}
        {infoOpen && currentVersion && (
          <div className="mt-2 flex items-start justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-900 dark:text-white">
                  <SgeIndexSpan code={currentVersion.engineeringGenId} /> ·{' '}
                  {stripVersionPrefix(currentVersion.phaseName)}
                </span>
              </div>
              <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-200">
                {currentVersion.systemStateSummary || tr(lang, 'Keine Systemstand-Einordnung hinterlegt.', 'No system state summary recorded.')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInfoOpen(false)}
              aria-label={tr(lang, 'Systemstand schließen', 'Close system state')}
              className="rounded p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Row 2: Interactive Perspective Filter Badges (ISEM vs Model of SGE) + Color Mode + Custom Palette + Search */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-1.5">
        {/* Clickable Filter Badges strictly separated by perspective */}
        <div className="flex flex-wrap items-center gap-1.5">
          {colorMode === 'planning' ? (
            <>
              {getIsemLegendItems(lang)
                .filter((item) => showCvCards || item.group !== 'CV')
                .map((item) => {
                const swatch = palette[item.group];
                const isActive = activeColorFilters.includes(item.group);
                const count = kpi?.countsByGroup[item.group] ?? 0;
                const dimmed = activeColorFilters.length > 0 && !isActive;

                return (
                  <button
                    key={item.group}
                    type="button"
                    onClick={() => onToggleColorFilter(item.group)}
                    aria-pressed={isActive}
                    title={`${item.codeLabel} – ${item.title}: ${item.subtitle} (${tr(lang, 'Klicken zum Filtern/Hervorheben', 'Click to filter/highlight')})`}
                    style={{
                      backgroundColor: swatch.bg,
                      borderColor: swatch.border,
                      color: swatch.text,
                      borderStyle: swatch.dashed ? 'dashed' : 'solid',
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                      isActive
                        ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-slate-900'
                        : dimmed
                          ? 'opacity-45 hover:opacity-85'
                          : 'hover:brightness-95'
                    }`}
                  >
                    <span className="font-mono text-[10px] font-bold">{item.codeLabel}</span>
                    <span className="hidden 2xl:inline font-medium opacity-90">{item.title}</span>
                    <span className="rounded bg-white/75 px-1 py-0.2 font-mono text-[10px] font-bold tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}

              {/* Quick ISEM filter presets */}
              <div className="ml-1 flex items-center gap-1 border-l border-slate-200 pl-2 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() =>
                    onSetColorFilters(
                      activeColorFilters.length === 1 && activeColorFilters[0] === 'UD' ? [] : ['UD']
                    )
                  }
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                    activeColorFilters.length === 1 && activeColorFilters[0] === 'UD'
                      ? 'bg-amber-500 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                  title={tr(lang, 'Nur ungeplante Abweichungen (UD)', 'Only Unplanned Deviations (UD)')}
                >
                  {tr(lang, 'Nur UD', 'UD Only')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSetColorFilters(
                      activeColorFilters.length === 1 && activeColorFilters[0] === 'KOMBI'
                        ? []
                        : ['KOMBI']
                    )
                  }
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                    activeColorFilters.length === 1 && activeColorFilters[0] === 'KOMBI'
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                  title={tr(lang, 'Nur Funktionsintegrationen (KOMBI-xx)', 'Only Function Integrations (KOMBI-xx)')}
                >
                  {tr(lang, 'Nur KOMBI', 'KOMBI Only')}
                </button>
              </div>
            </>
          ) : (
            <>
              {getModelSgeLegendItems(lang)
                .filter((item) => showCvCards || item.group !== 'CV')
                .map((item) => {
                const vc = VARIATION_MARKER_COLORS[item.group];
                const isActive = activeVariationFilters.includes(item.group);
                const count = kpi?.countsBySgeFilter[item.group] ?? 0;
                const dimmed = activeVariationFilters.length > 0 && !isActive;

                return (
                  <button
                    key={item.group}
                    type="button"
                    onClick={() => onToggleVariationFilter?.(item.group)}
                    aria-pressed={isActive}
                    title={`${item.codeLabel} – ${item.title}: ${item.subtitle} (${tr(lang, 'Klicken zum Filtern/Hervorheben', 'Click to filter/highlight')})`}
                    style={{
                      backgroundColor: vc.bg,
                      borderColor: vc.border,
                      color: vc.text,
                      borderStyle: item.dashed ? 'dashed' : 'solid',
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                      isActive
                        ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-slate-900'
                        : dimmed
                          ? 'opacity-45 hover:opacity-85'
                          : 'hover:brightness-95'
                    }`}
                  >
                    <span className="font-mono text-[10px] font-bold">{item.codeLabel}</span>
                    <span className="hidden 2xl:inline font-medium opacity-90">{item.title}</span>
                    <span className="rounded bg-white/75 px-1 py-0.2 font-mono text-[10px] font-bold tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </div>

        {/* Right Controls: Search + Perspective Switcher + Custom Palette */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={tr(lang, 'RSE, Event, KOMBI, U01...', 'RSE, Event, KOMBI, U01...')}
              aria-label={tr(lang, 'SGE-Elemente durchsuchen', 'Search SGE elements')}
              className="h-7 w-44 rounded-md border border-slate-200 bg-slate-50 pl-8 pr-6 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 sm:w-48"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Perspective Switcher: ISEM vs Model of SGE */}
          <div
            role="group"
            aria-label={tr(lang, 'Perspektive umschalten', 'Switch perspective')}
            className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-800"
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
                className={`rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap ${
                  colorMode === m.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Custom Palette Editor Popover */}
          <div ref={paletteRef} className="relative">
            <button
              type="button"
              onClick={() => setPaletteOpen((p) => !p)}
              title={tr(lang, 'Benutzerdefinierte SGE-Farbpalette anpassen', 'Customize SGE color palette')}
              className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                paletteOpen
                  ? 'border-blue-500 bg-blue-50 text-blue-800 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Palette</span>
            </button>

            {paletteOpen && (
              <div className="absolute right-0 top-9 z-50 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                    <span>{tr(lang, 'Custom SGE-Farbpalette', 'Custom SGE Color Palette')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangePalette(DEFAULT_SGE_PALETTE)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{tr(lang, 'Standard', 'Default')}</span>
                  </button>
                </div>

                <div className="mt-2.5 space-y-2">
                  {getSgeLegendItems(lang).map((item) => {
                    const sw = palette[item.group];
                    return (
                      <div
                        key={item.group}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {item.codeLabel}
                          </span>
                          <span className="ml-1.5 text-[11px] text-slate-500">
                            {item.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <label className="flex items-center gap-1 text-[10px] text-slate-500">
                            <span>BG</span>
                            <input
                              type="color"
                              value={sw.bg}
                              onChange={(e) =>
                                onChangePalette({
                                  ...palette,
                                  [item.group]: { ...sw, bg: e.target.value },
                                })
                              }
                              className="h-5 w-6 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                            />
                          </label>
                          <label className="flex items-center gap-1 text-[10px] text-slate-500">
                            <span>{tr(lang, 'Rand', 'Border')}</span>
                            <input
                              type="color"
                              value={sw.border}
                              onChange={(e) =>
                                onChangePalette({
                                  ...palette,
                                  [item.group]: { ...sw, border: e.target.value },
                                })
                              }
                              className="h-5 w-6 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                onSetColorFilters([]);
                onSetVariationFilters?.([]);
                onSearchChange('');
              }}
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
