/**
 * Clean, high-DPI PNG exporter for the active SGE visualization.
 *
 * - Clones the active visualization DOM (including inline SVGs for arrows & KOMBI lines).
 * - Strips every element marked with `data-export-hide="true"` (toolbar buttons, edit icons,
 *   deep-dive layer toggles, collapse chevrons, scroll buttons, etc.) so ONLY the clean
 *   visualization is exported.
 * - Normalizes Swimlane zoom transforms to 100% natural scale so header columns and grid
 *   columns align pixel-for-pixel even when the user is zoomed in/out or scrolled.
 * - Embeds all same-origin document stylesheets (Tailwind v4 + custom rules) and renders
 *   via SVG foreignObject -> high-DPI Canvas -> PNG download.
 */

import {
  ArrowDisplayMode,
  ColorMode,
  CustomPalette,
  DetailLevel,
  EdgeCategory,
  NomenclatureLang,
  SgeVariationFilterGroup,
  StatusColorGroup,
  WorkspaceView,
} from '../types/sge';
import {
  EDGE_STYLES,
  VARIATION_MARKER_COLORS,
  formatVariationCode,
} from './sgeVisualConfig';
import {
  getEdgeShortLabel,
  getIsemCategoryTitle,
  getLifecycleLabel,
  getSgeCategoryTitle,
  tr,
} from './i18n';

export type ImageExportMode =
  | 'view-with-legend'
  | 'view-without-legend'
  | 'legend-row'
  | 'legend-box';

export interface ExportVisualizationOptions {
  fileName: string;
  darkMode: boolean;
  mode: ImageExportMode;
  colorMode: ColorMode;
  palette: CustomPalette;
  /** Optional explicit background fill */
  backgroundColor?: string;
  /** Active UI language ('de' | 'en') for legend & labels */
  lang?: NomenclatureLang;
  /** Current view & filter state so the export legend shows ONLY actually visible/active items */
  activeView?: WorkspaceView;
  detailLevel?: DetailLevel;
  showMinimalColors?: boolean;
  showKombiLines?: boolean;
  showCvCards?: boolean;
  arrowMode?: ArrowDisplayMode;
  activeColorFilters?: StatusColorGroup[];
  activeVariationFilters?: SgeVariationFilterGroup[];
  /** Optional CSS selector to export a specific section instead of the entire view */
  targetSelector?: string;
  /** Legend scope: 'view' (full active view) or 'matrix-chart' (color-code legend for the stacked bar chart only) */
  legendScope?: 'view' | 'matrix-chart';
  /** Strip active/selected generation or row highlights in the export clone (default: true) */
  neutralizeSelection?: boolean;
}

const LEGEND_ARROW_CATEGORIES: EdgeCategory[] = [
  'problemFor',
  'enables',
  'revised',
  'carriedOver',
];

function createCategoryChipEl(
  code: string,
  title: string,
  style: { bg: string; border: string; text: string; dashed?: boolean },
  large = false
): HTMLSpanElement {
  const chip = document.createElement('span');
  chip.style.display = 'inline-flex';
  chip.style.alignItems = 'center';
  chip.style.gap = large ? '6px' : '4px';
  chip.style.borderRadius = '6px';
  chip.style.borderWidth = '1px';
  chip.style.borderStyle = style.dashed ? 'dashed' : 'solid';
  chip.style.borderColor = style.border;
  chip.style.backgroundColor = style.bg;
  chip.style.color = style.text;
  chip.style.padding = large ? '4px 10px' : '2px 8px';
  chip.style.fontSize = large ? '12.5px' : '10.5px';
  chip.style.lineHeight = '1.35';
  chip.style.fontWeight = '600';
  chip.style.whiteSpace = 'nowrap';

  const codeSpan = document.createElement('span');
  codeSpan.textContent = code;
  codeSpan.style.fontFamily = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  codeSpan.style.fontSize = large ? '12.5px' : '10px';
  codeSpan.style.fontWeight = '800';

  const titleSpan = document.createElement('span');
  titleSpan.textContent = title;
  titleSpan.style.fontWeight = '500';
  titleSpan.style.opacity = '0.95';

  chip.appendChild(codeSpan);
  chip.appendChild(titleSpan);
  return chip;
}

function createLifecycleChipEl(
  label: string,
  kind: 'final' | 'revised' | 'removed',
  darkMode: boolean
): HTMLSpanElement {
  const chip = document.createElement('span');
  chip.textContent = label;
  chip.style.display = 'inline-flex';
  chip.style.alignItems = 'center';
  chip.style.borderRadius = '6px';
  chip.style.borderWidth = '1.5px';
  chip.style.borderStyle = kind === 'removed' ? 'dashed' : 'solid';
  chip.style.padding = '2px 8px';
  chip.style.fontSize = '10.5px';
  chip.style.lineHeight = '1.35';
  chip.style.fontWeight = '600';
  chip.style.whiteSpace = 'nowrap';

  if (kind === 'final') {
    chip.style.borderColor = '#059669';
    chip.style.backgroundColor = darkMode ? 'rgba(6, 78, 59, 0.45)' : 'rgba(236, 253, 245, 0.9)';
    chip.style.color = darkMode ? '#A7F3D0' : '#064E3B';
  } else {
    chip.style.borderColor = '#64748B';
    chip.style.backgroundColor = darkMode ? '#0F172A' : '#FFFFFF';
    chip.style.color = darkMode ? '#E2E8F0' : '#1E293B';
  }
  return chip;
}

function createArrowChipEl(
  cat: EdgeCategory,
  darkMode: boolean,
  lang: NomenclatureLang = 'de'
): HTMLSpanElement {
  const st = EDGE_STYLES[cat];
  const stroke = darkMode ? st.strokeDark : st.strokeLight;

  const chip = document.createElement('span');
  chip.style.display = 'inline-flex';
  chip.style.alignItems = 'center';
  chip.style.gap = '5px';
  chip.style.borderRadius = '6px';
  chip.style.borderWidth = '1px';
  chip.style.borderStyle = 'solid';
  chip.style.borderColor = darkMode ? '#475569' : '#CBD5E1';
  chip.style.backgroundColor = darkMode ? '#1E293B' : '#FFFFFF';
  chip.style.color = darkMode ? '#F1F5F9' : '#1E293B';
  chip.style.padding = '2px 8px';
  chip.style.fontSize = '10.5px';
  chip.style.lineHeight = '1.35';
  chip.style.fontWeight = '600';
  chip.style.whiteSpace = 'nowrap';

  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '8');
  svg.setAttribute('viewBox', '0 0 14 8');
  svg.style.flexShrink = '0';

  const line = document.createElementNS(svgNs, 'line');
  line.setAttribute('x1', '0');
  line.setAttribute('y1', '4');
  line.setAttribute('x2', '9');
  line.setAttribute('y2', '4');
  line.setAttribute('stroke', stroke);
  line.setAttribute('stroke-width', String(Math.min(3, st.strokeWidth)));
  if (st.dashArray) line.setAttribute('stroke-dasharray', st.dashArray);

  const poly = document.createElementNS(svgNs, 'polygon');
  poly.setAttribute('points', '8,1.5 14,4 8,6.5');
  poly.setAttribute('fill', stroke);

  svg.appendChild(line);
  svg.appendChild(poly);

  const label = document.createElement('span');
  label.textContent = getEdgeShortLabel(cat, lang);

  chip.appendChild(svg);
  chip.appendChild(label);
  return chip;
}

