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

import { ColorMode, CustomPalette, EdgeCategory } from '../types/sge';
import {
  EDGE_STYLES,
  VARIATION_MARKER_COLORS,
  computeArrowGeometry,
} from './sgeVisualConfig';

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
  style: { bg: string; border: string; text: string; dashed?: boolean }
): HTMLSpanElement {
  const chip = document.createElement('span');
  chip.style.display = 'inline-flex';
  chip.style.alignItems = 'center';
  chip.style.gap = '4px';
  chip.style.borderRadius = '6px';
  chip.style.borderWidth = '1px';
  chip.style.borderStyle = style.dashed ? 'dashed' : 'solid';
  chip.style.borderColor = style.border;
  chip.style.backgroundColor = style.bg;
  chip.style.color = style.text;
  chip.style.padding = '2px 8px';
  chip.style.fontSize = '10.5px';
  chip.style.lineHeight = '1.35';
  chip.style.fontWeight = '600';
  chip.style.whiteSpace = 'nowrap';

  const codeSpan = document.createElement('span');
  codeSpan.textContent = code;
  codeSpan.style.fontFamily = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  codeSpan.style.fontSize = '10px';
  codeSpan.style.fontWeight = '700';

  const titleSpan = document.createElement('span');
  titleSpan.textContent = title;
  titleSpan.style.fontWeight = '500';
  titleSpan.style.opacity = '0.92';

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

function createArrowChipEl(cat: EdgeCategory, darkMode: boolean): HTMLSpanElement {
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
  label.textContent = st.shortLabel;

  chip.appendChild(svg);
  chip.appendChild(label);
  return chip;
}

function buildLegendElement(
  colorMode: ColorMode,
  palette: CustomPalette,
  darkMode: boolean,
  layout: 'row' | 'box' | 'attached'
): HTMLDivElement {
  const container = document.createElement('div');
  container.style.backgroundColor = darkMode ? '#0F172A' : '#FFFFFF';
  container.style.color = darkMode ? '#F1F5F9' : '#0F172A';
  container.style.fontFamily =
    '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  container.style.borderWidth = '1px';
  container.style.borderStyle = 'solid';
  container.style.borderColor = darkMode ? '#334155' : '#CBD5E1';

  if (layout === 'attached') {
    container.style.marginTop = '10px';
    container.style.borderRadius = '10px';
    container.style.padding = '8px 12px';
    container.style.width = '100%';
  } else if (layout === 'row') {
    container.style.borderRadius = '10px';
    container.style.padding = '8px 12px';
    container.style.display = 'inline-flex';
    container.style.flexWrap = 'nowrap';
    container.style.alignItems = 'center';
    container.style.gap = '6px';
    container.style.whiteSpace = 'nowrap';
  } else {
    // 'box': compact multi-row box (narrower width)
    container.style.borderRadius = '10px';
    container.style.padding = '10px 12px';
    container.style.width = '540px';
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.gap = '8px';
  }

  const categorySpecs =
    colorMode === 'planning'
      ? [
          { code: 'BASE', title: 'Referenzsystem', sw: palette.BASE },
          { code: 'CV', title: 'Carryover / No Changes', sw: palette.CV },
          { code: 'EC', title: 'Engineering Change', sw: palette.EC },
          { code: 'UD', title: 'Unplanned Deviation', sw: palette.UD },
          { code: 'NEW', title: 'Neu / Extern', sw: palette.NEW },
          { code: 'REM', title: 'Entfernt / Ersetzt', sw: palette.REM },
        ]
      : [
          { code: 'BASE', title: 'Referenzsystem', sw: VARIATION_MARKER_COLORS.BASE },
          { code: 'CV', title: 'Carryover / No Changes', sw: VARIATION_MARKER_COLORS.CV },
          { code: 'AV', title: 'Attribute Variation', sw: VARIATION_MARKER_COLORS.AV },
          { code: 'PV', title: 'Principle Variation', sw: VARIATION_MARKER_COLORS.PV },
          {
            code: 'REM',
            title: 'Entfernt / Ersetzt',
            sw: { ...VARIATION_MARKER_COLORS.REM, dashed: true },
          },
        ];

  const lifecycleSpecs: { label: string; kind: 'final' | 'revised' | 'removed' }[] = [
    { label: 'Final', kind: 'final' },
    { label: 'Überarbeitet', kind: 'revised' },
    { label: 'Entfernt', kind: 'removed' },
  ];

  const makeSectionTitle = (text: string): HTMLSpanElement => {
    const el = document.createElement('span');
    el.textContent = text;
    el.style.fontSize = '10px';
    el.style.fontWeight = '700';
    el.style.textTransform = 'uppercase';
    el.style.letterSpacing = '0.05em';
    el.style.color = darkMode ? '#94A3B8' : '#64748B';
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

  if (layout === 'row') {
    container.appendChild(makeSectionTitle(colorMode === 'planning' ? 'ISEM:' : 'SGE:'));
    for (const c of categorySpecs) {
      container.appendChild(createCategoryChipEl(c.code, c.title, c.sw));
    }
    container.appendChild(makeDivider());
    for (const lf of lifecycleSpecs) {
      container.appendChild(createLifecycleChipEl(lf.label, lf.kind, darkMode));
    }
    container.appendChild(makeDivider());
    for (const cat of LEGEND_ARROW_CATEGORIES) {
      container.appendChild(createArrowChipEl(cat, darkMode));
    }
    return container;
  }

  if (layout === 'attached') {
    container.style.display = 'flex';
    container.style.flexWrap = 'wrap';
    container.style.alignItems = 'center';
    container.style.gap = '6px';
    container.appendChild(makeSectionTitle(colorMode === 'planning' ? 'ISEM:' : 'SGE:'));
    for (const c of categorySpecs) {
      container.appendChild(createCategoryChipEl(c.code, c.title, c.sw));
    }
    container.appendChild(makeDivider());
    for (const lf of lifecycleSpecs) {
      container.appendChild(createLifecycleChipEl(lf.label, lf.kind, darkMode));
    }
    container.appendChild(makeDivider());
    for (const cat of LEGEND_ARROW_CATEGORIES) {
      container.appendChild(createArrowChipEl(cat, darkMode));
    }
    return container;
  }

  // 'box' layout: compact 3-row structured box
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

  container.appendChild(
    makeGroupRow(
      colorMode === 'planning' ? 'ISEM:' : 'SGE:',
      categorySpecs.map((c) => createCategoryChipEl(c.code, c.title, c.sw))
    )
  );
  container.appendChild(
    makeGroupRow(
      'Status:',
      lifecycleSpecs.map((lf) => createLifecycleChipEl(lf.label, lf.kind, darkMode))
    )
  );
  container.appendChild(
    makeGroupRow(
      'Pfeile:',
      LEGEND_ARROW_CATEGORIES.map((cat) => createArrowChipEl(cat, darkMode))
    )
  );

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

function stripUiChrome(root: HTMLElement): void {
  root.querySelectorAll('[data-export-hide="true"]').forEach((el) => el.remove());
  // Remove any stray interactive inputs/file pickers that shouldn't appear in static image
  root.querySelectorAll('input[type="file"]').forEach((el) => el.remove());
}

function measureTextIntrinsicWidth(el: HTMLElement): number {
  let maxW = 0;
  const spans = el.querySelectorAll<HTMLElement>('span, h4, p, button, div');
  if (spans.length === 0) {
    return el.scrollWidth;
  }
  spans.forEach((node) => {
    // Only consider leaf-ish inline text elements or flex headers to avoid container widths
    const style = window.getComputedStyle(node);
    if (style.whiteSpace === 'nowrap' || node.classList.contains('truncate')) {
      const prevOverflow = node.style.overflow;
      const prevMaxW = node.style.maxWidth;
      node.style.overflow = 'visible';
      node.style.maxWidth = 'none';
      const w = node.scrollWidth;
      node.style.overflow = prevOverflow;
      node.style.maxWidth = prevMaxW;
      if (w > maxW) maxW = w;
    }
  });
  return maxW;
}

/**
 * Tightens column widths on a mounted Swimlane export clone to the smallest readable width
 * actually required by each column's content, then re-measures every `[data-node-key]` tile
 * and re-routes all exported SVG arrows and KOMBI vertical tracks so they stay pixel-aligned.
 */
function tightenSwimlaneExportColumns(
  frame: HTMLElement,
  headerClone: HTMLElement | null,
  contentClone: HTMLElement
): void {
  const headerGridRows = headerClone
    ? Array.from(headerClone.querySelectorAll<HTMLElement>('[data-export-grid-cols]'))
    : [];
  const contentGridRows = Array.from(contentClone.querySelectorAll<HTMLElement>('*')).filter(
    (el) => Boolean(el.style.gridTemplateColumns)
  );
  const allGridRows = [...headerGridRows, ...contentGridRows];
  if (allGridRows.length === 0) return;

  // Find the engineering-generation header row (the grid row with the largest number of direct children = 1 + numCols)
  const fullColRow =
    headerGridRows.reduce<HTMLElement | null>(
      (best, row) => (!best || row.children.length > best.children.length ? row : best),
      null
    ) ??
    contentGridRows.reduce<HTMLElement | null>(
      (best, row) => (!best || row.children.length > best.children.length ? row : best),
      null
    );

  if (!fullColRow || fullColRow.children.length < 2) return;
  const totalCols = fullColRow.children.length;

  // Detect View 0 (Minimal): tiles are compact <button data-node-key> badges rather than full card <div>s
  const nodeEls = Array.from(contentClone.querySelectorAll<HTMLElement>('[data-node-key]'));
  const isMinimalView =
    nodeEls.length > 0 && nodeEls.every((el) => el.tagName === 'BUTTON');
  const hasKombiRails = Boolean(
    contentClone.querySelector('[data-export-kombi-lines-svg="true"]')
  );

  // Determine per-column tight width
  const colWidths = new Array<number>(totalCols).fill(0);

  // Measure column 0 (Teilsystem / RSE label column)
  let maxLabelContent = 150;
  for (const row of allGridRows) {
    if (row.children.length !== totalCols) continue;
    const cell = row.children[0] as HTMLElement | undefined;
    if (!cell) continue;
    const w = measureTextIntrinsicWidth(cell);
    if (w > maxLabelContent) maxLabelContent = w;
  }
  colWidths[0] = Math.min(isMinimalView ? 310 : 210, Math.max(150, Math.ceil(maxLabelContent + 28)));

  // Measure columns 1..totalCols-1
  for (let c = 1; c < totalCols; c++) {
    let headerNeed = 68;
    const headerCell = fullColRow.children[c] as HTMLElement | undefined;
    if (headerCell) {
      headerNeed = Math.max(headerNeed, Math.ceil(measureTextIntrinsicWidth(headerCell) + 18));
    }

    let maxTileNeed = 0;
    let hasPopulatedTile = false;

    for (const row of contentGridRows) {
      if (row.children.length !== totalCols) continue;
      const cell = row.children[c] as HTMLElement | undefined;
      if (!cell) continue;
      const tile = cell.querySelector<HTMLElement>('[data-node-key]');
      if (!tile) continue;
      hasPopulatedTile = true;
      if (isMinimalView) {
        const badgeW = Math.ceil(tile.getBoundingClientRect().width + (hasKombiRails ? 28 : 16));
        if (badgeW > maxTileNeed) maxTileNeed = badgeW;
      } else {
        // Check top tags minimum width so tags never collide or wrap tightly
        const tagStrip = cell.querySelector<HTMLElement>('[data-sge-tile] > div:first-child');
        const tagNeed = tagStrip ? Math.ceil(tagStrip.scrollWidth + 24) : 0;
        const cardMin = Math.max(228, tagNeed + (hasKombiRails ? 18 : 0));
        if (cardMin > maxTileNeed) maxTileNeed = cardMin;
      }
    }

    if (isMinimalView) {
      colWidths[c] = Math.min(148, Math.max(66, headerNeed, maxTileNeed));
    } else if (!hasPopulatedTile) {
      // Empty column in this view: shrink cleanly to header width instead of wasting 300px!
      colWidths[c] = Math.min(150, Math.max(84, headerNeed));
    } else {
      colWidths[c] = Math.min(310, Math.max(headerNeed, maxTileNeed, 232));
    }
  }

  const tightColsCss = colWidths.map((w) => `${w}px`).join(' ');
  const tightTotalWidth = colWidths.reduce((acc, w) => acc + w, 0);

  for (const row of allGridRows) {
    row.style.gridTemplateColumns = tightColsCss;
  }
  frame.style.width = `${tightTotalWidth}px`;
  if (headerClone) headerClone.style.width = `${tightTotalWidth}px`;
  contentClone.style.width = `${tightTotalWidth}px`;

  // Force layout & re-measure all `[data-node-key]` boxes relative to contentClone
  const contentRect = contentClone.getBoundingClientRect();
  const boxMap = new Map<
    string,
    { left: number; top: number; width: number; height: number; right: number; bottom: number; cx: number; cy: number }
  >();
  contentClone.querySelectorAll<HTMLElement>('[data-node-key]').forEach((el) => {
    const key = el.dataset.nodeKey;
    if (!key) return;
    const r = el.getBoundingClientRect();
    const left = r.left - contentRect.left;
    const top = r.top - contentRect.top;
    boxMap.set(key, {
      left,
      top,
      width: r.width,
      height: r.height,
      right: left + r.width,
      bottom: top + r.height,
      cx: left + r.width / 2,
      cy: top + r.height / 2,
    });
  });

  // Update SVG dimensions to new tight layout size
  const newW = Math.ceil(contentClone.scrollWidth);
  const newH = Math.ceil(contentClone.scrollHeight);
  contentClone.querySelectorAll<SVGSVGElement>('svg').forEach((svg) => {
    if (svg.classList.contains('absolute')) {
      svg.setAttribute('width', String(newW));
      svg.setAttribute('height', String(newH));
    }
  });

  // Re-route all exported SVG arrows (paths + exact 90° perpendicular arrowhead polygons) using the new tight tile boxes
  contentClone.querySelectorAll<SVGGElement>('g[data-export-arrow-group="true"]').forEach((g) => {
    const fromKey = g.dataset.exportArrowFrom;
    const toKey = g.dataset.exportArrowTo;
    if (!fromKey || !toKey) return;
    const src = boxMap.get(fromKey);
    const dst = boxMap.get(toKey);
    if (!src || !dst) return;
    const geom = computeArrowGeometry(src, dst, {
      sameNode: g.dataset.exportArrowSameNode === '1',
      sameColumn: g.dataset.exportArrowSameCol === '1',
      yOffsetSrc: Number(g.dataset.exportArrowYsrc || '0') || 0,
      yOffsetDst: Number(g.dataset.exportArrowYdst || '0') || 0,
      lateralOffset: Number(g.dataset.exportArrowLat || '0') || 0,
      archOffset: Number(g.dataset.exportArrowArch || '0') || 0,
      headLength: Number(g.dataset.exportArrowHlen || '8.5') || 8.5,
      headHalfWidth: Number(g.dataset.exportArrowHhw || '3.8') || 3.8,
    });
    const hitEl = g.querySelector<SVGPathElement>('path[data-export-arrow-hit="true"]');
    const strokeEl = g.querySelector<SVGPathElement>('path[data-export-arrow-stroke="true"]');
    const headEl = g.querySelector<SVGPolygonElement>('polygon[data-export-arrow-head="true"]');
    if (hitEl) hitEl.setAttribute('d', geom.hitPath);
    if (strokeEl) strokeEl.setAttribute('d', geom.path);
    if (headEl) headEl.setAttribute('points', geom.headPoints);
  });

  // Re-align exported KOMBI vertical dashed lines and Ansatz-Markierungen
  const trackRailX = new Map<string, number>();
  const tracksByCol = new Map<string, SVGLineElement[]>();
  contentClone.querySelectorAll<SVGLineElement>('line[data-export-kombi-track]').forEach((line) => {
    const trackKey = line.dataset.exportKombiTrack || '';
    const colId = trackKey.split('::')[0] || '';
    const arr = tracksByCol.get(colId) ?? [];
    arr.push(line);
    tracksByCol.set(colId, arr);
  });

  for (const [, lines] of tracksByCol.entries()) {
    lines.forEach((line, slotIdx) => {
      const trackKey = line.dataset.exportKombiTrack || '';
      const memberKeys = (line.dataset.exportKombiMembers || '').split(',').filter(Boolean);
      const boxes = memberKeys
        .map((k) => boxMap.get(k))
        .filter((b): b is NonNullable<typeof b> => Boolean(b))
        .sort((a, b) => a.cy - b.cy);
      if (boxes.length < 2) return;
      const minLeft = Math.min(...boxes.map((b) => b.left));
      const baseOffset = isMinimalView ? 7 : 6;
      const step = isMinimalView ? 6 : 5;
      const railX = Math.max(4, minLeft - baseOffset - slotIdx * step);
      trackRailX.set(trackKey, railX);
      line.setAttribute('x1', String(railX));
      line.setAttribute('x2', String(railX));
      line.setAttribute('y1', String(boxes[0].cy));
      line.setAttribute('y2', String(boxes[boxes.length - 1].cy));
    });
  }

  contentClone.querySelectorAll<SVGGElement>('g[data-export-kombi-anchor-track]').forEach((g) => {
    const trackKey = g.dataset.exportKombiAnchorTrack || '';
    const nodeKey = g.dataset.exportKombiAnchorNode || '';
    const railX = trackRailX.get(trackKey);
    const box = boxMap.get(nodeKey);
    if (railX === undefined || !box) return;
    const anchorLine = g.querySelector('line');
    if (anchorLine) {
      anchorLine.setAttribute('x1', String(railX));
      anchorLine.setAttribute('y1', String(box.cy));
      anchorLine.setAttribute('x2', String(box.left));
      anchorLine.setAttribute('y2', String(box.cy));
    }
    const circles = g.querySelectorAll('circle');
    if (circles[0]) {
      circles[0].setAttribute('cx', String(railX));
      circles[0].setAttribute('cy', String(box.cy));
    }
    if (circles[1]) {
      circles[1].setAttribute('cx', String(box.left));
      circles[1].setAttribute('cy', String(box.cy));
    }
  });
}

function tightenExportTables(root: HTMLElement): void {
  root.querySelectorAll<HTMLTableElement>('table').forEach((table) => {
    table.style.width = 'auto';
    table.style.tableLayout = 'auto';
    table.querySelectorAll<HTMLElement>('th, td').forEach((cell) => {
      // Relax oversized min-width utility classes so columns hug their actual text cleanly
      cell.style.minWidth = '0px';
    });
  });
}

/**
 * Builds a clean, unclipped, scale-1 clone of the currently active visualization.
 * Supports:
 * 1) Swimlane2DGraphView: combines `[data-export-swimlane-header]` + `[data-export-swimlane-content]`
 * 2) Any other view with `[data-export-root="true"]` (SwimlaneBoard, RseMatrixView, etc.)
 */
function buildCleanExportFragment(
  options: ExportVisualizationOptions,
  bgColor: string
): {
  wrapper: HTMLDivElement;
  width: number;
  height: number;
} | null {
  const { darkMode, mode, colorMode, palette } = options;
  const fontScale = document.documentElement.dataset.fontScale || 'md';

  // Outer XHTML wrapper simulating <html> + <body> context so Tailwind `.dark` and `html[data-font-scale]` rules match!
  const outer = document.createElement('div');
  outer.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  outer.setAttribute('data-font-scale', fontScale);
  outer.className = `${darkMode ? 'dark ' : ''}sge-export-root`;
  outer.style.backgroundColor = bgColor;
  outer.style.color = darkMode ? '#F1F5F9' : '#0F172A';
  outer.style.fontFamily =
    '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  outer.style.boxSizing = 'border-box';
  outer.style.padding = mode === 'legend-row' || mode === 'legend-box' ? '12px' : '16px';
  outer.style.display = 'inline-block';

  // Copy computed --sge-font-scale so custom tile typography scaling is preserved
  const rootStyle = getComputedStyle(document.documentElement);
  const scaleVar = rootStyle.getPropertyValue('--sge-font-scale').trim() || '1';
  outer.style.setProperty('--sge-font-scale', scaleVar);

  // Standalone Legend export modes ('legend-row' or 'legend-box')
  if (mode === 'legend-row' || mode === 'legend-box') {
    const legendEl = buildLegendElement(
      colorMode,
      palette,
      darkMode,
      mode === 'legend-row' ? 'row' : 'box'
    );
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
  const swimlaneHeader = document.querySelector<HTMLElement>('[data-export-swimlane-header="true"]');
  const swimlaneContent = document.querySelector<HTMLElement>(
    '[data-export-swimlane-content="true"]'
  );

  if (swimlaneContent) {
    const naturalWidthAttr = Number(swimlaneContent.dataset.exportNaturalWidth || '0');
    const naturalWidth =
      naturalWidthAttr > 0 ? naturalWidthAttr : Math.max(swimlaneContent.scrollWidth, 960);

    const frame = document.createElement('div');
    frame.style.width = `${naturalWidth}px`;
    frame.style.backgroundColor = bgColor;
    frame.style.borderRadius = '12px';
    frame.style.overflow = 'hidden';

    // Optional clean title banner (if present in DOM)
    const bannerEl = document.querySelector<HTMLElement>('[data-export-swimlane-banner="true"]');
    if (bannerEl) {
      const bannerClone = bannerEl.cloneNode(true) as HTMLElement;
      stripUiChrome(bannerClone);
      frame.appendChild(bannerClone);
    }

    // Clone Generation + Engineering Generation header track at 100% unscaled column widths
    let headerClone: HTMLElement | null = null;
    if (swimlaneHeader) {
      headerClone = swimlaneHeader.cloneNode(true) as HTMLElement;
      headerClone.style.width = `${naturalWidth}px`;
      headerClone.style.transform = 'none';
      headerClone.querySelectorAll<HTMLElement>('[data-export-grid-cols]').forEach((row) => {
        const cols = row.dataset.exportGridCols;
        if (cols) row.style.gridTemplateColumns = cols;
      });
      stripUiChrome(headerClone);
      frame.appendChild(headerClone);
    }

    // Clone 2D Swimlane Canvas content at 100% unscaled size
    const contentClone = swimlaneContent.cloneNode(true) as HTMLElement;
    contentClone.style.width = `${naturalWidth}px`;
    contentClone.style.transform = 'none';
    contentClone.style.paddingBottom = '16px';
    stripUiChrome(contentClone);
    frame.appendChild(contentClone);

    outer.appendChild(frame);

    // Mount off-screen, tighten column widths to minimum actually needed & re-route arrows/KOMBI lines
    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-99999px';
    host.style.top = '0';
    host.style.pointerEvents = 'none';
    host.style.visibility = 'hidden';
    host.appendChild(outer);
    document.body.appendChild(host);

    tightenSwimlaneExportColumns(frame, headerClone, contentClone);

    if (includeLegend) {
      const legendEl = buildLegendElement(colorMode, palette, darkMode, 'attached');
      legendEl.style.width = frame.style.width;
      outer.appendChild(legendEl);
    }

    const measuredWidth = Math.ceil(outer.scrollWidth);
    const measuredHeight = Math.ceil(outer.scrollHeight);
    document.body.removeChild(host);

    outer.style.width = `${measuredWidth}px`;
    outer.style.height = `${measuredHeight}px`;

    return { wrapper: outer, width: measuredWidth, height: measuredHeight };
  }

  // Fallback for Board / Matrix / other views (optimize table column widths to tightest needed!)
  const genericRoot =
    document.querySelector<HTMLElement>('[data-export-root="true"]') ??
    document.querySelector<HTMLElement>('[data-main-scroll-container="true"]');

  if (!genericRoot) return null;

  const clone = genericRoot.cloneNode(true) as HTMLElement;
  clone.style.overflow = 'visible';
  clone.style.height = 'auto';
  clone.style.maxHeight = 'none';
  const hasTables = clone.querySelectorAll('table').length > 0;
  clone.style.width = hasTables
    ? 'max-content'
    : `${Math.max(genericRoot.scrollWidth, genericRoot.clientWidth, 960)}px`;
  stripUiChrome(clone);
  if (hasTables) {
    tightenExportTables(clone);
  }
  outer.appendChild(clone);

  if (includeLegend) {
    const legendEl = buildLegendElement(colorMode, palette, darkMode, 'attached');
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

  const measuredWidth = Math.max(640, Math.ceil(outer.scrollWidth));
  const measuredHeight = Math.ceil(outer.scrollHeight);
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
  const built = buildCleanExportFragment(options, bgColor);
  if (!built) {
    throw new Error('Keine exportierbare Visualisierung gefunden.');
  }

  const { wrapper, width, height } = built;
  const css = collectSameOriginCss();

  // Extra CSS inside the exported SVG ensuring font-scale rules also match our wrapper's data-font-scale
  const extraExportCss = `
    .sge-export-root { margin: 0; padding: 16px; box-sizing: border-box; }
    .sge-export-root * { box-sizing: border-box; }
    [data-export-hide="true"] { display: none !important; }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[10\\.5px\\],
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"].text-\\[10\\.5px\\] {
      font-size: calc(10.5px * var(--sge-font-scale, 1));
    }
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[9\\.5px\\],
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"].text-\\[9\\.5px\\] {
      font-size: calc(9.5px * var(--sge-font-scale, 1));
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
    .sge-export-root[data-font-scale]:not([data-font-scale="md"]) [data-sge-tile="true"] .text-\\[13\\.5px\\] {
      font-size: calc(13.5px * var(--sge-font-scale, 1));
    }
  `;

  const serializedHtml = new XMLSerializer().serializeToString(wrapper);
  const svgString = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<defs><style type="text/css"><![CDATA[\n${css}\n${extraExportCss}\n]]></style></defs>`,
    `<rect width="100%" height="100%" fill="${bgColor}" />`,
    `<foreignObject x="0" y="0" width="${width}" height="${height}">`,
    serializedHtml,
    `</foreignObject>`,
    `</svg>`,
  ].join('');

  // Pick crisp DPR scale while respecting safe browser canvas limits (~14000px side / ~80M px area)
  const desiredScale = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1.5));
  const maxDimScale = Math.min(14000 / Math.max(1, width), 14000 / Math.max(1, height));
  const maxAreaScale = Math.sqrt(64_000_000 / Math.max(1, width * height));
  const scale = Math.max(1, Math.min(desiredScale, maxDimScale, maxAreaScale));

  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;

  try {
    const img = await loadImage(svgDataUrl);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas-Kontext nicht verfügbar.');

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!pngBlob) {
      throw new Error('PNG-Kodierung fehlgeschlagen.');
    }

    const safeFileName = options.fileName.endsWith('.png')
      ? options.fileName
      : `${options.fileName}.png`;
    triggerDownload(pngBlob, safeFileName);
    return { width: canvas.width, height: canvas.height, format: 'png' };
  } catch {
    // Graceful fallback: download clean SVG if browser blocks canvas serialization
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const fallbackName = options.fileName.replace(/\.png$/i, '') + '.svg';
    triggerDownload(svgBlob, fallbackName);
    return { width, height, format: 'svg' };
  }
}
