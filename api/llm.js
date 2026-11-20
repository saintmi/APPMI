import { randomUUID } from 'node:crypto';
import { sql, ensureSchema } from './_lib/db.js';
import { verifyToken, getBearerToken } from './_lib/auth.js';
import { setCors, handleOptions } from './_lib/cors.js';
import { encryptLLMKey, decryptLLMKey } from './_lib/llm-crypto.js';

const ALLOWED_MODELS = new Set(['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.6-flash']);
const MAX_PROMPT_CHARS = 20000;
export default async function handler(req, res) {
  setCors(res); res.setHeader('Cache-Control', 'no-store');
  if (handleOptions(req, res)) return;
  const token = getBearerToken(req);
  if (!token) { res.status(401).json({ error: 'Belum login.' }); return; }
  try { await verifyToken(token); } catch { res.status(401).json({ error: 'Token tidak valid.' }); return; }
  await ensureSchema();
  if (req.method === 'GET') {
    try {
      const sRows = await sql`SELECT * FROM llm_settings WHERE id = 1`;
      const kRows = await sql`SELECT id, label, key_suffix, aktif, pemakaian_hari_ini, istirahat_sampai, galat_terakhir FROM llm_keys ORDER BY created_at`;
      res.status(200).json({ settings: sRows.length ? { diaktifkan: !!sRows[0].diaktifkan, modeHanyaStruktur: !!sRows[0].mode_hanya_struktur, tingkat: sRows[0].model_tingkat ?? [] } : null,
        kunci: kRows.map((r) => ({ id: r.id, label: r.label, suffix: r.key_suffix, aktif: !!r.aktif,
          pemakaianHariIni: r.pemakaian_hari_ini ?? 0, istirahatSampai: r.istirahat_sampai ? new Date(r.istirahat_sampai).getTime() : undefined, galatTerakhir: r.galat_terakhir ?? null })) });
      return;
    } catch { res.status(500).json({ error: 'Gagal memuat pengaturan LLM.' }); return; }
  }
  if (req.method === 'PUT') {
    const body = req.body || {};
    if (Array.isArray(body.kunci)) { res.status(400).json({ error: 'Daftar kunci plaintext ditolak.' }); return; }
    const cfg = body.konfigurasi || {};
    try {
      await sql`INSERT INTO llm_settings (id, diaktifkan, mode_hanya_struktur, model_tingkat, updated_at)
        VALUES (1, ${!!cfg.diaktifkan}, ${cfg.modeHanyaStruktur !== false}, ${JSON.stringify(cfg.tingkat ?? [])}::jsonb, now())
        ON CONFLICT (id) DO UPDATE SET diaktifkan = EXCLUDED.diaktifkan, mode_hanya_struktur = EXCLUDED.mode_hanya_struktur, model_tingkat = EXCLUDED.model_tingkat, updated_at = now()`;
      res.status(200).json({ ok: true }); return;
    } catch { res.status(500).json({ error: 'Gagal menyimpan pengaturan LLM.' }); return; }
  }
  if (req.method === 'POST') {
    const body = req.body || {};
    if (body.action === 'save-key') {
      try {
        const encrypted = encryptLLMKey(body.nilai);
        const label = String(body.label || '').trim().slice(0, 80);
        if (!label) { res.status(400).json({ error: 'Label kunci wajib diisi.' }); return; }
        await sql`INSERT INTO llm_keys (id, label, key_encrypted, key_suffix, aktif, updated_at)
          VALUES (${randomUUID()}, ${label}, ${encrypted}, ${body.nilai.slice(-4)}, true, now())`;
        res.status(201).json({ ok: true }); return;
      } catch (err) {
        const configured = !(err instanceof Error && err.message.includes('LLM_ENCRYPTION_KEY'));
        res.status(configured ? 400 : 503).json({ error: configured ? 'Format kunci API tidak valid.' : 'Penyimpanan kunci belum dikonfigurasi aman di server.' }); return;
      }
    }
    if (body.action === 'generate') {
      const modelId = String(body.modelId || ''), prompt = body.prompt;
      if (!ALLOWED_MODELS.has(modelId) || typeof prompt !== 'string' || !prompt.trim() || prompt.length > MAX_PROMPT_CHARS) {
        res.status(400).json({ error: 'Model atau prompt tidak valid.' }); return;
      }
      try {
        const rows = await sql`SELECT id, key_encrypted FROM llm_keys WHERE aktif = true AND (istirahat_sampai IS NULL OR istirahat_sampai <= now()) ORDER BY created_at LIMIT 1`;
        if (!rows.length) { res.status(503).json({ error: 'Tidak ada kunci LLM aktif.' }); return; }
        const apiKey = decryptLLMKey(rows[0].key_encrypted), controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 25000);
        try {
          const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(apiKey)}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: {
              temperature: 0.1, topP: 0.8, topK: 20, maxOutputTokens: 2048,
              ...(body.responseMimeType === 'application/json' ? { responseMimeType: 'application/json' } : {}),
            } }),
          });
          if (!upstream.ok) { await sql`UPDATE llm_keys SET galat_terakhir = ${'Upstream HTTP ' + upstream.status}, updated_at = now() WHERE id = ${rows[0].id}`;
            res.status(upstream.status === 429 ? 429 : 502).json({ error: 'Penyedia LLM gagal memproses permintaan.' }); return; }
          const result = await upstream.json();
          res.status(200).json({ text: result.candidates?.[0]?.content?.parts?.[0]?.text ?? '' }); return;
        } finally { clearTimeout(timer); }
      } catch (err) {
        const configured = !(err instanceof Error && err.message.includes('LLM_ENCRYPTION_KEY'));
        res.status(503).json({ error: configured ? 'Permintaan LLM gagal diproses.' : 'LLM belum dikonfigurasi dengan kunci enkripsi server.' }); return;
      }
    }
    res.status(400).json({ error: 'Action LLM tidak dikenal.' }); return;
  }
  if (req.method === 'PATCH') {
    const { id, aktif } = req.body || {};
    if (typeof id !== 'string' || typeof aktif !== 'boolean') { res.status(400).json({ error: 'Permintaan status kunci tidak valid.' }); return; }
    await sql`UPDATE llm_keys SET aktif = ${aktif}, updated_at = now() WHERE id = ${id}`;
    res.status(200).json({ ok: true }); return;
  }
  if (req.method === 'DELETE') {
    const id = String(req.query?.id || '');
    if (!id) { res.status(400).json({ error: 'ID kunci wajib diisi.' }); return; }
    await sql`DELETE FROM llm_keys WHERE id = ${id}`;
    res.status(200).json({ ok: true }); return;
  }
  res.status(405).json({ error: 'Method not allowed' });
}
