import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const entryPath = path.join(rootDir, 'src/apps/calculus1-course/standaloneMain.tsx');
const outputPath = path.join(rootDir, 'calc1.html');

function stripRedundantFontFormats(css) {
  // KaTeX emits woff2, woff, and ttf sources inside @font-face blocks.
  // Because base64 data URIs contain ';', match each @font-face block directly
  // and keep only woff2 sources (supported by all modern browsers).
  return css.replace(/@font-face\s*\{([^}]*)\}/g, (block, body) => {
    if (!body.includes('data:font/woff2')) return block;
    const cleaned = body.replace(/src:\s*((?:[^;]|;base64)+)/i, (_m, srcList) => {
      const parts = srcList
        .split(/,(?![^(]*\))/)
        .map((p) => p.trim())
        .filter((p) => {
          const lower = p.toLowerCase();
          return (
            !lower.includes('data:font/woff;') &&
            !lower.includes('data:font/ttf') &&
            !lower.includes('data:font/truetype') &&
            !/format\(['"]?(?:woff|truetype)['"]?\)/.test(lower)
          );
        });
      if (parts.length === 0) return `src:${srcList}`;
      return `src:${parts.join(',')}`;
    });
    return `@font-face{${cleaned}}`;
  });
}

async function run() {
  console.log('Building standalone Calculus 1 applet...');
  const result = await build({
    configFile: false,
    root: rootDir,
    base: './',
    plugins: [react(), tailwindcss()],
    build: {
      write: false,
      emptyOutDir: false,
      cssCodeSplit: false,
      assetsInlineLimit: 10_000_000,
      minify: 'esbuild',
      lib: {
        entry: entryPath,
        name: 'Calc1Standalone',
        formats: ['iife'],
        fileName: () => 'calc1.js',
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
  });

  const outputs = Array.isArray(result) ? result.flatMap((r) => r.output) : result.output;

  const jsChunk = outputs.find((item) => item.type === 'chunk' && item.fileName.endsWith('.js'));
  const cssAssets = outputs.filter((item) => item.type === 'asset' && item.fileName.endsWith('.css'));

  if (!jsChunk) {
    throw new Error('Standalone build did not emit a JS bundle.');
  }

  let css = cssAssets
    .map((asset) => (typeof asset.source === 'string' ? asset.source : Buffer.from(asset.source).toString('utf8')))
    .join('\n');
  css = stripRedundantFontFormats(css);

  // If Vite emitted any font asset separately instead of inlining, inline it now as a data URI.
  for (const item of outputs) {
    if (item.type === 'asset' && item.fileName.endsWith('.woff2')) {
      const buf = typeof item.source === 'string' ? Buffer.from(item.source) : Buffer.from(item.source);
      const dataUri = `data:font/woff2;base64,${buf.toString('base64')}`;
      css = css.split(`./${item.fileName}`).join(dataUri);
      css = css.split(`/${item.fileName}`).join(dataUri);
      css = css.split(item.fileName).join(dataUri);
    }
  }

  const safeJs = jsChunk.code.replace(/<\/script>/gi, '<\\/script>');
  const safeCss = css.replace(/<\/style>/gi, '<\\/style>');

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Calculus 1 Course — Standalone Study Applet</title>
    <style>${safeCss}</style>
  </head>
  <body class="bg-slate-50 text-slate-900">
    <div id="root"></div>
    <script>${safeJs}</script>
  </body>
</html>
`;

  fs.writeFileSync(outputPath, html, 'utf8');
  const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`Wrote ${outputPath} (${sizeKb} KB)`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
