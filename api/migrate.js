import { setCors, handleOptions } from './_lib/cors.js';

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  res.status(410).json({
    error: 'Endpoint migrasi runtime dinonaktifkan. Gunakan scripts/db-migrate.js dari lingkungan Development yang telah diverifikasi.',
  });
}