function createKombiLineChipEl(
  darkMode: boolean,
  lang: NomenclatureLang = 'de'
): HTMLSpanElement {
  const stroke = darkMode ? '#2DD4BF' : '#0D9488';

  const chip = document.createElement('span');
  chip.style.display = 'inline-flex';
  chip.style.alignItems = 'center';
  chip.style.gap = '5px';
  chip.style.borderRadius = '6px';
  chip.style.borderWidth = '1px';
  chip.style.borderStyle = 'solid';
  chip.style.borderColor = darkMode ? '#475569' : '#CBD5E1';
  chip.style.backgroundColor = darkMode ? '#1E293B' : '#FFFFFF';
  chip.style.color = darkMode ? '#F1F5F9' : '#1E293B';
  chip.style.padding = '2px 8px';
  chip.style.fontSize = '10.5px';
  chip.style.lineHeight = '1.35';
  chip.style.fontWeight = '600';
  chip.style.whiteSpace = 'nowrap';

  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '10');
  svg.setAttribute('viewBox', '0 0 14 10');
  svg.style.flexShrink = '0';

  const line = document.createElementNS(svgNs, 'line');
  line.setAttribute('x1', '1');
  line.setAttribute('y1', '5');
  line.setAttribute('x2', '13');
  line.setAttribute('y2', '5');
  line.setAttribute('stroke', stroke);
  line.setAttribute('stroke-width', '2');
  line.setAttribute('stroke-dasharray', '3 2.5');
  line.setAttribute('stroke-linecap', 'round');

  const dotL = document.createElementNS(svgNs, 'circle');
  dotL.setAttribute('cx', '1.5');
  dotL.setAttribute('cy', '5');
  dotL.setAttribute('r', '1.5');
  dotL.setAttribute('fill', stroke);

  const dotR = document.createElementNS(svgNs, 'circle');
  dotR.setAttribute('cx', '12.5');
  dotR.setAttribute('cy', '5');
  dotR.setAttribute('r', '1.5');
  dotR.setAttribute('fill', stroke);

  svg.appendChild(line);
  svg.appendChild(dotL);
  svg.appendChild(dotR);

  const label = document.createElement('span');
  label.textContent = tr(lang, 'Kombi-Linie', 'Combined Line');

  chip.appendChild(svg);
  chip.appendChild(label);
  return chip;
}

interface VisibleLegendItems {
  categories: { code: string; title: string; sw: { bg: string; border: string; text: string; dashed?: boolean } }[];
  lifecycles: { label: string; kind: 'final' | 'revised' | 'removed' }[];
  arrows: EdgeCategory[];
  showKombiLine: boolean;
}

function resolveVisibleLegendItems(options: ExportVisualizationOptions): VisibleLegendItems {
  const {
    colorMode,
    palette,
    lang = 'de',
    activeView,
    detailLevel,
    showMinimalColors = true,
    showKombiLines,
    showCvCards = false,
    arrowMode,
    activeColorFilters = [],
    activeVariationFilters = [],
    legendScope = 'view',
  } = options;

  // Dedicated Matrix Stacked Bar Chart legend: always shows the exact color-code categories
  // rendered in the chart (ISEM: BASE, CV, EC, UD, NEW, REM; SGE: BASE, CV/ÜV, AV, PV — no arrows/lifecycle frames)
  if (legendScope === 'matrix-chart') {
    const stripTrailingParen = (s: string) => s.replace(/\s*\([^)]+\)\s*$/, '').trim();
    const chartCategories =
      colorMode === 'planning'
        ? [
            { key: 'BASE', code: 'BASE', title: getIsemCategoryTitle('BASE', lang), sw: palette.BASE },
            { key: 'CV', code: 'CV', title: getIsemCategoryTitle('CV', lang), sw: palette.CV },
            { key: 'EC', code: 'EC', title: getIsemCategoryTitle('EC', lang), sw: palette.EC },
            { key: 'UD', code: 'UD', title: getIsemCategoryTitle('UD', lang), sw: palette.UD },
            { key: 'NEW', code: 'NEW', title: getIsemCategoryTitle('NEW', lang), sw: palette.NEW },
            {
              key: 'REM',
              code: 'REM',
              title: getIsemCategoryTitle('REM', lang),
              sw: { ...palette.REM, dashed: true },
            },
          ]
        : [
            {
              key: 'BASE',
              code: 'BASE',
              title: tr(lang, 'Referenzsystem (G₁)', 'Reference System (G₁)'),
              sw: VARIATION_MARKER_COLORS.BASE,
            },
            {
              key: 'CV',
              code: formatVariationCode('CV', lang),
              title: stripTrailingParen(getSgeCategoryTitle('CV', lang)),
              sw: VARIATION_MARKER_COLORS.CV,
            },
            {
              key: 'AV',
              code: formatVariationCode('AV', lang),
              title: stripTrailingParen(getSgeCategoryTitle('AV', lang)),
              sw: VARIATION_MARKER_COLORS.AV,
            },
            {
              key: 'PV',
              code: formatVariationCode('PV', lang),
              title: stripTrailingParen(getSgeCategoryTitle('PV', lang)),
              sw: VARIATION_MARKER_COLORS.PV,
            },
          ];
    return {
      categories: chartCategories,
      lifecycles: [],
      arrows: [],
      showKombiLine: false,
    };
  }

  const liveRoot =
    document.querySelector<HTMLElement>('[data-export-swimlane-content="true"]') ??
    document.querySelector<HTMLElement>('[data-export-root="true"]');

  // 1) Categories (ISEM or SGE): only include when tiles are colored by category AND matching active filters
  const allCategorySpecs =
    colorMode === 'planning'
      ? [
          { key: 'BASE', code: 'BASE', title: getIsemCategoryTitle('BASE', lang), sw: palette.BASE },
          { key: 'CV', code: 'CV', title: getIsemCategoryTitle('CV', lang), sw: palette.CV },
          { key: 'EC', code: 'EC', title: getIsemCategoryTitle('EC', lang), sw: palette.EC },
          { key: 'UD', code: 'UD', title: getIsemCategoryTitle('UD', lang), sw: palette.UD },
          { key: 'NEW', code: 'NEW', title: getIsemCategoryTitle('NEW', lang), sw: palette.NEW },
          { key: 'REM', code: 'REM', title: getIsemCategoryTitle('REM', lang), sw: palette.REM },
        ]
      : [
          {
            key: 'BASE',
            code: 'BASE',
            title: getSgeCategoryTitle('BASE', lang),
            sw: VARIATION_MARKER_COLORS.BASE,
          },
          {
            key: 'CV',
            code: formatVariationCode('CV', lang),
            title: getSgeCategoryTitle('CV', lang),
            sw: VARIATION_MARKER_COLORS.CV,
          },
          {
            key: 'AV',
            code: formatVariationCode('AV', lang),
            title: getSgeCategoryTitle('AV', lang),
            sw: VARIATION_MARKER_COLORS.AV,
          },
          {
            key: 'PV',
            code: formatVariationCode('PV', lang),
            title: getSgeCategoryTitle('PV', lang),
            sw: VARIATION_MARKER_COLORS.PV,
          },
          {
            key: 'REM',
            code: 'REM',
            title: getSgeCategoryTitle('REM', lang),
            sw: { ...VARIATION_MARKER_COLORS.REM, dashed: true },
          },
        ];

  let categories = allCategorySpecs;
  if (detailLevel === 0 && !showMinimalColors && activeView === 'swimlane2d') {
    categories = [];
  } else {
    if (colorMode === 'planning' && activeColorFilters.length > 0) {
      const allowed = new Set<string>(activeColorFilters);
      categories = categories.filter((c) => allowed.has(c.key));
    } else if (colorMode === 'variation' && activeVariationFilters.length > 0) {
      const allowed = new Set<string>(activeVariationFilters);
      categories = categories.filter((c) => allowed.has(c.key));
    }
    // Only hide CV in Swimlane when the CV tile toggle is OFF; Matrix & Board always display CV
    if (activeView === 'swimlane2d' && !showCvCards) {
      categories = categories.filter((c) => c.key !== 'CV');
    }
  }

  // 2) Lifecycle borders (Final / Überarbeitet / Entfernt): detect from actually rendered cards in live DOM
  const allLifecycleSpecs: { label: string; kind: 'final' | 'revised' | 'removed' }[] = [
    { label: getLifecycleLabel('final', lang), kind: 'final' },
    { label: getLifecycleLabel('revised', lang), kind: 'revised' },
    { label: getLifecycleLabel('removed', lang), kind: 'removed' },
  ];

  let lifecycles: { label: string; kind: 'final' | 'revised' | 'removed' }[] = [];
  if (liveRoot) {
    let hasFinal = false;
    let hasRevised = false;
    let hasRemoved = false;
    // Only full card tiles (DIVs with data-sge-tile="true" and border) use lifecycle frames; View 0 compact buttons do not
    liveRoot.querySelectorAll<HTMLElement>('[data-sge-tile="true"]').forEach((tile) => {
      if (tile.tagName === 'BUTTON') return;
      const cs = window.getComputedStyle(tile);
      const bw = parseFloat(cs.borderTopWidth || '0');
      if (bw < 1) return;
      if (cs.borderTopStyle === 'dashed') {
        hasRemoved = true;
      } else if (
        cs.borderTopColor === 'rgb(5, 150, 105)' ||
        cs.borderTopColor === 'rgb(16, 185, 129)'
      ) {
        hasFinal = true;
      } else {
        hasRevised = true;
      }
    });
    lifecycles = allLifecycleSpecs.filter(
      (lf) =>
        (lf.kind === 'final' && hasFinal) ||
        (lf.kind === 'revised' && hasRevised) ||
        (lf.kind === 'removed' && hasRemoved)
    );
  } else if (detailLevel !== 0) {
    lifecycles = allLifecycleSpecs;
  }

  // 3) Arrows: detect actually rendered arrow categories in live DOM
  let arrows: EdgeCategory[] = [];
  if (arrowMode !== 'off' && liveRoot) {
    const renderedCats = new Set<string>();
    liveRoot.querySelectorAll<SVGGElement>('g[data-export-arrow-group="true"]').forEach((g) => {
      const cat = g.dataset.exportArrowCat;
      if (cat) renderedCats.add(cat);
    });
    arrows = LEGEND_ARROW_CATEGORIES.filter((cat) => renderedCats.has(cat));
  }

  // 4) Dashed KOMBI lines: only when explicitly enabled / rendered
  const showKombiLine =
    showKombiLines !== undefined
      ? showKombiLines
      : Boolean(liveRoot?.querySelector('[data-export-kombi-lines-svg="true"]'));

  return { categories, lifecycles, arrows, showKombiLine };
}

