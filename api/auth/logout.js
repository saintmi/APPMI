import { clearAuthCookie, getBearerToken, revokeToken } from '../_lib/auth.js';
import { setCors, handleOptions } from '../_lib/cors.js';

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const token = getBearerToken(req);
  if (token) await revokeToken(token);
  res.setHeader('Set-Cookie', clearAuthCookie());
  res.status(200).json({ ok: true });
}