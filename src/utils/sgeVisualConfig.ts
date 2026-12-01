import {
  CardLifecycleStatus,
  ColorMode,
  CustomPalette,
  EdgeCategory,
  NomenclatureLang,
  PaletteSwatch,
  SgeVariationFilterGroup,
  SgeVariationKind,
  StatusCode,
  StatusColorGroup,
  SystemDomainId,
} from '../types/sge';

/** Overall system wrapper above the two main collapsible domains */
export const OVERALL_SYSTEM_NAME = 'Wasch- und Sortieranlage';

export interface SystemDomainMeta {
  id: SystemDomainId;
  code: string;
  title: string;
  subtitle: string;
}

export const SYSTEM_DOMAINS: SystemDomainMeta[] = [
  {
    id: 'waschanlage',
    code: 'WA',
    title: 'Waschanlage',
    subtitle: "Teilsysteme & RSE (Miles' Bereich)",
  },
  {
    id: 'sortiermodul',
    code: 'SM',
    title: 'Sortiermodul',
    subtitle: 'Systemspuren S1–S9 (Duckomat-Sortierung)',
  },
];

export function resolveLaneSystemDomain(
  spurId: string,
  explicitDomain?: string
): SystemDomainId {
  const exp = (explicitDomain || '').trim().toLowerCase();
  if (exp.includes('wasch') || exp === 'wa') return 'waschanlage';
  if (exp.includes('sortier') || exp === 'sm') return 'sortiermodul';
  const raw = spurId.trim().toLowerCase();
  if (raw.startsWith('w') && /^w\d+/.test(raw)) return 'waschanlage';
  if (raw.includes('wasch')) return 'waschanlage';
  return 'sortiermodul';
}

export function getLaneSubsystemSup(spurId: string): string {
  const sMatch = spurId.match(/^S(\d+)/i);
  if (sMatch) return `TS${sMatch[1]}`;
  const wMatch = spurId.match(/^W(\d+)/i);
  if (wMatch) return `TW${wMatch[1]}`;
  return 'TS';
}

/** Splits codes like "G_2", "E_{2,2}", "ME G_1" into display base + subscript */
export function splitSgeSubscript(raw: string): { prefix: string; sub: string; suffix: string } {
  const trimmed = raw.trim();
  const braceMatch = trimmed.match(/^(.*?)_\{([^}]+)\}(.*)$/);
  if (braceMatch) {
    return { prefix: braceMatch[1], sub: braceMatch[2], suffix: braceMatch[3] };
  }
  const simpleMatch = trimmed.match(/^(.*?)_([A-Za-z0-9,+-]+)(.*)$/);
  if (simpleMatch) {
    return { prefix: simpleMatch[1], sub: simpleMatch[2], suffix: simpleMatch[3] };
  }
  return { prefix: trimmed, sub: '', suffix: '' };
}

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  ',': ',',
  '-': '₋',
  '+': '₊',
  n: 'ₙ',
  j: 'ⱼ',
};

/** Formats SGE code like "G_1" -> "G₁", "E_{2,3}" -> "E₂,₃", "ME G_2" -> "ME G₂" for plain-text contexts */
export function formatSgeCodeUnicode(raw: string): string {
  const { prefix, sub, suffix } = splitSgeSubscript(raw);
  if (!sub) return raw.trim();
  const uniSub = sub
    .split('')
    .map((ch) => SUBSCRIPT_MAP[ch] ?? ch)
    .join('');
  return `${prefix}${uniSub}${suffix}`;
}

/** Strips legacy version prefixes like "v0.0 ", "v1.1 ", "v2.2 " from phase names */
export function stripVersionPrefix(phaseName: string): string {
  return phaseName.replace(/^v\d+\.\d+\s*[-–:]?\s*/i, '').trim() || phaseName.trim();
}