function buildLegendElement(
  options: ExportVisualizationOptions,
  layout: 'row' | 'box' | 'attached'
): HTMLDivElement {
  const { colorMode, darkMode, lang = 'de', legendScope = 'view' } = options;
  const isMatrixChartLegend = legendScope === 'matrix-chart';
  const visible = resolveVisibleLegendItems(options);

  const container = document.createElement('div');
  container.style.backgroundColor = darkMode ? '#0F172A' : '#FFFFFF';
  container.style.color = darkMode ? '#F1F5F9' : '#0F172A';
  container.style.fontFamily =
    '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  container.style.borderWidth = '1px';
  container.style.borderStyle = 'solid';
  container.style.borderColor = darkMode ? '#334155' : '#CBD5E1';

  if (layout === 'attached') {
    container.style.borderRadius = '10px';
    container.style.padding = isMatrixChartLegend ? '10px 14px' : '10px 14px';
    container.style.width = '100%';
    container.style.boxSizing = 'border-box';
    container.style.flexShrink = '0';
  } else if (layout === 'row') {
    container.style.borderRadius = '10px';
    container.style.padding = isMatrixChartLegend ? '10px 14px' : '8px 12px';
    container.style.display = 'inline-flex';
    container.style.flexWrap = 'nowrap';
    container.style.alignItems = 'center';
    container.style.gap = isMatrixChartLegend ? '8px' : '6px';
    container.style.whiteSpace = 'nowrap';
  } else {
    // 'box': compact multi-row box (narrower width for paper columns)
    container.style.borderRadius = '10px';
    container.style.padding = isMatrixChartLegend ? '12px 14px' : '10px 12px';
    container.style.width = isMatrixChartLegend
      ? colorMode === 'planning'
        ? '456px'
        : '416px'
      : '540px';
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.gap = '8px';
  }

  const makeSectionTitle = (text: string): HTMLSpanElement => {
    const el = document.createElement('span');
    el.textContent = text;
    el.style.fontSize = isMatrixChartLegend ? '12px' : '10px';
    el.style.fontWeight = '700';
    el.style.textTransform = 'uppercase';
    el.style.letterSpacing = '0.05em';
    el.style.color = darkMode ? '#CBD5E1' : '#475569';
    el.style.whiteSpace = 'nowrap';
    return el;
  };

  const makeDivider = (): HTMLSpanElement => {
    const div = document.createElement('span');
    div.style.display = 'inline-block';
    div.style.width = '1px';
    div.style.height = '16px';
    div.style.margin = '0 4px';
    div.style.backgroundColor = darkMode ? '#334155' : '#CBD5E1';
    div.style.flexShrink = '0';
    return div;
  };

  const hasCategories = visible.categories.length > 0;
  const hasLifecycles = visible.lifecycles.length > 0;
  const hasRelations = visible.arrows.length > 0 || visible.showKombiLine;
  const categoryTitlePrefix = isMatrixChartLegend
    ? colorMode === 'planning'
      ? tr(lang, 'Farbcode (ISEM):', 'Color Code (ISEM):')
      : tr(lang, 'Farbcode (SGE):', 'Color Code (SGE):')
    : colorMode === 'planning'
      ? 'ISEM:'
      : 'SGE:';

  if (layout === 'row' || layout === 'attached') {
    if (layout === 'attached') {
      container.style.display = 'flex';
      container.style.flexWrap = 'wrap';
      container.style.alignItems = 'center';
      container.style.gap = isMatrixChartLegend ? '8px' : '6px';
    }
    let needsDivider = false;

    if (hasCategories) {
      container.appendChild(makeSectionTitle(categoryTitlePrefix));
      for (const c of visible.categories) {
        container.appendChild(createCategoryChipEl(c.code, c.title, c.sw, isMatrixChartLegend));
      }
      needsDivider = true;
    }

    if (hasLifecycles) {
      if (needsDivider) container.appendChild(makeDivider());
      for (const lf of visible.lifecycles) {
        container.appendChild(createLifecycleChipEl(lf.label, lf.kind, darkMode));
      }
      needsDivider = true;
    }

    if (hasRelations) {
      if (needsDivider) container.appendChild(makeDivider());
      for (const cat of visible.arrows) {
        container.appendChild(createArrowChipEl(cat, darkMode, lang));
      }
      if (visible.showKombiLine) {
        container.appendChild(createKombiLineChipEl(darkMode, lang));
      }
    }
    return container;
  }

  // 'box' layout: compact structured multi-row box (only populated groups!)
  if (isMatrixChartLegend) {
    container.appendChild(makeSectionTitle(categoryTitlePrefix));
    const chipsWrap = document.createElement('div');
    chipsWrap.style.display = 'flex';
    chipsWrap.style.flexWrap = 'wrap';
    chipsWrap.style.alignItems = 'center';
    chipsWrap.style.gap = '7px';
    for (const c of visible.categories) {
      chipsWrap.appendChild(createCategoryChipEl(c.code, c.title, c.sw, true));
    }
    container.appendChild(chipsWrap);
    return container;
  }

  const makeGroupRow = (labelText: string, nodes: HTMLElement[]): HTMLDivElement => {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.flexWrap = 'wrap';
    row.style.alignItems = 'center';
    row.style.gap = '6px';
    const lbl = makeSectionTitle(labelText);
    lbl.style.minWidth = '48px';
    row.appendChild(lbl);
    for (const n of nodes) row.appendChild(n);
    return row;
  };

  if (hasCategories) {
    container.appendChild(
      makeGroupRow(
        colorMode === 'planning' ? 'ISEM:' : 'SGE:',
        visible.categories.map((c) => createCategoryChipEl(c.code, c.title, c.sw))
      )
    );
  }
  if (hasLifecycles) {
    container.appendChild(
      makeGroupRow(
        'Status:',
        visible.lifecycles.map((lf) => createLifecycleChipEl(lf.label, lf.kind, darkMode))
      )
    );
  }
  if (hasRelations) {
    const relationNodes: HTMLElement[] = visible.arrows.map((cat) =>
      createArrowChipEl(cat, darkMode, lang)
    );
    if (visible.showKombiLine) {
      relationNodes.push(createKombiLineChipEl(darkMode, lang));
    }
    container.appendChild(makeGroupRow(tr(lang, 'Linien:', 'Lines:'), relationNodes));
  }

  return container;
}

