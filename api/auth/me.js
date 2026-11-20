import { verifyToken, getBearerToken, clearAuthCookie } from '../_lib/auth.js';
import { setCors, handleOptions } from '../_lib/cors.js';

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const token = getBearerToken(req);
  if (!token) { res.status(401).json({ error: 'Belum login.' }); return; }
  try {
    const payload = await verifyToken(token);
    res.status(200).json({ username: payload.username, role: payload.role });
  } catch {
    res.setHeader('Set-Cookie', clearAuthCookie());
    res.status(401).json({ error: 'Token tidak valid.' });
  }
}