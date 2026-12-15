import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL, URL } from 'node:url'

function apiDevServerPlugin() {
  // Path -> module. Any api/ function missing here silently falls through to the
  // SPA fallback in dev (and 404s in production), which looks exactly like a
  // broken backend. Keep this list in sync with vercel.json's `functions`.
  //
  // Vite bundles this config into node_modules/.vite-temp, so a relative
  // import() specifier resolves there, not at the repo root. Resolve the path
  // against process.cwd() and import it as a file: URL.
  const handlers = {
    '/api/health': './api/health.js',
    '/api/register': './api/register.js',
    '/api/verifyEmail': './api/verifyEmail.js',
    '/api/login': './api/login.js',
    '/api/sync': './api/sync.js',
    '/api/publicCollections': './api/publicCollections.js',
    '/api/stream': './api/stream.js',
    '/api/usage': './api/usage.js',
    '/api/groq': './api/groq.js',
  };
  return {
    name: 'api-dev-server',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        const endpoint = handlers[url.pathname];
        if (endpoint) {
          try {
            const target = pathToFileURL(resolve(process.cwd(), endpoint)).href;
            const { default: handler } = await import(target);
            let body = {};
            if (req.method === 'POST') {
              const buffers = [];
              for await (const chunk of req) {
                buffers.push(chunk);
              }
              const raw = Buffer.concat(buffers).toString('utf-8');
              try {
                body = JSON.parse(raw);
              } catch {
                body = {};
              }
            }
            req.body = body;
            req.query = Object.fromEntries(url.searchParams.entries());
            res.status = function(code) {
              this.statusCode = code;
              return this;
            };
            res.json = function(data) {
              this.setHeader('Content-Type', 'application/json');
              this.end(JSON.stringify(data));
            };
            res.send = function(data) {
              this.end(data);
            };
            await handler(req, res);
            return;
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err?.message || 'Dev API execution error' }));
            return;
          }
        }
        next();
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const dotEnvPath = resolve(process.cwd(), '.env');
  const dotEnvOverrides = {};
  if (existsSync(dotEnvPath)) {
    for (const line of readFileSync(dotEnvPath, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
      if (!key || !val) continue;
      const cur = process.env[key] || '';
      if (!cur || cur.includes('your_tmdb_api_key') || cur.includes('your_omdb_api_key') || cur.includes('your-project')) {
        process.env[key] = val;
        dotEnvOverrides[key] = val;
      }
    }
  }
  const env = loadEnv(mode, process.cwd(), '');
  Object.assign(process.env, env, dotEnvOverrides);

  const tmdbClientKey = process.env.VITE_TMDB_API_KEY || process.env.TMDB_API_KEY || '';
  const hasRealTmdbKey = Boolean(tmdbClientKey && !tmdbClientKey.includes('your_tmdb_api_key'));

  return {
    plugins: [react(), tailwindcss(), apiDevServerPlugin()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    define: {
      __BUILD_TIME: JSON.stringify(Date.now()),
      ...(hasRealTmdbKey ? { 'import.meta.env.VITE_TMDB_API_KEY': JSON.stringify(tmdbClientKey) } : {}),
    },
    server: {
      port: 3000,
      strictPort: false,
      host: '0.0.0.0',
      allowedHosts: true,
      // Local stand-in for the Vercel function in api/tmdb.js, so
      // `npm run dev` exercises the exact same same-origin `/api/tmdb` path
      // that production visitors use. Forwards path+query to TMDB as-is.
      proxy: {
        '/api/tmdb': {
          target: 'https://api.themoviedb.org/3',
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/api\/tmdb/, ''),
        },
      },
    },
    preview: {
      port: 3000,
      strictPort: false,
      host: '0.0.0.0',
      allowedHosts: true,
      proxy: {
        '/api/tmdb': {
          target: 'https://api.themoviedb.org/3',
          changeOrigin: true,
          rewrite: (p) => p.replace(/^\/api\/tmdb/, ''),
        },
      },
    },
    build: {
      // Inject <link rel="modulepreload"> for every chunk — measurable LCP win on first visit
      modulePreload: { polyfill: true },
      cssCodeSplit: true,
      // Skip per-chunk gzip stats in CI output for faster builds
      reportCompressedSize: false,
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('react-dom')) return 'react-vendor';
            if (id.includes('framer-motion') || id.includes('motion-dom')) return 'motion-vendor';
            if (id.includes('@tanstack') || id.includes('react-query')) return 'query-vendor';
            if (id.includes('lucide-react')) return 'icons-vendor';
            if (id.includes('slugify')) return 'slugify-vendor';
            // hls.js is ~600KB and only reachable from the lazy player/download
            // routes. It used to fall into the catch-all 'vendor' chunk, which the
            // ENTRY statically imports for react-router -> every page preloaded
            // 600KB of streaming engine it never runs. Keep it in its own chunk so
            // it downloads with the player, not with the shell.
            if (id.includes('hls.js') || id.includes('/hls.js/')) return 'hls-vendor';
            return 'vendor';
          },
          // Stable, content-hashed filenames — lets Vercel/CDN cache assets for 1 year
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },
  };
})