function collectSameOriginCss(): string {
  const chunks: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        // Skip external @import rules (e.g. Google Fonts) that could fail or taint SVG rendering
        if (rule.type === CSSRule.IMPORT_RULE) continue;
        chunks.push(rule.cssText);
      }
    } catch {
      // Cross-origin stylesheet (e.g. external font CDN) — safely skipped
    }
  }
  return chunks.join('\n');
}

/**
 * Locks the exact unscaled sub-pixel live DOM geometry (`getBoundingClientRect() / liveZoom`)
 * of all structural containers (domains, domain headers, lanes, lane headers, grid rows, and
 * `[data-node-key]` tiles) onto the cloned Swimlane tree, and enforces explicit `viewBox` +
 * pixel dimensions on all absolute SVG overlays.
 *
 * Why: Inside an SVG `<foreignObject>` data URL, external web fonts are not loaded and
 * fallback system fonts have slightly different line heights. Furthermore, integer `offsetHeight`
 * rounding accumulates sub-pixel drift across 20–30 rows. Locking exact sub-pixel heights on
 * every structural container from top to bottom guarantees 0.0px progressive drift all the way
 * down to the last row (e.g. R9.4).
 */
function lockLiveSwimlaneGeometry(liveRoot: HTMLElement, cloneRoot: HTMLElement): void {
  const liveRootRect = liveRoot.getBoundingClientRect();
  const liveZoom =
    liveRoot.offsetWidth > 0 && liveRootRect.width > 0
      ? liveRootRect.width / liveRoot.offsetWidth
      : 1;
  const liveW = liveRootRect.width > 0 ? liveRootRect.width / liveZoom : liveRoot.scrollWidth;
  const liveH = liveRootRect.height > 0 ? liveRootRect.height / liveZoom : liveRoot.scrollHeight;

  cloneRoot.style.position = 'relative';
  cloneRoot.style.width = `${liveW.toFixed(3)}px`;
  cloneRoot.style.height = `${liveH.toFixed(3)}px`;
  cloneRoot.style.transform = 'none';
  cloneRoot.style.margin = '0';
  cloneRoot.scrollLeft = 0;
  cloneRoot.scrollTop = 0;

  // Walk liveRoot and cloneRoot in lockstep (identical tree structure right after cloneNode(true))
  const lockSubtree = (liveNode: Element, cloneNode: Element, depth: number) => {
    const liveChildren = liveNode.children;
    const cloneChildren = cloneNode.children;
    const count = Math.min(liveChildren.length, cloneChildren.length);

    for (let i = 0; i < count; i++) {
      const liveChild = liveChildren[i];
      const cloneChild = cloneChildren[i];

      if (liveChild instanceof SVGElement) continue;
      if (!(liveChild instanceof HTMLElement) || !(cloneChild instanceof HTMLElement)) continue;

      const isGridRow = Boolean(liveChild.style.gridTemplateColumns);
      const isTile = Boolean(liveChild.dataset.nodeKey);
      const isStructuralBlock = depth <= 6 && liveChild.tagName === 'DIV';

      if (isGridRow || isStructuralBlock) {
        const rect = liveChild.getBoundingClientRect();
        const h = rect.height / liveZoom;
        if (h > 0) {
          const hCss = `${h.toFixed(3)}px`;
          cloneChild.style.height = hCss;
          cloneChild.style.minHeight = hCss;
          cloneChild.style.maxHeight = hCss;
          cloneChild.style.boxSizing = 'border-box';
        }
      }

      if (isTile) {
        const rect = liveChild.getBoundingClientRect();
        const w = rect.width / liveZoom;
        const h = rect.height / liveZoom;
        if (w > 0) cloneChild.style.width = `${w.toFixed(3)}px`;
        if (h > 0) cloneChild.style.height = `${h.toFixed(3)}px`;
        cloneChild.style.boxSizing = 'border-box';
      }

      // Recurse down to cover all rows & tiles
      if (depth < 10 && !isTile) {
        lockSubtree(liveChild, cloneChild, depth + 1);
      }
    }
  };

  lockSubtree(liveRoot, cloneRoot, 1);

  // Ensure every absolute overlay <svg> (arrows, KOMBI lines) has exact (0, 0) origin,
  // matching viewBox, and exact pixel dimensions without scaling drift
  cloneRoot.querySelectorAll<SVGSVGElement>('svg').forEach((svg) => {
    if (svg.classList.contains('absolute')) {
      const svgW = Number(svg.getAttribute('width')) || liveW;
      const svgH = Number(svg.getAttribute('height')) || liveH;
      svg.setAttribute('width', String(svgW));
      svg.setAttribute('height', String(svgH));
      svg.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
      svg.style.position = 'absolute';
      svg.style.left = '0px';
      svg.style.top = '0px';
      svg.style.width = `${svgW}px`;
      svg.style.height = `${svgH}px`;
      svg.style.overflow = 'visible';
    }
  });
}

