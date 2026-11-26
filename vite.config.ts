import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'appmi-api-dev-server',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (!req.url || !req.url.startsWith('/api/')) return next();

          const urlPath = req.url.split('?')[0];
          const relative = urlPath.replace(/^\/api\//, '').replace(/\/+$/, '');
          if (!relative) return next();

          // Shim Vercel-style response helpers with local typed adapters.
          const apiReq = req as typeof req & { body?: unknown };
          const apiRes = res as typeof res & {
            status: (code: number) => typeof res;
            json: (data: unknown) => typeof res;
          };
          apiRes.status = (code: number) => { res.statusCode = code; return res; };
          apiRes.json = (data: unknown) => {
            if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(data));
            return res;
          };

          // Parse JSON body like Vercel does.
          if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
            const chunks: Buffer[] = [];
            for await (const chunk of req) chunks.push(Buffer.from(chunk));
            const raw = Buffer.concat(chunks).toString('utf8');
            if (raw) {
              const ct = String(req.headers['content-type'] || '');
              if (ct.includes('application/json')) {
                try { apiReq.body = JSON.parse(raw) as unknown; }
                catch { apiReq.body = raw; }
              } else {
                apiReq.body = raw;
              }
            } else {
              apiReq.body = {};
            }
          }

          try {
            const candidates = [`/api/${relative}.js`, `/api/${relative}.ts`];
            let mod: { default?: unknown; handler?: unknown } | null = null;

            let lastErr: unknown = null;
            for (const candidate of candidates) {
              try { mod = await server.ssrLoadModule(candidate); lastErr = null; break; }
              catch (e: unknown) { lastErr = e; const message = e instanceof Error ? e.message : String(e); if (!/Failed to load url|Cannot find module|ENOENT/.test(message)) throw e; }
            }
            if (!mod) throw lastErr;
            const handler = mod.default || mod.handler;
            if (typeof handler !== 'function') {
              res.statusCode = 404;
              res.end('Handler not found');
              return;
            }
            await (handler as (request: typeof apiReq, response: typeof apiRes) => Promise<void> | void)(apiReq, apiRes);
            if (!res.writableEnded) res.end();
          } catch (err: unknown) {
            // Fall through to Vite for unknown paths.
            const code = err instanceof Error && 'code' in err ? String((err as NodeJS.ErrnoException).code) : '';
            const message = err instanceof Error ? err.message : String(err);
            if (code === 'ENOENT' || /Cannot find module|Failed to resolve import/.test(message)) {
              return next();
            }
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: message || 'API error' }));
          }
        });
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/generativelanguage\.googleapis\.com\/.*/,
            handler: 'NetworkOnly',
            options: { cacheName: 'llm-api-cache' },
          },
        ],
      },
      manifest: {
        name: 'APPMI — Statistik Umat Lingkungan',
        short_name: 'APPMI',
        description: 'Aplikasi Input & Verifikasi Statistik Umat (1 Lingkungan)',
        lang: 'id',
        start_url: '/',
        display: 'standalone',
        background_color: '#F6F8FB',
        theme_color: '#285A9D',
        icons: [
          {
            src: '/icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
          },
          {
            src: '/icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@engine': new URL('./src/engine', import.meta.url).pathname,
      '@db': new URL('./src/db', import.meta.url).pathname,
      '@backup': new URL('./src/backup', import.meta.url).pathname,
      '@export': new URL('./src/export', import.meta.url).pathname,
      '@import': new URL('./src/import', import.meta.url).pathname,
      '@llm': new URL('./src/llm', import.meta.url).pathname,
      '@ui': new URL('./src/ui', import.meta.url).pathname,
      '@generated': new URL('./src/generated', import.meta.url).pathname,
    },
  },
  test: {
    environment: 'node',
    globals: false,
    include: ['tests/**/*.{test,spec}.{ts,tsx}', 'src/**/*.{test,spec}.{ts,tsx}'],
  },
});
