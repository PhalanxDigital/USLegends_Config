import fs from 'node:fs';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import submitLead from './netlify/functions/submit.mjs';

/** Runs the Netlify lead function locally so `npm run dev` and `npm run preview` work without the Netlify CLI. */
function localLeadApi() {
  const middleware = async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const request = new Request('http://localhost/api/submit', {
      method: req.method,
      headers: { 'Content-Type': req.headers['content-type'] ?? 'application/json' },
      body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
    });
    const response = await submitLead(request);
    res.statusCode = response.status;
    res.setHeader('Content-Type', 'application/json');
    res.end(await response.text());
  };
  return {
    name: 'local-lead-api',
    configureServer(server) {
      server.middlewares.use('/api/submit', middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/submit', middleware);
    },
  };
}

/** Adds embed/demo.html (a stand-in client page) to the embed build, next to car-builder.js. */
function embedDemoPage() {
  return {
    name: 'embed-demo-page',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'demo.html', source: fs.readFileSync('embed/demo.html', 'utf8') });
    },
  };
}

export default defineConfig(({ mode }) => {
  // `--mode preview`: shareable static copy with no lead server (see scripts/make-preview-models.mjs).
  // Asset names stay unhashed and nothing is inlined, so preview models find their texture files.
  const preview = mode === 'preview';
  // `--mode demo`: the production site for Netlify drag-and-drop deploys, which can't run the lead
  // function; the form confirms without sending.
  const demo = mode === 'demo';
  // `--mode embed` / `--mode embed-demo`: the builder as a script other websites embed (src/embed.js),
  // written to dist/embed/ (or dist-demo/embed/) so it's served by the same Netlify site.
  // Component styles go into the script and land inside the builder's shadow root.
  const embed = mode === 'embed' || mode === 'embed-demo';
  if (embed) {
    return {
      base: './', // assets resolve from the script's own location, wherever the host page is
      plugins: [svelte({ compilerOptions: { css: 'injected' }, emitCss: false }), embedDemoPage()],
      assetsInclude: ['**/*.glb'],
      build: {
        outDir: mode === 'embed-demo' ? 'dist-demo/embed' : 'dist/embed',
        emptyOutDir: true,
        copyPublicDir: false,
        chunkSizeWarningLimit: 1200,
        rollupOptions: {
          input: 'src/embed.js',
          preserveEntrySignatures: 'exports-only',
          output: {
            entryFileNames: 'car-builder.js',
            chunkFileNames: 'assets/[name]-[hash].js',
            assetFileNames: 'assets/[name]-[hash][extname]',
          },
        },
      },
    };
  }
  return {
    base: './',
    plugins: [svelte(), localLeadApi()],
    assetsInclude: ['**/*.glb'],
    build: {
      outDir: preview ? 'dist-preview' : demo ? 'dist-demo' : 'dist',
      assetsInlineLimit: preview ? 0 : 4096,
      chunkSizeWarningLimit: 1200,
      rollupOptions: preview ? { output: { assetFileNames: 'assets/[name][extname]' } } : {},
    },
  };
});