export const CARD_LIFECYCLE_STYLES: Record<
  CardLifecycleStatus,
  {
    label: string;
    border: string;
    tabBg: string;
    tabText: string;
    pillBg: string;
    pillText: string;
    pillBorder: string;
    dashed?: boolean;
  }
> = {
  FINAL: {
    label: 'FINAL',
    border: '#059669',
    tabBg: '#FFFFFF',
    tabText: '#1E293B',
    pillBg: '#DCFCE7',
    pillText: '#15803D',
    pillBorder: '#86EFAC',
  },
  UEBERARBEITET: {
    label: 'ÜBERARBEITET',
    border: '#64748B',
    tabBg: '#FFFFFF',
    tabText: '#1E293B',
    pillBg: '#F1F5F9',
    pillText: '#475569',
    pillBorder: '#CBD5E1',
  },
  ENTFALL: {
    label: 'ENTFALL',
    border: '#64748B',
    tabBg: '#FFFFFF',
    tabText: '#1E293B',
    pillBg: '#FEE2E2',
    pillText: '#B91C1C',
    pillBorder: '#FCA5A5',
    dashed: true,
  },
  REFERENZ: {
    label: 'REFERENZ',
    border: '#64748B',
    tabBg: '#FFFFFF',
    tabText: '#1E293B',
    pillBg: '#F1F5F9',
    pillText: '#334155',
    pillBorder: '#CBD5E1',
  },
};

/**
 * Unified card border & fill logic across all views:
 * - Uniform 1.5px stroke width for ALL tiles (final, revised, solid, dashed)
 * - Final tiles: subtle green border (#059669) + very pale green background fill (#F0FDF4 / bg-emerald-50/75)
 * - Non-final (intermediate / revised) tiles: unobtrusive dark gray border (#64748B) + white fill
 * - Removed elements (REM): dashed border (dark gray, or green + pale green fill if final end state)
 */
export function getCardBorderStyle(
  isFinal: boolean,
  isRemoved: boolean
): {
  borderColor: string;
  borderWidth: number;
  borderStyle: 'solid' | 'dashed';
  bgClass: string;
  bgHex: string;
} {
  return {
    borderColor: isFinal ? '#059669' : '#64748B',
    borderWidth: 1.5,
    borderStyle: isRemoved ? 'dashed' : 'solid',
    bgClass: isFinal
      ? 'bg-emerald-50/75 dark:bg-emerald-950/30'
      : 'bg-white dark:bg-slate-900',
    bgHex: isFinal ? '#F0FDF4' : '#FFFFFF',
  };
}

/** Creates a concise, punchy headline for Detail Levels 1 (Compact) and 2 (Standard) */
export function makeCompactHeadline(title: string, fallback = ''): string {
  const raw = (title || fallback || '').trim();
  if (!raw) return '—';
  // Remove leading redundant RSE_ID prefix like "R1.2: " or "E03 – "
  let clean = raw.replace(/^(?:R\d+\.\d+|E\d+)\s*[:–-]\s*/i, '').trim();
  // Trim trailing long parenthetical explanations if headline is long
  if (clean.length > 46) {
    clean = clean.replace(/\s*\([^)]{14,}\)\s*$/, '').trim();
  }
  // If there is a clear separator (" – ", " — ", ": ", "; ") and prefix is meaningful, prefer the concise front part
  if (clean.length > 50) {
    const sepMatch = clean.match(/^(.{14,48}?)(?:\s+[–—-]\s+|:\s+|;\s+)/);
    if (sepMatch) clean = sepMatch[1].trim();
  }
  if (clean.length > 54) {
    clean = `${clean.slice(0, 51).replace(/[\s,;:-]+$/, '')}…`;
  }
  return clean || raw;
}

export const CANONICAL_SGE_LANES = [
  'S1_Rahmen_Peripherie',
  'S2_Band_vorne',
  'S3_Band_hinten',
  'S4_NFC_Erkennung',
  'S5_Objekterkennung',
  'S6_Auswurf',
  'S7_Elektronik_Energie',
  'S8_Anlagen_Software',
  'S9_Benutzeroberflaeche',
] as const;

