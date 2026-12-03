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

export interface ExportVisualizationOptions {
  fileName: string;
  darkMode: boolean;
  /** Optional explicit background fill */
  backgroundColor?: string;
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

/**
 * Builds a clean, unclipped, scale-1 clone of the currently active visualization.
 * Supports:
 * 1) Swimlane2DGraphView: combines `[data-export-swimlane-header]` + `[data-export-swimlane-content]`
 * 2) Any other view with `[data-export-root="true"]` (SwimlaneBoard, RseMatrixView, etc.)
 */
function buildCleanExportFragment(darkMode: boolean, bgColor: string): {
  wrapper: HTMLDivElement;
  width: number;
  height: number;
} | null {
  const swimlaneHeader = document.querySelector<HTMLElement>('[data-export-swimlane-header="true"]');
  const swimlaneContent = document.querySelector<HTMLElement>(
    '[data-export-swimlane-content="true"]'
  );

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
  outer.style.padding = '16px';
  outer.style.display = 'inline-block';

  // Copy computed --sge-font-scale so custom tile typography scaling is preserved
  const rootStyle = getComputedStyle(document.documentElement);
  const scaleVar = rootStyle.getPropertyValue('--sge-font-scale').trim() || '1';
  outer.style.setProperty('--sge-font-scale', scaleVar);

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
    if (swimlaneHeader) {
      const headerClone = swimlaneHeader.cloneNode(true) as HTMLElement;
      headerClone.style.width = `${naturalWidth}px`;
      headerClone.style.transform = 'none';
      headerClone.querySelectorAll<HTMLElement>('[data-export-grid-cols]').forEach((row) => {
        const cols = row.dataset.exportGridCols;
        if (cols) row.style.gridTemplateColumns = cols;
      });
      stripUiChrome(headerClone);
      frame.appendChild(headerClone);
    }

    // Clone 2D Swimlane Canvas content at 100% unscaled size (keeps SVG arrows & KOMBI lines pixel-aligned!)
    const contentClone = swimlaneContent.cloneNode(true) as HTMLElement;
    contentClone.style.width = `${naturalWidth}px`;
    contentClone.style.transform = 'none';
    contentClone.style.paddingBottom = '16px';
    stripUiChrome(contentClone);
    frame.appendChild(contentClone);

    outer.appendChild(frame);

    // Measure exact unclipped dimensions by temporarily mounting off-screen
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

  // Fallback for Board / Matrix / other views
  const genericRoot =
    document.querySelector<HTMLElement>('[data-export-root="true"]') ??
    document.querySelector<HTMLElement>('[data-main-scroll-container="true"]');

  if (!genericRoot) return null;

  const clone = genericRoot.cloneNode(true) as HTMLElement;
  clone.style.overflow = 'visible';
  clone.style.height = 'auto';
  clone.style.maxHeight = 'none';
  clone.style.width = `${Math.max(genericRoot.scrollWidth, genericRoot.clientWidth, 960)}px`;
  stripUiChrome(clone);
  outer.appendChild(clone);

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
  const built = buildCleanExportFragment(options.darkMode, bgColor);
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