function parseFirstGridColumnWidth(gridTemplate: string): {
  labelWidthPx: number;
  restColumnsTrack: string;
} | null {
  const match = gridTemplate.trim().match(/^(\d+(?:\.\d+)?)px\s+(.+)$/);
  if (!match) return null;
  const labelWidthPx = Number(match[1]);
  if (!Number.isFinite(labelWidthPx) || labelWidthPx <= 0) return null;
  return { labelWidthPx, restColumnsTrack: match[2].trim() };
}

function unclipLabelCell(cell: HTMLElement): void {
  cell.querySelectorAll<HTMLElement>('[data-export-hide="true"]').forEach((el) => {
    el.style.setProperty('display', 'none', 'important');
  });
  cell.querySelectorAll<HTMLElement>('[class*="w-[38px]"]').forEach((idSpan) => {
    idSpan.style.width = 'auto';
    idSpan.style.minWidth = '38px';
  });
  const btn = cell.querySelector<HTMLElement>('button');
  if (btn) {
    btn.style.minWidth = '0';
    btn.style.maxWidth = 'none';
  }
  cell.querySelectorAll<HTMLElement>('.truncate, .line-clamp-2').forEach((txt) => {
    txt.style.whiteSpace = 'nowrap';
    txt.style.overflow = 'visible';
    txt.style.textOverflow = 'clip';
    txt.style.maxWidth = 'none';
    txt.style.setProperty('-webkit-line-clamp', 'unset');
    txt.style.setProperty('-webkit-box-orient', 'horizontal');
    if (txt.classList.contains('line-clamp-2')) {
      txt.style.display = 'block';
    }
  });
}

async function measureFittedSwimlaneLabelColumn(
  swimlaneContent: HTMLElement,
  swimlaneHeader: HTMLElement | null,
  fontScale: string
): Promise<{
  oldLabelWidthPx: number;
  fittedLabelWidthPx: number;
  restColumnsTrack: string;
} | null> {
  const rseRows = Array.from(swimlaneContent.querySelectorAll<HTMLElement>('[data-rse-row]'));
  if (rseRows.length === 0) return null;

  const sampleGridTemplate =
    rseRows[0].style.gridTemplateColumns ||
    swimlaneContent.querySelector<HTMLElement>('[style*="grid-template-columns"]')?.style
      .gridTemplateColumns ||
    swimlaneHeader?.querySelector<HTMLElement>('[data-export-grid-cols]')?.dataset.exportGridCols ||
    '';

  const parsed = parseFirstGridColumnWidth(sampleGridTemplate);
  if (!parsed) return null;

  const probeHost = document.createElement('div');
  probeHost.style.position = 'fixed';
  probeHost.style.left = '-99999px';
  probeHost.style.top = '0';
  probeHost.style.visibility = 'hidden';
  probeHost.style.pointerEvents = 'none';
  probeHost.style.width = 'max-content';

  const probeRoot = document.createElement('div');
  probeRoot.className = 'sge-export-root';
  probeRoot.setAttribute('data-font-scale', fontScale);
  probeRoot.style.margin = '0';
  probeRoot.style.padding = '0';
  probeRoot.style.display = 'flex';
  probeRoot.style.flexDirection = 'column';
  probeRoot.style.alignItems = 'flex-start';

  const prepareProbeCell = (sourceCell: HTMLElement) => {
    const probeCell = sourceCell.cloneNode(true) as HTMLElement;
    probeCell.style.width = 'max-content';
    probeCell.style.minWidth = '0';
    probeCell.style.maxWidth = 'none';
    probeCell.style.boxSizing = 'border-box';
    unclipLabelCell(probeCell);
    const btn = probeCell.querySelector<HTMLElement>('button');
    if (btn) {
      btn.style.flex = '0 0 auto';
      btn.style.width = 'auto';
    }
    probeCell.querySelectorAll<HTMLElement>('.truncate, .line-clamp-2').forEach((txt) => {
      txt.style.flex = '0 0 auto';
    });
    probeRoot.appendChild(probeCell);
  };

  for (const row of rseRows) {
    const liveLabelCell = row.firstElementChild as HTMLElement | null;
    if (liveLabelCell) prepareProbeCell(liveLabelCell);
  }

  // Ensure column header ("Teilsystem / RSE" / "Subsystem / RSE") never clips when visible RSEs are short
  const headerColRows = swimlaneHeader
    ? Array.from(swimlaneHeader.querySelectorAll<HTMLElement>('[data-export-grid-cols]'))
    : [];
  const subHeaderFirstCell = headerColRows[headerColRows.length - 1]?.firstElementChild as
    | HTMLElement
    | null;
  if (subHeaderFirstCell) {
    prepareProbeCell(subHeaderFirstCell);
  }

  if (probeRoot.children.length === 0) return null;

  probeHost.appendChild(probeRoot);
  document.body.appendChild(probeHost);

  try {
    await waitForLayoutAndFonts();
    let maxMeasuredWidth = 0;
    Array.from(probeRoot.children).forEach((child) => {
      const w = (child as HTMLElement).getBoundingClientRect().width;
      if (w > maxMeasuredWidth) maxMeasuredWidth = w;
    });
    if (maxMeasuredWidth <= 0) return null;

    // Add a small clean right breathing buffer for cross-engine SVG text rasterization rounding
    const fittedLabelWidthPx = Math.ceil(maxMeasuredWidth) + 6;
    return {
      oldLabelWidthPx: parsed.labelWidthPx,
      fittedLabelWidthPx,
      restColumnsTrack: parsed.restColumnsTrack,
    };
  } finally {
    document.body.removeChild(probeHost);
  }
}

/**
 * Hides UI chrome (`[data-export-hide="true"]`) using `visibility: hidden` instead of
 * removing nodes from the DOM, so tile/row geometry stays 100% identical to the live view
 * and SVG arrow/KOMBI coordinates remain pixel-aligned without any recalculation.
 */
function hideUiChromePreservingLayout(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-export-hide="true"]').forEach((el) => {
    el.style.visibility = 'hidden';
    el.style.pointerEvents = 'none';
  });
  root.querySelectorAll<HTMLElement>('input[type="file"]').forEach((el) => {
    el.style.visibility = 'hidden';
    el.style.pointerEvents = 'none';
  });
}