/** Mandatory SGE & Figure 2 color palette */
export const DEFAULT_SGE_PALETTE: CustomPalette = {
  BASE: {
    bg: '#E2E8F0',
    border: '#64748B',
    text: '#1E293B',
  },
  CV: {
    bg: '#DBEAFE',
    border: '#2563EB',
    text: '#1E3A8A',
  },
  NEW: {
    bg: '#F3E8FF',
    border: '#7C3AED',
    text: '#4C1D95',
  },
  EC: {
    bg: '#FFEDD5',
    border: '#EA580C',
    text: '#7C2D12',
  },
  UD: {
    bg: '#FEF08A',
    border: '#CA8A04',
    text: '#713F12',
  },
  REM: {
    bg: '#FECACA',
    border: '#DC2626',
    text: '#7F1D1D',
    dashed: true,
  },
  KOMBI: {
    bg: '#CCFBF1',
    border: '#0D9488',
    text: '#134E4A',
  },
};

/** Clean high-contrast variation marker colors (for dots, corners, stacked bars, reference badges) */
export const VARIATION_MARKER_COLORS: Record<
  SgeVariationKind | 'BASE',
  { dot: string; bg: string; border: string; text: string }
> = {
  BASE: {
    dot: '#64748B',
    bg: '#F1F5F9',
    border: '#64748B',
    text: '#334155',
  },
  CV: {
    dot: '#2563EB',
    bg: '#DBEAFE',
    border: '#2563EB',
    text: '#1E3A8A',
  },
  AV: {
    dot: '#EA580C',
    bg: '#FFEDD5',
    border: '#EA580C',
    text: '#9A3412',
  },
  PV: {
    dot: '#7C3AED',
    bg: '#F3E8FF',
    border: '#7C3AED',
    text: '#5B21B6',
  },
  REM: {
    dot: '#DC2626',
    bg: '#FEE2E2',
    border: '#DC2626',
    text: '#991B1B',
  },
};

export interface LegendItemMeta {
  group: StatusColorGroup;
  codeLabel: string;
  codeLabelDe?: string;
  title: string;
  subtitle: string;
}

export const ISEM_LEGEND_ITEMS: LegendItemMeta[] = [
  {
    group: 'BASE',
    codeLabel: 'BASE',
    title: 'Referenzsystem',
    subtitle: 'Ausgangsstand / Referenzsystem (G₁)',
  },
  {
    group: 'CV',
    codeLabel: 'CV',
    title: 'Carryover / No Changes',
    subtitle: 'Unveränderte Übernahme (kein Kasten in 2D)',
  },
  {
    group: 'EC',
    codeLabel: 'EC',
    title: 'Engineering Change',
    subtitle: 'Geplante Änderung (EC-AV / EC-PV)',
  },
  {
    group: 'UD',
    codeLabel: 'UD',
    title: 'Unplanned Deviation',
    subtitle: 'Ungeplante Abweichung (UD-AV / UD-PV)',
  },
  {
    group: 'NEW',
    codeLabel: 'NEW',
    title: 'Neu / Extern',
    subtitle: 'Neu hinzugefügtes Element',
  },
  {
    group: 'REM',
    codeLabel: 'REM',
    title: 'Entfernt / Ersetzt',
    subtitle: 'Element entfernt oder abgelöst (gestrichelt)',
  },
];

export interface ModelSgeLegendItemMeta {
  group: SgeVariationFilterGroup;
  codeLabel: string;
  title: string;
  subtitle: string;
  dashed?: boolean;
}

