import { checkCredentials, createToken, buildAuthCookie, periksaBatasLogin, catatLoginGagal, hapusLoginGagal } from '../_lib/auth.js';
import { setCors, handleOptions } from '../_lib/cors.js';

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const { username, password } = req.body || {};
  const user = String(username || '').slice(0, 160);
  let limit;
  try {
    limit = await periksaBatasLogin(req, user);
  } catch {
    res.status(503).json({ error: 'Layanan autentikasi belum siap.' });
    return;
  }
  if (limit.blocked) {
    res.setHeader('Retry-After', String(limit.retryAfter));
    res.status(429).json({ error: 'Terlalu banyak percobaan login. Coba lagi setelah 15 menit.' });
    return;
  }
  if (!checkCredentials(user, String(password || ''))) {
    try {
      const result = await catatLoginGagal(limit.keyHashes);
      if (result.blocked) {
        res.setHeader('Retry-After', String(result.retryAfter));
        res.status(429).json({ error: 'Terlalu banyak percobaan login. Coba lagi setelah 15 menit.' });
        return;
      }
    } catch {
      res.status(503).json({ error: 'Layanan autentikasi belum siap.' });
      return;
    }
    res.status(401).json({ error: 'Username atau password salah.' });
    return;
  }
  try {
    await hapusLoginGagal(limit.keyHashes);
  } catch {
    res.status(503).json({ error: 'Layanan autentikasi belum siap.' });
    return;
  }
  let token;
  try {
    token = await createToken(user, req);
  } catch {
    res.status(503).json({ error: 'Layanan sesi belum siap. Silakan coba kembali.' });
    return;
  }
  res.setHeader('Set-Cookie', buildAuthCookie(token));
  res.status(200).json({ username: user });
}