import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

interface PublicXlsxEntry {
  url: string;
  fileName: string;
  mtimeMs: number;
}

function scanPublicXlsxFiles(rootDir: string): PublicXlsxEntry[] {
  const publicDir = path.resolve(rootDir, 'public');
  if (!fs.existsSync(publicDir)) return [];
  const entries: PublicXlsxEntry[] = [];
  for (const name of fs.readdirSync(publicDir)) {
    if (!/\.xlsx$/i.test(name) || name.startsWith('~$')) continue;
    const fullPath = path.join(publicDir, name);
    try {
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;
      entries.push({
        url: `/${encodeURIComponent(name)}`,
        fileName: name,
        mtimeMs: Math.round(stat.mtimeMs),
      });
    } catch {
      // Ignore unreadable entries
    }
  }
  entries.sort(
    (a, b) =>
      b.mtimeMs - a.mtimeMs ||
      b.fileName.localeCompare(a.fileName, 'de', {numeric: true})
  );
  return entries;
}

export default defineConfig(() => {
  const initialXlsxManifest = scanPublicXlsxFiles(__dirname);

  return {
    define: {
      __PUBLIC_XLSX_FILES__: JSON.stringify(initialXlsxManifest),
    },
    plugins: [
      react(),
      tailwindcss(),
      // Automatically exposes the newest .xlsx files in public/ for both dev server and production builds.
      {
        name: 'public-xlsx-manifest',
        configureServer(server) {
          server.middlewares.use('/__public-xlsx-manifest.json', (_req, res) => {
            const latest = scanPublicXlsxFiles(__dirname);
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify(latest));
          });
        },
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          if (fs.existsSync(distDir)) {
            const latest = scanPublicXlsxFiles(__dirname);
            fs.writeFileSync(
              path.join(distDir, '__public-xlsx-manifest.json'),
              JSON.stringify(latest),
              'utf-8'
            );
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