export const MODEL_SGE_LEGEND_ITEMS: ModelSgeLegendItemMeta[] = [
  {
    group: 'BASE',
    codeLabel: 'G₁ Referenz',
    title: 'Referenzsystem',
    subtitle: 'Referenzsystem G₁ (GSD-Abschlussstand)',
  },
  {
    group: 'CV',
    codeLabel: 'CV',
    title: 'Carryover Variation',
    subtitle: 'Übernahmevariation (kein Kasten in 2D)',
  },
  {
    group: 'AV',
    codeLabel: 'AV',
    title: 'Attribute Variation',
    subtitle: 'Attribut-/Eigenschaftsvariation',
  },
  {
    group: 'PV',
    codeLabel: 'PV',
    title: 'Principle Variation',
    subtitle: 'Prinzipvariation (inkl. Neu / Konzeptwechsel)',
  },
  {
    group: 'REM',
    codeLabel: 'REM',
    title: 'Entfernt / Ersetzt',
    subtitle: 'Element entfernt oder abgelöst (gestrichelt)',
    dashed: true,
  },
];

export const SGE_LEGEND_ITEMS: LegendItemMeta[] = [
  ...ISEM_LEGEND_ITEMS,
  {
    group: 'KOMBI',
    codeLabel: 'KOMBI-xx',
    title: 'Funktionsintegration',
    subtitle: 'Verschmolzene RSE',
  },
];

export function statusCodeToSgeFilterGroup(code: StatusCode): SgeVariationFilterGroup {
  switch (code) {
    case 'BASE':
      return 'BASE';
    case 'CV':
      return 'CV';
    case 'EC-AV':
    case 'UD-AV':
      return 'AV';
    case 'REM':
      return 'REM';
    case 'NEW':
    case 'EC-PV':
    case 'UD-PV':
    default:
      return 'PV';
  }
}

/** Returns perspective-strict dot/swatch indicator for active development cards */
export function getPerspectiveMarker(
  code: StatusCode,
  colorMode: ColorMode,
  palette: CustomPalette
): { dot: string; bg: string; border: string; text: string; dashed?: boolean; shortCode: string } {
  if (colorMode === 'planning') {
    const grp = statusCodeToColorGroup(code);
    const sw = palette[grp];
    return {
      dot: sw.border,
      bg: sw.bg,
      border: sw.border,
      text: sw.text,
      dashed: sw.dashed,
      shortCode: grp,
    };
  }
  const sgeGrp = statusCodeToSgeFilterGroup(code);
  const vc = VARIATION_MARKER_COLORS[sgeGrp];
  return {
    dot: vc.dot,
    bg: vc.bg,
    border: vc.border,
    text: vc.text,
    dashed: sgeGrp === 'REM',
    shortCode: sgeGrp === 'BASE' ? 'G₁' : sgeGrp,
  };
}

export const ALL_STATUS_CODES: StatusCode[] = [
  'BASE',
  'CV',
  'NEW',
  'EC-AV',
  'EC-PV',
  'UD-AV',
  'UD-PV',
  'REM',
];

export function statusCodeToVariationKind(code: StatusCode | ''): SgeVariationKind {
  switch (code) {
    case 'CV':
    case 'BASE':
      return 'CV';
    case 'EC-AV':
    case 'UD-AV':
      return 'AV';
    case 'REM':
      return 'REM';
    case 'NEW':
    case 'EC-PV':
    case 'UD-PV':
    default:
      return 'PV';
  }
}

export function isPlannedStatusCode(code: StatusCode): boolean {
  return code !== 'UD-AV' && code !== 'UD-PV';
}

export function statusCodeToColorGroup(code: StatusCode): StatusColorGroup {
  switch (code) {
    case 'BASE':
      return 'BASE';
    case 'CV':
      return 'CV';
    case 'NEW':
      return 'NEW';
    case 'EC-AV':
    case 'EC-PV':
      return 'EC';
    case 'UD-AV':
    case 'UD-PV':
      return 'UD';
    case 'REM':
      return 'REM';
  }
}

