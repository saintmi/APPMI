export function originDiizinkan(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  const configured = process.env.FRONTEND_ORIGIN;
  if (configured) return origin === configured;
  // Local development may use the Vite origin; production must configure an
  // exact FRONTEND_ORIGIN and must never fall back to wildcard credentials.
  if (!process.env.VERCEL && process.env.NODE_ENV !== 'production') {
    try {
      const parsed = new URL(origin);
      return ['http:', 'https:'].includes(parsed.protocol) &&
        ['localhost', '127.0.0.1'].includes(parsed.hostname);
    } catch {
      return false;
    }
  }
  return false;
}

export function setCors(res, req = null) {
  const origin = req?.headers?.origin;
  if (origin && originDiizinkan(req)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,If-Match');
}

export function handleOptions(req, res) {
  if (!originDiizinkan(req) || req.headers?.['sec-fetch-site'] === 'cross-site') {
    res.status(403).json({ error: 'Origin tidak diizinkan.' });
    return true;
  }
  if (req.method === 'OPTIONS') {
    setCors(res, req);
    res.status(204).end();
    return true;
  }
  return false;
}