function neutralizeSelectionHighlights(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-export-neutral-selection]').forEach((el) => {
    const kind = el.dataset.exportNeutralSelection;
    const stripPattern =
      kind === 'bar'
        ? /^(?:dark:)?(?:bg-blue-|ring-blue-|ring-1$|ring-2$)/
        : /^(?:dark:)?(?:bg-blue-|ring-blue-|text-blue-|ring-1$|ring-2$)/;
    const cleanedClasses = Array.from(el.classList).filter((cls) => !stripPattern.test(cls));
    el.className = cleanedClasses.join(' ');
    el.style.backgroundColor = 'transparent';
    if (kind === 'bar') {
      el.style.boxShadow = 'none';
    }
  });
}

async function waitForLayoutAndFonts(): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness errors
    }
  }
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  );
}

/**
 * Builds a screenshot-faithful, unclipped, scale-1 clone of the currently active visualization.
 * Preserves all live SVG arrow paths, KOMBI lines, column widths, expanded tiles, and scroll
 * content (`scrollWidth` x `scrollHeight`) at origin (0, 0) without re-layouting or re-routing.
 */
async function buildCleanExportFragment(
  options: ExportVisualizationOptions,
  bgColor: string
): Promise<{
  wrapper: HTMLDivElement;
  width: number;
  height: number;
} | null> {
  const { darkMode, mode } = options;
  const fontScale = document.documentElement.dataset.fontScale || 'md';
  const activeFontScaleFactor =
    getComputedStyle(document.documentElement).getPropertyValue('--sge-font-scale').trim() || '1';

  // Outer XHTML wrapper simulating <html> + <body> context so Tailwind `.dark` and `html[data-font-scale]` rules match!
  const outer = document.createElement('div');
  outer.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  outer.setAttribute('data-font-scale', fontScale);
  outer.style.setProperty('--sge-font-scale', activeFontScaleFactor);
  outer.className = `${darkMode ? 'dark ' : ''}sge-export-root`;
  outer.style.backgroundColor = bgColor;
  outer.style.color = darkMode ? '#F1F5F9' : '#0F172A';
  outer.style.fontFamily =
    '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  outer.style.boxSizing = 'border-box';
  outer.style.padding = mode === 'legend-row' || mode === 'legend-box' ? '12px' : '16px';
  outer.style.display = 'flex';
  outer.style.flexDirection = 'column';
  outer.style.gap = '12px';
  outer.style.width = 'max-content';

  // Copy computed --sge-font-scale so custom tile typography scaling is preserved
  const rootStyle = getComputedStyle(document.documentElement);
  const scaleVar = rootStyle.getPropertyValue('--sge-font-scale').trim() || '1';
  outer.style.setProperty('--sge-font-scale', scaleVar);

  // Standalone Legend export modes ('legend-row' or 'legend-box')
  if (mode === 'legend-row' || mode === 'legend-box') {
    const legendEl = buildLegendElement(options, mode === 'legend-row' ? 'row' : 'box');
    outer.appendChild(legendEl);

    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-99999px';
    host.style.top = '0';
    host.style.pointerEvents = 'none';
    host.style.visibility = 'hidden';
    host.appendChild(outer);
    document.body.appendChild(host);

    const measuredWidth = Math.ceil(outer.scrollWidth);
    const measuredHeight = Math.ceil(outer.scrollHeight);
    document.body.removeChild(host);

    outer.style.width = `${measuredWidth}px`;
    outer.style.height = `${measuredHeight}px`;
    return { wrapper: outer, width: measuredWidth, height: measuredHeight };
  }

  const includeLegend = mode === 'view-with-legend';
  const neutralizeSel = options.neutralizeSelection !== false;

  if (options.targetSelector) {
    const targetEl = document.querySelector<HTMLElement>(options.targetSelector);
    if (!targetEl) return null;

    const clone = targetEl.cloneNode(true) as HTMLElement;
    clone.style.overflow = 'visible';
    clone.style.height = 'auto';
    clone.style.maxHeight = 'none';
    clone.style.flexShrink = '0';
    clone.scrollLeft = 0;
    clone.scrollTop = 0;

    const isMatrixChart = options.targetSelector === '[data-export-section="matrix-chart"]';
    if (isMatrixChart) {
      outer.style.padding = '10px';
      clone.style.padding = '14px 16px';
      clone.querySelectorAll<HTMLElement>('[data-export-hide="true"]').forEach((el) => {
        el.style.setProperty('display', 'none', 'important');
      });
      clone.querySelectorAll<HTMLElement>('[data-export-chart-only-hide="true"]').forEach((el) => {
        el.style.setProperty('display', 'none', 'important');
      });
      if (!includeLegend) {
        clone.querySelectorAll<HTMLElement>('[data-export-chart-legend="true"]').forEach((el) => {
          el.style.setProperty('display', 'none', 'important');
        });
      }
      clone.querySelectorAll<HTMLElement>('[data-export-chart-bars="true"]').forEach((el) => {
        if (includeLegend) {
          // Place the legend vertically stacked on the right side at the exact same height as the chart
          // so the exported figure spans a full A4 paper width while staying very compact vertically.
          el.style.display = 'flex';
          el.style.flexDirection = 'row';
          el.style.alignItems = 'stretch';
          el.style.gap = '16px';
          el.style.width = 'max-content';
        } else {
          el.style.display = 'block';
          el.style.width = '100%';
        }
        el.style.maxWidth = 'none';
        el.style.overflow = 'visible';
      });
      if (includeLegend) {
        clone.querySelectorAll<HTMLElement>('[data-export-chart-legend="true"]').forEach((el) => {
          el.style.marginTop = '0px';
          el.style.display = 'flex';
          el.style.flexDirection = 'column';
          el.style.justifyContent = 'center';
          el.style.alignItems = 'stretch';
          el.style.gap = '7px';
          el.style.padding = '10px 12px';
          el.style.width = 'max-content';
          el.style.minWidth = '210px';
          el.style.flexShrink = '0';
          Array.from(el.children).forEach((child, idx) => {
            if (!(child instanceof HTMLElement)) return;
            if (idx === 0) {
              child.style.marginRight = '0px';
              child.style.marginBottom = '2px';
              child.style.display = 'block';
            } else {
              child.style.width = '100%';
              child.style.display = 'flex';
              child.style.alignItems = 'center';
              child.style.justifyContent = 'flex-start';
              child.style.padding = '4px 10px';
              child.style.fontSize = '12px';
            }
          });
        });
      }
      clone.querySelectorAll<HTMLElement>('[data-export-chart-header="true"]').forEach((el) => {
        el.style.paddingBottom = '8px';
        el.style.gap = '6px';
        el.style.alignItems = 'flex-start';
      });
      clone.querySelectorAll<HTMLElement>('[data-export-chart-body="true"]').forEach((el) => {
        el.style.marginTop = '8px';
        el.style.gap = '0px';
        el.style.display = 'block';
      });
      const exportBarCount = Math.max(
        1,
        clone.querySelectorAll('[data-export-chart-bar-item="true"]').length
      );
      clone.querySelectorAll<HTMLElement>('[data-export-chart-grid="true"]').forEach((el) => {
        el.style.display = 'inline-grid';
        el.style.gridTemplateColumns = `max-content repeat(${exportBarCount}, 54px)`;
        el.style.columnGap = '3px';
        el.style.paddingTop = '2px';
        el.style.width = 'max-content';
        el.style.flexShrink = '0';
      });
      clone.querySelectorAll<HTMLElement>('[data-export-chart-bar-track="true"]').forEach((el) => {
        el.style.width = '46px';
        el.style.maxWidth = '46px';
      });
    }

    const barCount = clone.querySelectorAll('[data-export-chart-bar-item="true"]').length;
    const initialTargetWidth = isMatrixChart
      ? Math.max(440, Math.max(1, barCount) * 57 + 150)
      : Math.max(targetEl.scrollWidth, targetEl.clientWidth, 720);
    clone.style.width = isMatrixChart ? 'max-content' : `${initialTargetWidth}px`;

    if (neutralizeSel) {
      neutralizeSelectionHighlights(clone);
    }
    hideUiChromePreservingLayout(clone);
    outer.appendChild(clone);

    // For matrix-chart, the complete color-code legend is already embedded cleanly inside the chart
    // (`[data-export-chart-legend="true"]`), so only attach an external legend for other target sections.
    if (includeLegend && !isMatrixChart) {
      const legendEl = buildLegendElement(options, 'attached');
      legendEl.style.width = `${initialTargetWidth}px`;
      outer.appendChild(legendEl);
    }

    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-99999px';
    host.style.top = '0';
    host.style.pointerEvents = 'none';
    host.style.visibility = 'hidden';
    host.appendChild(outer);
    document.body.appendChild(host);

    await waitForLayoutAndFonts();

    // Lock the compressed matrix-chart export card tightly to the measured compressed content width
    // (bar grid alone when without legend, or bar grid + right-stacked legend when with legend).
    if (isMatrixChart) {
      const clonedGrid = clone.querySelector<HTMLElement>('[data-export-chart-grid="true"]');
      const clonedLegend = includeLegend
        ? clone.querySelector<HTMLElement>('[data-export-chart-legend="true"]')
        : null;
      const clonedGridW = clonedGrid ? Math.ceil(clonedGrid.getBoundingClientRect().width) : 0;
      const clonedLegendW = clonedLegend ? Math.ceil(clonedLegend.getBoundingClientRect().width) : 0;
      const contentW =
        clonedGridW > 0
          ? clonedGridW + (includeLegend && clonedLegendW > 0 ? 16 + clonedLegendW : 0)
          : initialTargetWidth;
      const fittedChartW = Math.max(440, contentW + 34);
      clone.style.width = `${fittedChartW}px`;
      await waitForLayoutAndFonts();
    }

    const outerRect = outer.getBoundingClientRect();
    const measuredWidth = Math.ceil(Math.max(outer.scrollWidth, outerRect.width));
    const measuredHeight = Math.ceil(Math.max(outer.scrollHeight, outerRect.height));
    document.body.removeChild(host);

    outer.style.width = `${measuredWidth}px`;
    outer.style.height = `${measuredHeight}px`;
    return { wrapper: outer, width: measuredWidth, height: measuredHeight };
  }

  const swimlaneHeader = document.querySelector<HTMLElement>('[data-export-swimlane-header="true"]');
  const swimlaneContent = document.querySelector<HTMLElement>(
    '[data-export-swimlane-content="true"]'
  );

  if (swimlaneContent) {
    const naturalWidthAttr = Number(swimlaneContent.dataset.exportNaturalWidth || '0');
    const baseNaturalWidth =
      naturalWidthAttr > 0 ? naturalWidthAttr : Math.max(swimlaneContent.scrollWidth, 960);

    const fittedCol = await measureFittedSwimlaneLabelColumn(
      swimlaneContent,
      swimlaneHeader,
      fontScale
    );
    const deltaLabelX = fittedCol ? fittedCol.fittedLabelWidthPx - fittedCol.oldLabelWidthPx : 0;
    const naturalWidth = Math.max(320, Math.round(baseNaturalWidth + deltaLabelX));
    const fittedGridTemplate = fittedCol
      ? `${fittedCol.fittedLabelWidthPx}px ${fittedCol.restColumnsTrack}`
      : null;

    const frame = document.createElement('div');
    frame.style.width = `${naturalWidth}px`;
    frame.style.backgroundColor = bgColor;
    frame.style.borderRadius = '12px';
    frame.style.overflow = 'hidden';

    // Optional clean title banner (if present in DOM)
    const bannerEl = document.querySelector<HTMLElement>('[data-export-swimlane-banner="true"]');
    if (bannerEl) {
      const bannerClone = bannerEl.cloneNode(true) as HTMLElement;
      hideUiChromePreservingLayout(bannerClone);
      frame.appendChild(bannerClone);
    }

    // Clone Generation + Engineering Generation header track at 100% unscaled column widths (origin 0,0)
    if (swimlaneHeader) {
      const headerClone = swimlaneHeader.cloneNode(true) as HTMLElement;
      headerClone.style.width = `${naturalWidth}px`;
      headerClone.style.transform = 'none';
      headerClone.style.marginLeft = '0px';
      headerClone.scrollLeft = 0;
      headerClone.querySelectorAll<HTMLElement>('[data-export-grid-cols]').forEach((row) => {
        const cols = fittedGridTemplate ?? row.dataset.exportGridCols;
        if (cols) row.style.gridTemplateColumns = cols;
      });
      hideUiChromePreservingLayout(headerClone);
      frame.appendChild(headerClone);
    }

    // Clone 2D Swimlane Canvas content at 100% unscaled size (origin 0,0) and lock live row/tile geometry
    // so fallback fonts inside SVG <foreignObject> can NEVER cause cumulative vertical drift vs. live SVG arrows!
    const contentClone = swimlaneContent.cloneNode(true) as HTMLElement;
    lockLiveSwimlaneGeometry(swimlaneContent, contentClone);

    // Apply exact fitted RSE label column width and shift SVG overlays horizontally by deltaLabelX
    // so every arrow & KOMBI anchor remains pixel-aligned with columns 1..N while row heights stay locked.
    if (fittedGridTemplate) {
      contentClone.style.width = `${naturalWidth}px`;
      contentClone.querySelectorAll<HTMLElement>('[style*="grid-template-columns"]').forEach((row) => {
        if (row.style.gridTemplateColumns) {
          row.style.gridTemplateColumns = fittedGridTemplate;
        }
        const firstCell = row.firstElementChild as HTMLElement | null;
        if (firstCell && firstCell.dataset.sgeTile === 'true') {
          unclipLabelCell(firstCell);
        }
      });

      if (deltaLabelX !== 0) {
        contentClone.querySelectorAll<SVGSVGElement>('svg').forEach((svg) => {
          if (!svg.classList.contains('absolute')) return;
          const prevW = Number(svg.getAttribute('width')) || baseNaturalWidth;
          const prevH = Number(svg.getAttribute('height')) || contentClone.scrollHeight || 1;
          const nextW = Math.max(1, prevW + deltaLabelX);
          svg.setAttribute('width', String(nextW));
          svg.setAttribute('viewBox', `0 0 ${nextW} ${prevH}`);
          svg.style.width = `${nextW}px`;

          const shiftGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
          shiftGroup.setAttribute('transform', `translate(${deltaLabelX}, 0)`);
          while (svg.firstChild) {
            shiftGroup.appendChild(svg.firstChild);
          }
          svg.appendChild(shiftGroup);
        });
      }
    }

    hideUiChromePreservingLayout(contentClone);
    frame.appendChild(contentClone);

    outer.appendChild(frame);

    if (includeLegend) {
      const legendEl = buildLegendElement(options, 'attached');
      legendEl.style.width = `${naturalWidth}px`;
      outer.appendChild(legendEl);
    }

    // Mount off-screen, wait for fonts + layout/paint frame, then measure exact full content dimensions
    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-99999px';
    host.style.top = '0';
    host.style.pointerEvents = 'none';
    host.style.visibility = 'hidden';
    host.appendChild(outer);
    document.body.appendChild(host);

    await waitForLayoutAndFonts();

    const outerRect = outer.getBoundingClientRect();
    const measuredWidth = Math.ceil(Math.max(outer.scrollWidth, outerRect.width));
    const measuredHeight = Math.ceil(Math.max(outer.scrollHeight, outerRect.height));
    document.body.removeChild(host);

    outer.style.width = `${measuredWidth}px`;
    outer.style.height = `${measuredHeight}px`;

    return { wrapper: outer, width: measuredWidth, height: measuredHeight };
  }

  // Fallback for Board / Matrix / other views (preserve current layout & full scroll content 1:1)
  const genericRoot =
    document.querySelector<HTMLElement>('[data-export-root="true"]') ??
    document.querySelector<HTMLElement>('[data-main-scroll-container="true"]');

  if (!genericRoot) return null;

  const clone = genericRoot.cloneNode(true) as HTMLElement;
  clone.style.overflow = 'visible';
  clone.style.height = 'auto';
  clone.style.maxHeight = 'none';
  clone.style.flexShrink = '0';
  clone.scrollLeft = 0;
  clone.scrollTop = 0;
  const targetWidth = Math.max(genericRoot.scrollWidth, genericRoot.clientWidth, 960);
  clone.style.width = `${targetWidth}px`;
  if (neutralizeSel) {
    neutralizeSelectionHighlights(clone);
  }
  hideUiChromePreservingLayout(clone);
  outer.appendChild(clone);

  if (includeLegend) {
    const legendEl = buildLegendElement(options, 'attached');
    legendEl.style.width = `${targetWidth}px`;
    outer.appendChild(legendEl);
  }

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-99999px';
  host.style.top = '0';
  host.style.pointerEvents = 'none';
  host.style.visibility = 'hidden';
  host.appendChild(outer);
  document.body.appendChild(host);

  await waitForLayoutAndFonts();

  const outerRect = outer.getBoundingClientRect();
  const measuredWidth = Math.max(640, Math.ceil(Math.max(outer.scrollWidth, outerRect.width)));
  const measuredHeight = Math.ceil(Math.max(outer.scrollHeight, outerRect.height));
  document.body.removeChild(host);

  outer.style.width = `${measuredWidth}px`;
  outer.style.height = `${measuredHeight}px`;

  return { wrapper: outer, width: measuredWidth, height: measuredHeight };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportVisualizationAsPng(
  options: ExportVisualizationOptions
): Promise<{ width: number; height: number; format: 'png' | 'svg' }> {
  const bgColor = options.backgroundColor ?? (options.darkMode ? '#0B1120' : '#F8FAFC');
  const built = await buildCleanExportFragment(options, bgColor);
  if (!built) {
    throw new Error('Keine exportierbare Visualisierung gefunden.');
  }

  const { wrapper, width, height } = built;
  const css = collectSameOriginCss();

  // Extra CSS inside the exported SVG ensuring crisp typography and matching font-scale rules
  const extraExportCss = `
    .sge-export-root {
      margin: 0;
      padding: 16px;
      box-sizing: border-box;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      text-rendering: geometricPrecision;
      font-kerning: normal;
    }
    .sge-export-root * { box-sizing: border-box; }
    .sge-export-root svg {
      shape-rendering: geometricPrecision;
      text-rendering: geometricPrecision;
    }
    [data-export-hide="true"] { visibility: hidden !important; pointer-events: none !important; }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[10\\.5px\\],
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"].text-\\[10\\.5px\\] {
      font-size: calc(10.5px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[9\\.5px\\],
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"].text-\\[9\\.5px\\] {
      font-size: calc(9.5px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[8px\\] {
      font-size: calc(8px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[8\\.5px\\] {
      font-size: calc(8.5px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[9px\\] {
      font-size: calc(9px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[10px\\] {
      font-size: calc(10px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[11px\\] {
      font-size: calc(11px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[11\\.5px\\] {
      font-size: calc(11.5px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[12px\\] {
      font-size: calc(12px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[13px\\] {
      font-size: calc(13px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[13\\.5px\\] {
      font-size: calc(13.5px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-xs {
      font-size: calc(0.75rem * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-sm {
      font-size: calc(0.875rem * var(--sge-font-scale, 1));
    }
  `;

  const serializedHtml = new XMLSerializer().serializeToString(wrapper);
  const buildSvgString = (svgW: number, svgH: number) =>
    [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${width} ${height}" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">`,
      `<defs><style type="text/css"><![CDATA[\n${css}\n${extraExportCss}\n]]></style></defs>`,
      `<rect width="100%" height="100%" fill="${bgColor}" />`,
      `<foreignObject x="0" y="0" width="${width}" height="${height}">`,
      serializedHtml,
      `</foreignObject>`,
      `</svg>`,
    ].join('');

  // Ultra-high-resolution scale (target 6x, clamped gracefully to safe browser canvas limits ~24000px side / ~256M px area)
  const desiredScale = 6;
  const maxDimScale = Math.min(24000 / Math.max(1, width), 24000 / Math.max(1, height));
  const maxAreaScale = Math.sqrt(256_000_000 / Math.max(1, width * height));
  const primaryScale = Math.max(1, Math.min(desiredScale, maxDimScale, maxAreaScale));
  const candidateScales = Array.from(
    new Set([
      primaryScale,
      Math.min(primaryScale, 4),
      Math.min(primaryScale, 3),
      Math.min(primaryScale, 2),
      1.5,
      1,
    ])
  ).filter((s) => s >= 1);

  try {
    for (const scale of candidateScales) {
      const targetW = Math.round(width * scale);
      const targetH = Math.round(height * scale);
      // Set explicit target pixel width/height on the SVG itself so the browser rasterizes
      // fonts, borders, and SVG paths natively at full resolution instead of upscaling a 1x bitmap
      const scaledSvg = buildSvgString(targetW, targetH);
      const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(scaledSvg)}`;
      const img = await loadImage(svgDataUrl);

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (pngBlob) {
        const safeFileName = options.fileName.endsWith('.png')
          ? options.fileName
          : `${options.fileName}.png`;
        triggerDownload(pngBlob, safeFileName);
        return { width: canvas.width, height: canvas.height, format: 'png' };
      }
    }
    throw new Error('PNG-Kodierung fehlgeschlagen.');
  } catch {
    // Graceful fallback: download clean SVG if browser blocks canvas serialization
    const fallbackSvg = buildSvgString(width, height);
    const svgBlob = new Blob([fallbackSvg], { type: 'image/svg+xml;charset=utf-8' });
    const fallbackName = options.fileName.replace(/\.png$/i, '') + '.svg';
    triggerDownload(svgBlob, fallbackName);
    return { width, height, format: 'svg' };
  }
}