/** Formats canonical variation label according to EN (CV/AV/PV) or DE (ÜV/AV/PV) toggle */
export function formatVariationCode(
  kind: SgeVariationKind,
  lang: NomenclatureLang = 'en'
): string {
  if (kind === 'CV') return lang === 'de' ? 'ÜV' : 'CV';
  if (kind === 'AV') return 'AV';
  if (kind === 'PV') return 'PV';
  return lang === 'de' ? 'Entfall' : 'REM';
}

export function formatStatusCodeDisplay(
  code: StatusCode | '',
  lang: NomenclatureLang = 'en'
): string {
  if (!code) return '—';
  if (code === 'CV') return lang === 'de' ? 'ÜV' : 'CV';
  if (code === 'REM') return lang === 'de' ? 'Entfall' : 'REM';
  return code;
}

export function getVariationFullName(
  kind: SgeVariationKind,
  lang: NomenclatureLang = 'en'
): string {
  if (lang === 'de') {
    switch (kind) {
      case 'CV':
        return 'ÜV (Übernahmevariation)';
      case 'AV':
        return 'AV (Attribut-/Eigenschaftsvariation)';
      case 'PV':
        return 'PV (Prinzipvariation)';
      case 'REM':
        return 'Entfall (PV− / Entfernt)';
    }
  }
  switch (kind) {
    case 'CV':
      return 'CV (Carryover Variation)';
    case 'AV':
      return 'AV (Attribute Variation)';
    case 'PV':
      return 'PV (Principle Variation)';
    case 'REM':
      return 'REM (Removed / Principle Variation)';
  }
}

export function derivePlanningCategoryFromStatus(code: StatusCode): string {
  switch (code) {
    case 'BASE':
      return 'Referenzsystem G_1 (Grau)';
    case 'CV':
      return 'Carryover Variation (Blau)';
    case 'NEW':
      return 'Newly added / PV (Violett)';
    case 'EC-AV':
    case 'EC-PV':
      return 'Engineering change (Orange)';
    case 'UD-AV':
    case 'UD-PV':
      return 'Unplanned deviation (Gelb)';
    case 'REM':
      return 'Removed / Entfall (Rot gestrichelt)';
  }
}

export function deriveVariationTypeFromStatus(
  code: StatusCode,
  lang: NomenclatureLang = 'en'
): string {
  if (code === 'BASE') return 'Referenzsystem (G_1)';
  if (code === 'NEW') {
    return lang === 'de' ? 'PV (Prinzipvariation · Neu)' : 'PV (Principle Variation · New)';
  }
  return getVariationFullName(statusCodeToVariationKind(code), lang);
}

export function getSwatchForStatus(
  code: StatusCode | '',
  mode: ColorMode,
  palette: CustomPalette,
  _lifecycle?: string
): PaletteSwatch {
  if (!code) {
    return { bg: '#F8FAFC', border: '#CBD5E1', text: '#64748B' };
  }

  if (mode === 'planning') {
    return palette[statusCodeToColorGroup(code)];
  }

  // variation mode (CV / AV / PV)
  if (code === 'BASE') return VARIATION_MARKER_COLORS.BASE;
  if (code === 'CV') return VARIATION_MARKER_COLORS.CV;
  if (code === 'EC-AV' || code === 'UD-AV') return VARIATION_MARKER_COLORS.AV;
  if (code === 'EC-PV' || code === 'UD-PV' || code === 'NEW') return VARIATION_MARKER_COLORS.PV;
  return { ...VARIATION_MARKER_COLORS.REM, dashed: true };
}

export function getVariationShortLabel(
  code: StatusCode | '',
  lang: NomenclatureLang = 'en'
): string {
  switch (code) {
    case 'BASE':
      return 'G₁';
    case 'CV':
      return lang === 'de' ? 'ÜV' : 'CV';
    case 'NEW':
      return 'PV+';
    case 'EC-AV':
    case 'UD-AV':
      return 'AV';
    case 'EC-PV':
    case 'UD-PV':
      return 'PV';
    case 'REM':
      return lang === 'de' ? 'Entfall' : 'REM';
    default:
      return '—';
  }
}

