import { EdgeCategory, NomenclatureLang, WorkspaceView } from '../types/sge';

export type AppLang = NomenclatureLang;

const LANG_STORAGE_KEY = 'sge_ui_lang_v1';

export function loadSavedLang(): AppLang {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'de' || saved === 'en') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'de';
}

export function saveLang(lang: AppLang): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

/** Concise bilingual helper: returns German when lang === 'de', English when lang === 'en'. */
export function tr(lang: AppLang, de: string, en: string): string {
  return lang === 'en' ? en : de;
}

export function getEdgeShortLabel(cat: EdgeCategory, lang: AppLang): string {
  if (lang === 'en') {
    switch (cat) {
      case 'problemFor':
        return 'Problem / Trigger';
      case 'enables':
        return 'Enables / Solution';
      case 'revised':
        return 'Revised';
      case 'carriedOver':
        return 'Carried Over';
      case 'combinedWith':
        return 'Combined With';
    }
  }
  switch (cat) {
    case 'problemFor':
      return 'Problem / Auslöser';
    case 'enables':
      return 'Ermöglicht / Lösung';
    case 'revised':
      return 'Überarbeitet';
    case 'carriedOver':
      return 'Übernommen';
    case 'combinedWith':
      return 'Kombiniert mit';
  }
}

export function getIsemCategoryTitle(code: string, lang: AppLang): string {
  if (lang === 'en') {
    switch (code) {
      case 'BASE':
        return 'Reference System';
      case 'CV':
        return 'Carryover / No Changes';
      case 'EC':
        return 'Engineering Change';
      case 'UD':
        return 'Unplanned Deviation';
      case 'NEW':
        return 'Newly Added / External';
      case 'REM':
        return 'Removed / Replaced';
      default:
        return code;
    }
  }
  switch (code) {
    case 'BASE':
      return 'Referenzsystem';
    case 'CV':
      return 'Carryover / Keine Änderung';
    case 'EC':
      return 'Engineering Change';
    case 'UD':
      return 'Unplanned Deviation';
    case 'NEW':
      return 'Neu / Extern';
    case 'REM':
      return 'Entfernt / Ersetzt';
    default:
      return code;
  }
}

export function getSgeCategoryTitle(code: string, lang: AppLang): string {
  if (lang === 'en') {
    switch (code) {
      case 'BASE':
        return 'Reference System';
      case 'CV':
        return 'Carryover Variation';
      case 'AV':
        return 'Attribute Variation';
      case 'PV':
        return 'Principle Variation';
      case 'REM':
        return 'Removed / Replaced';
      default:
        return code;
    }
  }
  switch (code) {
    case 'BASE':
      return 'Referenzsystem';
    case 'CV':
      return 'Übernahmevariation (ÜV)';
    case 'AV':
      return 'Ausprägungsvariation (AV)';
    case 'PV':
      return 'Prinzipvariation (PV)';
    case 'REM':
      return 'Entfernt / Ersetzt';
    default:
      return code;
  }
}

export function getLifecycleLabel(
  kind: 'final' | 'revised' | 'removed',
  lang: AppLang
): string {
  if (lang === 'en') {
    if (kind === 'final') return 'Final';
    if (kind === 'revised') return 'Revised';
    return 'Removed';
  }
  if (kind === 'final') return 'Final';
  if (kind === 'revised') return 'Überarbeitet';
  return 'Entfernt';
}

export function getDetailLevelText(level: 0 | 1 | 2 | 3, lang: AppLang): string {
  if (lang === 'en') {
    switch (level) {
      case 0:
        return 'Minimal';
      case 1:
        return 'Compact';
      case 2:
        return 'Standard';
      case 3:
        return 'Deep Dive';
    }
  }
  switch (level) {
    case 0:
      return 'Minimal';
    case 1:
      return 'Kompakt';
    case 2:
      return 'Standard';
    case 3:
      return 'Deep Dive';
  }
}

export function getViewLabels(
  view: WorkspaceView,
  lang: AppLang
): { label: string; shortLabel: string } {
  if (lang === 'en') {
    switch (view) {
      case 'swimlane2d':
        return { label: '2D Swimlane', shortLabel: 'Swimlane' };
      case 'board':
        return { label: 'SGE Cards', shortLabel: 'Cards' };
      case 'matrix':
        return { label: 'Matrix & Metrics', shortLabel: 'Matrix' };
      case 'media':
        return { label: 'Photos', shortLabel: 'Photos' };
      case 'tables':
        return { label: 'Tables', shortLabel: 'Tables' };
    }
  }
  switch (view) {
    case 'swimlane2d':
      return { label: '2D-Swimlane', shortLabel: 'Swimlane' };
    case 'board':
      return { label: 'SGE-Karten', shortLabel: 'Karten' };
    case 'matrix':
      return { label: 'Matrix & Kennzahlen', shortLabel: 'Matrix' };
    case 'media':
      return { label: 'Fotos', shortLabel: 'Fotos' };
    case 'tables':
      return { label: 'Tabellen', shortLabel: 'Tabellen' };
  }
}

export function translateGenerationSubtitle(subtitle: string, lang: AppLang): string {
  if (lang === 'en') {
    return subtitle
      .replace(/GSD-Abschluss/g, 'GSD Completion')
      .replace(/Referenzsystem/g, 'Reference System');
  }
  return subtitle
    .replace(/GSD Completion/g, 'GSD-Abschluss')
    .replace(/Reference System/g, 'Referenzsystem');
}
