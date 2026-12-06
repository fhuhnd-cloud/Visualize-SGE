import {
  CardLifecycleStatus,
  ColorMode,
  CustomPalette,
  EdgeCategory,
  EdgeLayer,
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

export function getOverallSystemName(lang: NomenclatureLang = 'de'): string {
  return lang === 'en' ? 'Washing & Sorting System' : OVERALL_SYSTEM_NAME;
}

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

export function getSystemDomains(lang: NomenclatureLang = 'de'): SystemDomainMeta[] {
  if (lang === 'en') {
    return [
      {
        id: 'waschanlage',
        code: 'WA',
        title: 'Washing System',
        subtitle: "Subsystems & RSEs (Miles' Scope)",
      },
      {
        id: 'sortiermodul',
        code: 'SM',
        title: 'Sorting Module',
        subtitle: 'System Lanes S1–S9 (Duckomat Sorting)',
      },
    ];
  }
  return SYSTEM_DOMAINS;
}

export function resolveLaneSystemDomain(
  spurId: string,
  explicitDomain?: string
): SystemDomainId {
  const exp = (explicitDomain || '').trim().toLowerCase();
  if (exp.includes('wasch') || exp.includes('wash') || exp === 'wa') return 'waschanlage';
  if (exp.includes('sortier') || exp.includes('sort') || exp === 'sm') return 'sortiermodul';
  const raw = spurId.trim().toLowerCase();
  if (raw.startsWith('w') && /^w\d+/.test(raw)) return 'waschanlage';
  if (raw.includes('wasch') || raw.includes('wash')) return 'waschanlage';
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

/** Normalizes SGE generation codes like "E_{2,1}", "E_2,1", "E₂,₁", "G_1", "G₁" for reliable matching */
export function normalizeSgeCodeKey(raw: string): string {
  const unicodeToAscii: Record<string, string> = {
    '₀': '0',
    '₁': '1',
    '₂': '2',
    '₃': '3',
    '₄': '4',
    '₅': '5',
    '₆': '6',
    '₇': '7',
    '₈': '8',
    '₉': '9',
    '₋': '-',
    '₊': '+',
  };
  const ascii = raw
    .trim()
    .split('')
    .map((ch) => unicodeToAscii[ch] ?? ch)
    .join('')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, '');
  // Normalize E2,1 -> e_2,1 and G1 -> g_1
  const match = ascii.match(/^([GE])_?(\d+(?:,\d+)?)$/i);
  if (match) {
    return `${match[1].toLowerCase()}_${match[2]}`;
  }
  return ascii.toLowerCase();
}

/** Strips legacy version prefixes like "v0.0 ", "v1.1 ", "v2.2 " or leading SGE codes ("G_1 ", "E_2,1 ", "E_{2,1} ") from phase names */
export function stripVersionPrefix(phaseName: string): string {
  const stripped = phaseName
    .replace(/^(?:v\d+\.\d+|[GE]_?\{?\d+(?:,\d+)?\}?)\s*[-–:]?\s*/i, '')
    .trim();
  return stripped || phaseName.trim();
}

/** Strips leading "R" from RSE identifiers for clean Kennungen (e.g. "R3.1" -> "3.1", "R3.7" -> "3.7") */
export function stripRsePrefix(rseId: string): string {
  return rseId.trim().replace(/^R(?=\d)/i, '');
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

/** Mandatory SGE & Figure 2 color palette (vivid saturated fills; UD yellow intentionally preserved unchanged!) */
export const DEFAULT_SGE_PALETTE: CustomPalette = {
  BASE: {
    bg: '#CBD5E1',
    border: '#475569',
    text: '#0F172A',
  },
  CV: {
    bg: '#93C5FD',
    border: '#1D4ED8',
    text: '#1E3A8A',
  },
  NEW: {
    bg: '#D8B4FE',
    border: '#6D28D9',
    text: '#4C1D95',
  },
  EC: {
    bg: '#FDBA74',
    border: '#C2410C',
    text: '#7C2D12',
  },
  UD: {
    bg: '#FEF08A',
    border: '#CA8A04',
    text: '#713F12',
  },
  REM: {
    bg: '#FCA5A5',
    border: '#B91C1C',
    text: '#7F1D1D',
    dashed: true,
  },
  KOMBI: {
    bg: '#5EEAD4',
    border: '#0D9488',
    text: '#115E59',
  },
};

/** Clean high-contrast saturated SGE variation marker colors (bars, tags, reference badges) */
export const VARIATION_MARKER_COLORS: Record<
  SgeVariationKind | 'BASE',
  { dot: string; bg: string; border: string; text: string }
> = {
  BASE: {
    dot: '#475569',
    bg: '#CBD5E1',
    border: '#475569',
    text: '#0F172A',
  },
  CV: {
    dot: '#1D4ED8',
    bg: '#93C5FD',
    border: '#1D4ED8',
    text: '#1E3A8A',
  },
  AV: {
    dot: '#C2410C',
    bg: '#FDBA74',
    border: '#C2410C',
    text: '#7C2D12',
  },
  PV: {
    dot: '#6D28D9',
    bg: '#D8B4FE',
    border: '#6D28D9',
    text: '#4C1D95',
  },
  REM: {
    dot: '#B91C1C',
    bg: '#FCA5A5',
    border: '#B91C1C',
    text: '#7F1D1D',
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
    subtitle: 'Referenzsystem G₁ (GSD-Abschluss)',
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

export function getIsemLegendItems(lang: NomenclatureLang = 'de'): LegendItemMeta[] {
  if (lang !== 'en') return ISEM_LEGEND_ITEMS;
  return [
    {
      group: 'BASE',
      codeLabel: 'BASE',
      title: 'Reference System',
      subtitle: 'Baseline / Reference System (G₁)',
    },
    {
      group: 'CV',
      codeLabel: 'CV',
      title: 'Carryover / No Changes',
      subtitle: 'Unchanged carryover (no box in 2D)',
    },
    {
      group: 'EC',
      codeLabel: 'EC',
      title: 'Engineering Change',
      subtitle: 'Planned change (EC-AV / EC-PV)',
    },
    {
      group: 'UD',
      codeLabel: 'UD',
      title: 'Unplanned Deviation',
      subtitle: 'Unplanned deviation (UD-AV / UD-PV)',
    },
    {
      group: 'NEW',
      codeLabel: 'NEW',
      title: 'New / External',
      subtitle: 'Newly added element',
    },
    {
      group: 'REM',
      codeLabel: 'REM',
      title: 'Removed / Replaced',
      subtitle: 'Element removed or superseded (dashed)',
    },
  ];
}

export function getModelSgeLegendItems(lang: NomenclatureLang = 'de'): ModelSgeLegendItemMeta[] {
  if (lang !== 'en') return MODEL_SGE_LEGEND_ITEMS;
  return [
    {
      group: 'BASE',
      codeLabel: 'G₁ Reference',
      title: 'Reference System',
      subtitle: 'Reference System G₁ (GSD Completion)',
    },
    {
      group: 'CV',
      codeLabel: 'CV',
      title: 'Carryover Variation',
      subtitle: 'Carryover variation (no box in 2D)',
    },
    {
      group: 'AV',
      codeLabel: 'AV',
      title: 'Attribute Variation',
      subtitle: 'Attribute / property variation',
    },
    {
      group: 'PV',
      codeLabel: 'PV',
      title: 'Principle Variation',
      subtitle: 'Principle variation (incl. New / concept change)',
    },
    {
      group: 'REM',
      codeLabel: 'REM',
      title: 'Removed / Replaced',
      subtitle: 'Element removed or superseded (dashed)',
      dashed: true,
    },
  ];
}

export function getSgeLegendItems(lang: NomenclatureLang = 'de'): LegendItemMeta[] {
  if (lang !== 'en') return SGE_LEGEND_ITEMS;
  return [
    ...getIsemLegendItems('en'),
    {
      group: 'KOMBI',
      codeLabel: 'KOMBI-xx',
      title: 'Function Integration',
      subtitle: 'Merged RSEs',
    },
  ];
}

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
  if (code === 'BASE') {
    return lang === 'en' ? 'Reference System (G_1)' : 'Referenzsystem (G_1)';
  }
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

export const LANE_DISPLAY_NAMES_EN: Record<string, string> = {
  S1_Rahmen_Peripherie: 'Frame & Peripherals',
  S2_Band_vorne: 'Front Conveyor',
  S3_Band_hinten: 'Rear Conveyor',
  S4_NFC_Erkennung: 'NFC Detection',
  S5_Objekterkennung: 'Object Detection',
  S6_Auswurf: 'Ejection',
  S7_Elektronik_Energie: 'Electronics & Power',
  S8_Anlagen_Software: 'System Software',
  S9_Benutzeroberflaeche: 'User Interface',
  W1_Waschmodul: 'Washing Module',
};

export function formatLaneCodeAndLabel(
  raw: string,
  lang: NomenclatureLang = 'de'
): { code: string; label: string } {
  if (/^S0(?:[_\s-]|$)/i.test(raw.trim())) {
    return { code: 'SM', label: lang === 'en' ? 'Sorting Module' : 'Sortiermodul' };
  }
  const match = raw.match(/^([SW]\d+)_(.*)$/i);
  if (match) {
    if (lang === 'en' && LANE_DISPLAY_NAMES_EN[raw]) {
      return { code: match[1].toUpperCase(), label: LANE_DISPLAY_NAMES_EN[raw] };
    }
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

export function getLaneDisplayName(
  spurId: string,
  dashboardName?: string,
  lang: NomenclatureLang = 'de'
): string {
  if (/^S0(?:[_\s-]|$)/i.test(spurId.trim())) {
    return lang === 'en' ? 'Sorting Module' : 'Sortiermodul';
  }
  if (lang === 'en') {
    if (dashboardName) {
      const normalized = dashboardName
        .replace(/S0\s*Gesamtsystem/gi, 'Sorting Module')
        .replace(/Sortiermodul/gi, 'Sorting Module')
        .replace(/Wasch- und Sortieranlage/gi, 'Washing & Sorting System')
        .replace(/Waschmodul/gi, 'Washing Module');
      if (normalized !== LANE_DISPLAY_NAMES[spurId]) {
        return normalized;
      }
    }
    if (LANE_DISPLAY_NAMES_EN[spurId]) return LANE_DISPLAY_NAMES_EN[spurId];
    return formatLaneCodeAndLabel(spurId, 'en').label;
  }
  if (dashboardName) {
    return dashboardName.replace(/S0\s*Gesamtsystem/gi, 'Sortiermodul');
  }
  if (LANE_DISPLAY_NAMES[spurId]) return LANE_DISPLAY_NAMES[spurId];
  return formatLaneCodeAndLabel(spurId, 'de').label;
}

export interface EdgeStyleConfig {
  layer: EdgeLayer;
  layerLabel: string;
  label: string;
  shortLabel: string;
  strokeLight: string;
  strokeDark: string;
  strokeWidth: number;
  defaultOpacity: number;
  dashArray?: string;
  badgeClass: string;
}

export const FLOW_EDGE_CATEGORIES: EdgeCategory[] = ['revised', 'carriedOver'];
export const CAUSAL_EDGE_CATEGORIES: EdgeCategory[] = ['problemFor', 'enables'];
export const ALL_EDGE_CATEGORIES: EdgeCategory[] = [
  'problemFor',
  'enables',
  'revised',
  'carriedOver',
];

/**
 * Distinct high-contrast color palette for KOMBI combinations.
 * Guarantees:
 * - Different KOMBI IDs within the same generation receive different colors.
 * - The same KOMBI ID receives the exact same color across all generations.
 */
export const KOMBI_DISTINCT_COLORS: {
  stroke: string;
  bg: string;
  text: string;
  darkStroke: string;
}[] = [
  { stroke: '#0D9488', bg: '#CCFBF1', text: '#115E59', darkStroke: '#2DD4BF' }, // Teal
  { stroke: '#7C3AED', bg: '#EDE9FE', text: '#5B21B6', darkStroke: '#A78BFA' }, // Violet
  { stroke: '#DB2777', bg: '#FCE7F3', text: '#9D174D', darkStroke: '#F472B6' }, // Pink
  { stroke: '#0284C7', bg: '#E0F2FE', text: '#075985', darkStroke: '#38BDF8' }, // Sky
  { stroke: '#D97706', bg: '#FEF3C7', text: '#92400E', darkStroke: '#FBBF24' }, // Amber
  { stroke: '#4F46E5', bg: '#E0E7FF', text: '#3730A3', darkStroke: '#818CF8' }, // Indigo
  { stroke: '#E11D48', bg: '#FFE4E6', text: '#9F1239', darkStroke: '#FB7185' }, // Rose
  { stroke: '#059669', bg: '#D1FAE5', text: '#065F46', darkStroke: '#34D399' }, // Emerald
  { stroke: '#9333EA', bg: '#F3E8FF', text: '#6B21A8', darkStroke: '#C084FC' }, // Purple
  { stroke: '#EA580C', bg: '#FFEDD5', text: '#9A3412', darkStroke: '#FB923C' }, // Orange
  { stroke: '#0891B2', bg: '#CFFAFE', text: '#155E75', darkStroke: '#22D3EE' }, // Cyan
  { stroke: '#65A30D', bg: '#ECFCCB', text: '#3F6212', darkStroke: '#A3E635' }, // Lime
];

/** Builds a deterministic color map keyed by kombiId across all generations */
export function buildKombiColorMap(
  kombiIds: Iterable<string>
): Map<string, (typeof KOMBI_DISTINCT_COLORS)[number]> {
  const uniqueSorted = Array.from(new Set(Array.from(kombiIds).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, 'de', { numeric: true })
  );
  const map = new Map<string, (typeof KOMBI_DISTINCT_COLORS)[number]>();
  uniqueSorted.forEach((kId, idx) => {
    map.set(kId, KOMBI_DISTINCT_COLORS[idx % KOMBI_DISTINCT_COLORS.length]);
  });
  return map;
}

export function getKombiColor(
  kombiId: string,
  colorMap: Map<string, (typeof KOMBI_DISTINCT_COLORS)[number]>
): (typeof KOMBI_DISTINCT_COLORS)[number] {
  const existing = colorMap.get(kombiId);
  if (existing) return existing;
  // Deterministic fallback hash if an ad-hoc kombiId appears
  let hash = 0;
  for (let i = 0; i < kombiId.length; i++) {
    hash = (hash * 31 + kombiId.charCodeAt(i)) >>> 0;
  }
  return KOMBI_DISTINCT_COLORS[hash % KOMBI_DISTINCT_COLORS.length];
}

/**
 * Removes specific hardware/model designations from RSE headings while preserving functional titles.
 * (Model designations remain allowed inside descriptions, just not in RSE headings.)
 */
export function stripModelFromRseHeading(raw: string): string {
  let out = raw.trim();
  // Remove model-specific parenthetical clauses at the end of RSE headings
  out = out
    .replace(/\s*\((?:Modelcraft\s+RB\d+|PN532(?:,\s*I2C\s*0x[0-9A-Fa-f]+)?|MASTER\s+DS\d+\s*TG|Arduino\s+Nano|Raspberry\s+Pi|L298N|Nano\s*[↔<>-]+\s*Pi\s*\/\s*Laptop|Pi\s*\/\s*Laptop)\)\s*$/i, '')
    .replace(/\(\s*HC-SR04\s*,\s*/i, '(')
    .replace(/\s*\(\s*HC-SR04\s*\)\s*/i, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return out || raw.trim();
}

export interface ArrowBoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
  cx: number;
  cy: number;
}

export interface ArrowGeometryOptions {
  sameNode?: boolean;
  sameColumn?: boolean;
  yOffsetSrc?: number;
  yOffsetDst?: number;
  /** Lateral curve offset in px for separating overlapping / parallel paths */
  lateralOffset?: number;
  /** Vertical arch in px for multi-column same-row jumps to avoid overlapping row arrows */
  archOffset?: number;
  /** Arrowhead length along arrival tangent (default 8.5px) */
  headLength?: number;
  /** Half-width of the arrowhead base perpendicular to arrival tangent (default 3.8px) */
  headHalfWidth?: number;
}

export interface ArrowGeometryResult {
  /** SVG path stopping cleanly at the exact midpoint of the arrowhead base */
  path: string;
  /** Full SVG path reaching the tip (for hit-testing) */
  hitPath: string;
  /** Explicit SVG `<polygon points="...">` triangle whose base is strictly 90° to the arrival tangent */
  headPoints: string;
  tipX: number;
  tipY: number;
}

function fmtCoord(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function buildPerpendicularHead(
  tipX: number,
  tipY: number,
  ux: number,
  uy: number,
  headLength: number,
  headHalfWidth: number
): { baseX: number; baseY: number; headPoints: string } {
  const baseX = tipX - ux * headLength;
  const baseY = tipY - uy * headLength;
  // Unit perpendicular vector (exact 90° to incoming arrow line)
  const px = -uy;
  const py = ux;
  const b1X = baseX + px * headHalfWidth;
  const b1Y = baseY + py * headHalfWidth;
  const b2X = baseX - px * headHalfWidth;
  const b2Y = baseY - py * headHalfWidth;
  return {
    baseX,
    baseY,
    headPoints: `${fmtCoord(tipX)},${fmtCoord(tipY)} ${fmtCoord(b1X)},${fmtCoord(b1Y)} ${fmtCoord(b2X)},${fmtCoord(b2Y)}`,
  };
}

function buildCubicWithPerpendicularHead(
  p0x: number,
  p0y: number,
  p1x: number,
  p1y: number,
  p2x: number,
  p2y: number,
  p3x: number,
  p3y: number,
  headLength: number,
  headHalfWidth: number
): ArrowGeometryResult {
  let tx = p3x - p2x;
  let ty = p3y - p2y;
  let len = Math.hypot(tx, ty);
  if (len < 0.01) {
    tx = p3x - p0x;
    ty = p3y - p0y;
    len = Math.hypot(tx, ty) || 1;
  }
  const ux = tx / len;
  const uy = ty / len;
  const { baseX, baseY, headPoints } = buildPerpendicularHead(
    p3x,
    p3y,
    ux,
    uy,
    headLength,
    headHalfWidth
  );
  // Keep final control point strictly collinear behind base so the curve enters the base at exact 90°
  const adjLen = Math.max(8, len - headLength);
  const p2AdjX = baseX - ux * adjLen;
  const p2AdjY = baseY - uy * adjLen;

  const path = `M ${fmtCoord(p0x)} ${fmtCoord(p0y)} C ${fmtCoord(p1x)} ${fmtCoord(p1y)}, ${fmtCoord(p2AdjX)} ${fmtCoord(p2AdjY)}, ${fmtCoord(baseX)} ${fmtCoord(baseY)}`;
  const hitPath = `M ${fmtCoord(p0x)} ${fmtCoord(p0y)} C ${fmtCoord(p1x)} ${fmtCoord(p1y)}, ${fmtCoord(p2x)} ${fmtCoord(p2y)}, ${fmtCoord(p3x)} ${fmtCoord(p3y)}`;
  return { path, hitPath, headPoints, tipX: p3x, tipY: p3y };
}

/**
 * Computes exact SVG arrow geometry with:
 * - Same-column S-curve routing (exits RIGHT edge -> sweeps smoothly left -> enters LEFT edge)
 * - Parallel / arch offsets to prevent overlapping arrows
 * - Explicit arrowhead polygon whose base is mathematically 90° perpendicular to the arrival tangent
 */
export function computeArrowGeometry(
  src: ArrowBoxRect,
  dst: ArrowBoxRect,
  options: ArrowGeometryOptions = {}
): ArrowGeometryResult {
  const {
    sameNode = false,
    sameColumn = false,
    yOffsetSrc = 0,
    yOffsetDst = 0,
    lateralOffset = 0,
    archOffset = 0,
    headLength = 8.5,
    headHalfWidth = 3.8,
  } = options;

  const clampSrcY = Math.max(
    -Math.min(18, src.height * 0.34),
    Math.min(Math.min(18, src.height * 0.34), yOffsetSrc)
  );
  const clampDstY = Math.max(
    -Math.min(18, dst.height * 0.34),
    Math.min(Math.min(18, dst.height * 0.34), yOffsetDst)
  );

  if (sameNode) {
    const x1 = src.left + src.width * 0.28 + lateralOffset * 0.35;
    const x2 = src.left + src.width * 0.72 + lateralOffset * 0.35;
    const y = src.top;
    const loopH = 24 + Math.abs(lateralOffset);
    return buildCubicWithPerpendicularHead(
      x1,
      y,
      x1,
      y - loopH,
      x2,
      y - loopH,
      x2,
      y,
      headLength,
      headHalfWidth
    );
  }

  // Same-column S-curve: sleek, low-curvature single cubic Bézier exiting horizontally RIGHT of src
  // and entering horizontally LEFT of dst (no forced horizontal midpoint shelf or heavy side bulges!)
  if (sameColumn) {
    const x1 = src.right;
    const y1 = src.cy + clampSrcY;
    const x2 = dst.left;
    const y2 = dst.cy + clampDstY;
    const absDy = Math.abs(y2 - y1);

    // Arrival at dst.left is strictly horizontal rightward (+1, 0), so arrowhead base is exact 90° vertical
    const { baseX, baseY, headPoints } = buildPerpendicularHead(
      x2,
      y2,
      1,
      0,
      headLength,
      headHalfWidth
    );

    // Gentle horizontal handle length proportional to vertical span (+ subtle stagger only when colliding)
    const baseHandle = Math.max(22, Math.min(64, absDy * 0.24 + 18));
    const handleOut = Math.max(18, baseHandle + lateralOffset * 0.9);
    const handleIn = Math.max(18, baseHandle + lateralOffset * 0.9);

    const p1x = x1 + handleOut;
    const p2x = baseX - handleIn;
    const p2HitX = x2 - handleIn;

    const path = `M ${fmtCoord(x1)} ${fmtCoord(y1)} C ${fmtCoord(p1x)} ${fmtCoord(y1)}, ${fmtCoord(p2x)} ${fmtCoord(baseY)}, ${fmtCoord(baseX)} ${fmtCoord(baseY)}`;
    const hitPath = `M ${fmtCoord(x1)} ${fmtCoord(y1)} C ${fmtCoord(p1x)} ${fmtCoord(y1)}, ${fmtCoord(p2HitX)} ${fmtCoord(y2)}, ${fmtCoord(x2)} ${fmtCoord(y2)}`;
    return { path, hitPath, headPoints, tipX: x2, tipY: y2 };
  }

  const goingRight = src.cx <= dst.cx;
  const x1 = goingRight ? src.right : src.left;
  const y1 = src.cy + clampSrcY;
  const x2 = goingRight ? dst.left : dst.right;
  const y2 = dst.cy + clampDstY;
  const horiz = Math.abs(x2 - x1);
  const dy = y2 - y1;
  const absDy = Math.abs(dy);

  // Multi-column same-row arch so long horizontal jumps never sit directly on top of intermediate row arrows
  if (Math.abs(archOffset) > 0.5 && absDy < 14) {
    const dxArch = Math.max(40, horiz * 0.34);
    const p1x = goingRight ? x1 + dxArch : x1 - dxArch;
    const p2x = goingRight ? x2 - dxArch : x2 + dxArch;
    return buildCubicWithPerpendicularHead(
      x1,
      y1,
      p1x,
      y1 + archOffset,
      p2x,
      y2 + archOffset,
      x2,
      y2,
      headLength,
      headHalfWidth
    );
  }

  const dx = Math.max(38, horiz * 0.45 + lateralOffset);
  const steepness = absDy / Math.max(1, horiz);

  // When arriving steeply (steepness > 0.55), angle the incoming tangent smoothly up to ~24°
  let arrivalYOffset = 0;
  let departYOffset = 0;
  let targetYAdjust = 0;
  if (steepness > 0.55) {
    const t = Math.min(1, (steepness - 0.55) / 2.5);
    const maxTangentRatio = 0.46; // tan(~24.7°)
    arrivalYOffset = Math.sign(dy) * Math.min(dx * maxTangentRatio, absDy * (0.14 + 0.18 * t));
    departYOffset = Math.sign(dy) * Math.min(dx * 0.28, absDy * (0.08 + 0.1 * t));
    targetYAdjust = Math.sign(dy) * Math.min(Math.max(2, dst.height * 0.18), absDy * 0.03 * t);
  }

  const endY = y2 - targetYAdjust;
  const p1x = goingRight ? x1 + dx : x1 - dx;
  const p2x = goingRight ? x2 - dx : x2 + dx;
  return buildCubicWithPerpendicularHead(
    x1,
    y1,
    p1x,
    y1 + departYOffset,
    p2x,
    endY - arrivalYOffset,
    x2,
    endY,
    headLength,
    headHalfWidth
  );
}

/** Backward-compatible path helper delegating to computeArrowGeometry */
export function computeArrowBezierPath(
  src: ArrowBoxRect,
  dst: ArrowBoxRect,
  sameNode: boolean,
  sameColumn: boolean,
  yOffsetSrc = 0,
  yOffsetDst = 0
): string {
  return computeArrowGeometry(src, dst, {
    sameNode,
    sameColumn,
    yOffsetSrc,
    yOffsetDst,
  }).hitPath;
}

/** Builds a clean non-overlapping layered outline shadow for 1 or multiple KOMBI highlight colors */
export function buildKombiOutlineBoxShadow(
  colors: string[],
  compact = false
): string | undefined {
  if (colors.length === 0) return undefined;
  const unique = Array.from(new Set(colors));
  const step = compact ? 1.8 : 2.2;
  return unique
    .map((c, idx) => {
      const spread = Number(((idx + 1) * step).toFixed(1));
      return `0 0 0 ${spread}px ${c}`;
    })
    .join(', ');
}

/** Canonical two-layer arrow taxonomy (Schicht A: Entwicklungsfluss, Schicht B: Kausale Wirkbeziehungen) */
export const EDGE_STYLES: Record<EdgeCategory, EdgeStyleConfig> = {
  revised: {
    layer: 'flow',
    layerLabel: 'Entwicklungsfluss',
    label: 'überarbeitet (Entwicklungsfluss)',
    shortLabel: 'überarbeitet',
    strokeLight: '#94A3B8',
    strokeDark: '#64748B',
    strokeWidth: 1.5,
    defaultOpacity: 0.55,
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  carriedOver: {
    layer: 'flow',
    layerLabel: 'Entwicklungsfluss',
    label: 'übernommen (Weiterführung / Konzept-Transfer)',
    shortLabel: 'übernommen',
    strokeLight: '#3B82F6',
    strokeDark: '#60A5FA',
    strokeWidth: 1.8,
    defaultOpacity: 0.65,
    dashArray: '6 3',
    badgeClass:
      'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/80',
  },
  problemFor: {
    layer: 'causal',
    layerLabel: 'Wirkbeziehung',
    label: 'Problem für / erfordert',
    shortLabel: 'Problem für / erfordert',
    strokeLight: '#EA580C',
    strokeDark: '#FB923C',
    strokeWidth: 2.5,
    defaultOpacity: 0.9,
    badgeClass:
      'bg-orange-50 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/80',
  },
  enables: {
    layer: 'causal',
    layerLabel: 'Wirkbeziehung',
    label: 'ermöglicht / begünstigt',
    shortLabel: 'ermöglicht / begünstigt',
    strokeLight: '#16A34A',
    strokeDark: '#4ADE80',
    strokeWidth: 2.5,
    defaultOpacity: 0.9,
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80',
  },
  combinedWith: {
    layer: 'causal',
    layerLabel: 'Wirkbeziehung',
    label: 'kombiniert mit (KOMBI-Integration)',
    shortLabel: 'kombiniert mit',
    strokeLight: '#0D9488',
    strokeDark: '#14B8A6',
    strokeWidth: 2.6,
    defaultOpacity: 0.92,
    dashArray: '5 3',
    badgeClass:
      'bg-teal-50 text-teal-800 border-teal-300 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800/80',
  },
};

export const ARROW_TYPE_OPTIONS: { category: EdgeCategory; label: string; layer: EdgeLayer }[] = [
  { category: 'problemFor', label: 'Problem für / erfordert', layer: 'causal' },
  { category: 'enables', label: 'ermöglicht / begünstigt', layer: 'causal' },
  { category: 'revised', label: 'überarbeitet', layer: 'flow' },
  { category: 'carriedOver', label: 'übernommen', layer: 'flow' },
];

export function getEdgeStyle(
  cat: EdgeCategory,
  lang: NomenclatureLang = 'de'
): EdgeStyleConfig {
  const base = EDGE_STYLES[cat];
  if (lang !== 'en') return base;
  switch (cat) {
    case 'revised':
      return {
        ...base,
        layerLabel: 'Development Flow',
        label: 'revised (Development Flow)',
        shortLabel: 'revised',
      };
    case 'carriedOver':
      return {
        ...base,
        layerLabel: 'Development Flow',
        label: 'carried over (Continuation / Concept Transfer)',
        shortLabel: 'carried over',
      };
    case 'problemFor':
      return {
        ...base,
        layerLabel: 'Causal Relationship',
        label: 'problem for / requires',
        shortLabel: 'problem for / requires',
      };
    case 'enables':
      return {
        ...base,
        layerLabel: 'Causal Relationship',
        label: 'enables / favors',
        shortLabel: 'enables / favors',
      };
    case 'combinedWith':
      return {
        ...base,
        layerLabel: 'Causal Relationship',
        label: 'combined with (KOMBI integration)',
        shortLabel: 'combined with',
      };
  }
}

export function getArrowTypeOptions(
  lang: NomenclatureLang = 'de'
): { category: EdgeCategory; label: string; layer: EdgeLayer }[] {
  if (lang !== 'en') return ARROW_TYPE_OPTIONS;
  return [
    { category: 'problemFor', label: 'problem for / requires', layer: 'causal' },
    { category: 'enables', label: 'enables / favors', layer: 'causal' },
    { category: 'revised', label: 'revised', layer: 'flow' },
    { category: 'carriedOver', label: 'carried over', layer: 'flow' },
  ];
}