export function formatLaneCodeAndLabel(raw: string): { code: string; label: string } {
  if (/^S0(?:[_\s-]|$)/i.test(raw.trim())) {
    return { code: 'SM', label: 'Sortiermodul' };
  }
  const match = raw.match(/^([SW]\d+)_(.*)$/i);
  if (match) {
    return {
      code: match[1].toUpperCase(),
      label: match[2]
        .replace(/_/g, ' ')
        .replace(/ae/g, 'ä')
        .replace(/oe/g, 'ö')
        .replace(/ue/g, 'ü')
        .replace('Benutzeroberflache', 'Benutzeroberfläche'),
    };
  }
  return { code: '', label: raw.replace(/_/g, ' ') };
}

export const LANE_DISPLAY_NAMES: Record<string, string> = {
  S1_Rahmen_Peripherie: 'Rahmen & Peripherie',
  S2_Band_vorne: 'Band vorne',
  S3_Band_hinten: 'Band hinten',
  S4_NFC_Erkennung: 'NFC-Erkennung',
  S5_Objekterkennung: 'Objekterkennung',
  S6_Auswurf: 'Auswurf',
  S7_Elektronik_Energie: 'Elektronik & Energie',
  S8_Anlagen_Software: 'Anlagen-Software',
  S9_Benutzeroberflaeche: 'Benutzeroberfläche',
};

export function getLaneDisplayName(spurId: string, dashboardName?: string): string {
  if (/^S0(?:[_\s-]|$)/i.test(spurId.trim())) return 'Sortiermodul';
  if (dashboardName) {
    return dashboardName.replace(/S0\s*Gesamtsystem/gi, 'Sortiermodul');
  }
  if (LANE_DISPLAY_NAMES[spurId]) return LANE_DISPLAY_NAMES[spurId];
  return formatLaneCodeAndLabel(spurId).label;
}

export interface EdgeStyleConfig {
  label: string;
  shortLabel: string;
  strokeLight: string;
  strokeDark: string;
  strokeWidth: number;
  dashArray?: string;
  badgeClass: string;
}

export const EDGE_STYLES: Record<EdgeCategory, EdgeStyleConfig> = {
  optimization: {
    label: 'Weiterentwicklung (Optimierung)',
    shortLabel: 'Optimierung',
    strokeLight: '#2563EB',
    strokeDark: '#60A5FA',
    strokeWidth: 2.2,
    badgeClass:
      'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/80',
  },
  bugfix: {
    label: 'Problembehebung (Fehler-Reaktion)',
    shortLabel: 'Problembehebung',
    strokeLight: '#DC2626',
    strokeDark: '#F87171',
    strokeWidth: 2.6,
    badgeClass:
      'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/80',
  },
  paradigmShift: {
    label: 'Konzeptwechsel (Paradigmenbruch)',
    shortLabel: 'Konzeptwechsel',
    strokeLight: '#7C3AED',
    strokeDark: '#A78BFA',
    strokeWidth: 3.4,
    badgeClass:
      'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/80',
  },
  transfer: {
    label: 'Konzept-Transfer (Bewährte Lösung übernehmen)',
    shortLabel: 'Konzept-Transfer',
    strokeLight: '#16A34A',
    strokeDark: '#4ADE80',
    strokeWidth: 2.4,
    dashArray: '8 4',
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80',
  },
  crossLane: {
    label: 'Spurübergreifende Wirkbeziehung (Löst Problem in anderer Spur)',
    shortLabel: 'Spurübergreifend',
    strokeLight: '#D97706',
    strokeDark: '#FBBF24',
    strokeWidth: 2.6,
    dashArray: '2.5 4.5',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80',
  },
  milestoneTest: {
    label: 'Meilenstein-Erprobung (Praxistest)',
    shortLabel: 'Erprobung',
    strokeLight: '#64748B',
    strokeDark: '#94A3B8',
    strokeWidth: 2.0,
    dashArray: '5 4',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
};
