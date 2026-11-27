import 'dotenv/config';
import { createServer } from 'node:http';
import { createReadStream, promises as fs } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const DIST = resolve(ROOT, 'dist');
const API_ROOT = resolve(ROOT, 'api');
const MAX_BODY_BYTES = 6 * 1024 * 1024;
const MIME = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'], ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'], ['.webmanifest', 'application/manifest+json'],
  ['.svg', 'image/svg+xml'], ['.png', 'image/png'], ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'], ['.webp', 'image/webp'], ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'], ['.txt', 'text/plain; charset=utf-8'],
]);
const handlerCache = new Map();

function addVercelResponseHelpers(res) {
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (value) => {
    if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (!res.writableEnded) res.end(JSON.stringify(value));
    return res;
  };
}

async function parseBody(req) {
  if (['GET', 'HEAD'].includes(req.method || 'GET')) return undefined;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('Request body too large.'), { statusCode: 413 });
    chunks.push(chunk);
  }
  if (!size) return {};
  const raw = Buffer.concat(chunks);
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (contentType.includes('application/json')) {
    try { return JSON.parse(raw.toString('utf8')); }
    catch { throw Object.assign(new Error('Invalid JSON request body.'), { statusCode: 400 }); }
  }
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(raw.toString('utf8')));
  }
  return raw;
}

function resolveApiHandler(pathname) {
  const relative = pathname.startsWith('/') ? pathname.slice(1) : pathname;
  if (!relative || relative.includes('\\') || relative.split('/').some((part) => !part || part === '.' || part === '..')) return null;
  const file = resolve(API_ROOT, `${relative}.js`);
  if (!file.startsWith(API_ROOT + sep)) return null;
  return file;
}

async function dispatchApi(req, res, url) {
  const file = resolveApiHandler(url.pathname);
  if (!file) return false;
  let stat;
  try { stat = await fs.stat(file); } catch { return false; }
  if (!stat.isFile()) return false;
  let loaded = handlerCache.get(file);
  if (!loaded) {
    loaded = import(pathToFileURL(file).href);
    handlerCache.set(file, loaded);
  }
  const mod = await loaded;
  const handler = mod.default || mod.handler;
  if (typeof handler !== 'function') {
    res.statusCode = 500;
    res.json({ error: 'API handler is not configured.' });
    return true;
  }
  req.query = Object.fromEntries(url.searchParams.entries());
  req.body = await parseBody(req);
  addVercelResponseHelpers(res);
  await handler(req, res);
  if (!res.writableEnded) res.end();
  return true;
}

async function serveStatic(req, res, url) {
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); }
  catch { res.statusCode = 400; res.end('Bad Request'); return; }
  const relative = pathname.startsWith('/') ? pathname.slice(1) : pathname;
  let target = resolve(DIST, relative || 'index.html');
  if (target !== DIST && !target.startsWith(DIST + sep)) {
    res.statusCode = 400; res.end('Bad Request'); return;
  }
  try {
    const stat = await fs.stat(target);
    if (stat.isDirectory()) target = resolve(target, 'index.html');
    const finalStat = await fs.stat(target);
    if (!finalStat.isFile()) throw new Error('not-file');
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME.get(extname(target).toLowerCase()) || 'application/octet-stream');
    res.setHeader('Content-Length', String(finalStat.size));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (target.includes(`${sep}assets${sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    else if (extname(target) === '.html' || target.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
    else res.setHeader('Cache-Control', 'public, max-age=3600');
    if (req.method === 'HEAD') res.end(); else createReadStream(target).pipe(res);
  } catch {
    if (!extname(pathname) || pathname.endsWith('/')) {
      const index = resolve(DIST, 'index.html');
      try {
        const stat = await fs.stat(index);
        res.statusCode = 200;
        res.setHeader('Content-Type', MIME.get('.html'));
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Content-Length', String(stat.size));
        if (req.method === 'HEAD') res.end(); else createReadStream(index).pipe(res);
      } catch { res.statusCode = 503; res.end('Application build is unavailable.'); }
    } else { res.statusCode = 404; res.end('Not Found'); }
  }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://railway.internal');
    if (req.method === 'GET' && url.pathname === '/healthz') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify({ ok: true, service: 'appmi-web' }));
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      const handled = await dispatchApi(req, res, url);
      if (!handled) {
        addVercelResponseHelpers(res);
        res.statusCode = 404;
        res.json({ error: 'API endpoint not found.' });
      }
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
      res.statusCode = 405; res.setHeader('Allow', 'GET, HEAD'); res.end('Method Not Allowed'); return;
    }
    await serveStatic(req, res, url);
  } catch (error) {
    if (!res.headersSent) {
      res.statusCode = Number(error?.statusCode) || 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: res.statusCode === 500 ? 'Internal server error.' : error.message }));
    } else if (!res.writableEnded) res.destroy(error);
    if (res.statusCode >= 500) process.stderr.write(`[appmi-server] ${error?.stack || error}\n`);
  }
});

const port = Number(process.env.PORT || 3000);
server.listen(port, '0.0.0.0', () => process.stdout.write(`APPMI Railway server listening on ${port}\n`));
