// Fitur LLM dinonaktifkan sementara atas keputusan pemilik aplikasi.
export default function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Allow', 'GET');
  res.status(410).json({ error: 'Fitur LLM sedang dinonaktifkan.' });
}
