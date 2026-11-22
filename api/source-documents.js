import { createReadStream, existsSync } from 'node:fs';
import path from 'node:path';
import { sql, assertSchemaReady } from './_lib/db.js';
import { verifyToken, getBearerToken } from './_lib/auth.js';
import { setCors, handleOptions } from './_lib/cors.js';

const ROOT_PREFIX = 'docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB/';
function json(res, status, body) { res.status(status).json(body); }
function validId(value) { return typeof value === 'string' && value.trim().length > 0 && value.length <= 160; }

async function findApprovedEvidence(idUmat, idPeristiwa, dokumenId = null) {
  return sql`
    SELECT DISTINCT d.id AS dokumen_id, d.source_path, d.kub,
      d.kategori_folder, d.kategori_terbaca, d.mime_type,
      d.file_size_bytes, ep.jenis_peristiwa, ep.tanggal AS tanggal_proposal,
      p.id AS id_peristiwa
    FROM dokumen_sumber d
    JOIN dokumen_umat_match m
      ON m.dokumen_id=d.id AND m.id_umat=${idUmat} AND m.status_review='APPROVED'
    JOIN dokumen_peristiwa_proposal ep
      ON ep.dokumen_id=d.id AND ep.id_umat=${idUmat} AND ep.status_review='APPROVED'
    JOIN peristiwa p
      ON p.id_umat=ep.id_umat
      AND p.jenis=ep.jenis_peristiwa
      AND (
        ep.tanggal IS NULL
        OR p.tanggal=to_char(ep.tanggal,'DD/MM/YYYY')
        OR p.tanggal=ep.tanggal::text
      )
    WHERE p.id=${idPeristiwa}
      AND (${dokumenId}::text IS NULL OR d.id=${dokumenId})
    ORDER BY d.source_path
  `;
}

function resolveSourcePath(sourcePath) {
  if (typeof sourcePath !== 'string' || !sourcePath.startsWith(ROOT_PREFIX)) return null;
  if (sourcePath.includes('\\') || sourcePath.split('/').some((part) => !part || part === '.' || part === '..')) return null;
  const root = path.resolve(process.cwd(), 'docs', 'BERKAS UMAT MARIA IMMACULATA TIAP KUB');
  const full = path.resolve(process.cwd(), sourcePath);
  return full.startsWith(root + path.sep) ? full : null;
}

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
  const token = getBearerToken(req);
  if (!token) return json(res, 401, { error: 'Belum login.' });
  let actor;
  try { actor = await verifyToken(token); } catch { return json(res, 401, { error: 'Token tidak valid.' }); }
  if (actor.role !== 'admin') return json(res, 403, { error: 'Akses dokumen sumber memerlukan peran admin.' });
  try { await assertSchemaReady(); } catch { return json(res, 503, { error: 'Skema inti belum siap.' }); }

  const idUmat = String(req.query?.umatId || '');
  const idPeristiwa = String(req.query?.eventId || '');
  const dokumenId = typeof req.query?.fileId === 'string' ? req.query.fileId : null;
  if (dokumenId && !idUmat && !idPeristiwa) {
    if (!validId(dokumenId)) return json(res, 400, { error: 'ID dokumen tidak valid.' });
    try {
      const docs = await sql`SELECT source_path, mime_type FROM dokumen_sumber WHERE id=${dokumenId} LIMIT 1`;
      if (!docs.length) return json(res, 404, { error: 'Dokumen sumber tidak ditemukan.' });
      const filePath = resolveSourcePath(docs[0].source_path);
      if (!filePath || !existsSync(filePath)) return json(res, 404, { error: 'File scan sumber tidak tersedia pada runtime aplikasi.' });
      const safeName = path.basename(filePath).replace(/[\\r\\n"]/g, '_');
      res.setHeader('Content-Type', docs[0].mime_type || 'application/octet-stream');
      res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      const stream = createReadStream(filePath);
      stream.on('error', () => { if (!res.headersSent) json(res, 404, { error: 'File scan tidak dapat dibaca.' }); else res.destroy(); });
      stream.pipe(res);
      return;
    } catch { return json(res, 500, { error: 'Gagal membuka dokumen sumber.' }); }
  }
  if (!validId(idUmat) || !validId(idPeristiwa)) return json(res, 400, { error: 'umatId dan eventId wajib diisi.' });

  try {
    const rows = await findApprovedEvidence(idUmat, idPeristiwa, dokumenId);
    if (dokumenId) {
      if (!rows.length) return json(res, 404, { error: 'Dokumen tidak ditemukan atau belum disetujui untuk Umat dan peristiwa ini.' });
      const filePath = resolveSourcePath(rows[0].source_path);
      if (!filePath || !existsSync(filePath)) return json(res, 404, { error: 'File scan sumber tidak tersedia pada runtime aplikasi.' });
      const mime = rows[0].mime_type || 'application/octet-stream';
      const safeName = path.basename(filePath).replace(/[\r\n"]/g, '_');
      res.setHeader('Content-Type', mime);
      res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      const stream = createReadStream(filePath);
      stream.on('error', () => { if (!res.headersSent) json(res, 404, { error: 'File scan tidak dapat dibaca.' }); else res.destroy(); });
      stream.pipe(res);
      return;
    }
    return json(res, 200, {
      items: rows.map((row) => ({
        dokumenId: row.dokumen_id,
        namaFile: path.basename(row.source_path),
        sourcePath: row.source_path,
        kub: row.kub,
        kategori: row.kategori_terbaca || row.kategori_folder,
        mimeType: row.mime_type,
        ukuran: Number(row.file_size_bytes) || null,
        url: `/api/source-documents?umatId=${encodeURIComponent(idUmat)}&eventId=${encodeURIComponent(idPeristiwa)}&fileId=${encodeURIComponent(row.dokumen_id)}`,
      })),
    });
  } catch {
    return json(res, 500, { error: 'Gagal memuat dokumen sumber.' });
  }
}
