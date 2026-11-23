import { sql, assertSchemaReady } from './_lib/db.js';
import { verifyToken, getBearerToken } from './_lib/auth.js';
import { setCors, handleOptions } from './_lib/cors.js';

const STATUSES = new Set(['PENDING', 'NEEDS_CONFIRMATION', 'APPROVED', 'REJECTED']);
const REVIEW_TYPES = new Set(['FIELD', 'MATCH', 'EVENT_PROPOSAL', 'DOCUMENT']);
const REVIEW_ACTIONS = new Set(['CORRECT', 'APPROVE', 'REJECT', 'NEEDS_CONFIRMATION', 'LINK']);

function json(res, status, body) { res.status(status).json(body); }
function validText(value, max = 2000) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}
function errorResponse(error) {
  if (String(error?.message || '').includes('OCR_REVIEW_SOURCE_NOT_VERIFIED')) {
    return { status: 409, message: 'Scan asli belum tersimpan dan checksum belum terverifikasi. Persetujuan, koreksi, penolakan, dan pengaitan dikunci.' };
  }
  const code = error?.code;
  if (code === 'P0002') return { status: 404, message: 'Objek review tidak ditemukan.' };
  if (['55000', '23514', '23505', '40001'].includes(code)) return { status: 409, message: 'Review berkonflik, sudah final, atau permintaan telah diproses. Muat ulang antrean.' };
  if (code === '23503') return { status: 409, message: 'Relasi Umat tidak valid atau objek canonical telah berubah.' };
  if (code === '22023') return { status: 422, message: 'Nilai, pemetaan field, atau aksi review tidak valid.' };
  return { status: 500, message: 'Gagal memproses review OCR.' };
}

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;
  if (!['GET', 'PATCH'].includes(req.method)) return json(res, 405, { error: 'Method not allowed' });
  const token = getBearerToken(req);
  if (!token) return json(res, 401, { error: 'Belum login.' });
  let actor;
  try { actor = await verifyToken(token); } catch { return json(res, 401, { error: 'Token tidak valid.' }); }
  if (actor.role !== 'admin') return json(res, 403, { error: 'Hanya admin yang dapat meninjau dokumen OCR.' });
  try { await assertSchemaReady(); } catch { return json(res, 503, { error: 'Skema inti belum siap.' }); }

  try {
    if (req.method === 'GET') {
      const status = String(req.query?.status || 'OPEN').toUpperCase();
      if (!['OPEN', 'ALL', ...STATUSES].includes(status)) return json(res, 400, { error: 'Filter status tidak valid.' });
      const limitParam = req.query?.limit;
      if (limitParam !== undefined && (typeof limitParam !== 'string' || !/^\d+$/.test(limitParam))) {
        return json(res, 400, { error: 'Batas halaman tidak valid.' });
      }
      const limit = limitParam === undefined ? 100 : Number(limitParam);
      if (!Number.isInteger(limit) || limit < 1 || limit > 250) return json(res, 400, { error: 'Batas halaman harus 1–250.' });
      const beforeCreatedAt = typeof req.query?.beforeCreatedAt === 'string' ? req.query.beforeCreatedAt : null;
      const beforeId = typeof req.query?.beforeId === 'string' ? req.query.beforeId : null;
      if ((beforeCreatedAt === null) !== (beforeId === null) ||
          (beforeCreatedAt !== null && (!Number.isFinite(Date.parse(beforeCreatedAt)) || !validText(beforeId, 160)))) {
        return json(res, 400, { error: 'Cursor halaman tidak valid.' });
      }
      const [ocrSchema] = await sql`SELECT to_regclass('public.dokumen_ocr_runs') IS NOT NULL AS ready`;
      if (!ocrSchema?.ready) return json(res, 503, { error: 'Bukti OCR batch belum tersedia pada database ini.' });
      const rows = await sql`SELECT d.id AS dokumen_id, d.source_path, d.mime_type, d.file_size_bytes, d.kub, d.kategori_folder,
          d.kategori_terbaca, d.status_pipeline, d.review_status AS document_status,
          d.notes, d.created_at, d.updated_at,
          EXISTS(SELECT 1 FROM storage_objects so
            WHERE so.owner_type='dokumen_sumber' AND so.owner_id=d.id AND so.sync_status='VERIFIED') AS storage_verified,
          COALESCE((SELECT json_agg(f ORDER BY f.created_at) FROM dokumen_ocr_field f WHERE f.dokumen_id=d.id), '[]'::json) AS fields,
          COALESCE((SELECT json_agg(m ORDER BY m.created_at) FROM dokumen_umat_match m WHERE m.dokumen_id=d.id), '[]'::json) AS matches,
          COALESCE((SELECT json_agg(p ORDER BY p.created_at) FROM dokumen_peristiwa_proposal p WHERE p.dokumen_id=d.id), '[]'::json) AS proposals,
          (SELECT json_build_object(
            'ocr_status', r.ocr_status,
            'mean_confidence', r.mean_confidence,
            'char_count', r.char_count,
            'raw_text', COALESCE(r.raw_text, (
              SELECT primary_run.raw_text FROM dokumen_ocr_runs primary_run
              WHERE primary_run.dokumen_id = r.duplicate_of_dokumen_id
              ORDER BY primary_run.processed_at DESC, primary_run.id DESC LIMIT 1
            )),
            'duplicate_of_dokumen_id', r.duplicate_of_dokumen_id,
            'engine', r.engine,
            'processed_at', r.processed_at
          ) FROM dokumen_ocr_runs r WHERE r.dokumen_id=d.id
            ORDER BY r.processed_at DESC, r.id DESC LIMIT 1) AS ocr_run
        FROM dokumen_sumber d
        WHERE (
            (${status === 'OPEN'}::boolean AND d.review_status IN ('PENDING','NEEDS_CONFIRMATION'))
            OR (${status === 'ALL'}::boolean)
            OR (${status !== 'OPEN' && status !== 'ALL'}::boolean AND d.review_status = ${status})
          )
          AND (${beforeCreatedAt}::timestamptz IS NULL OR (d.created_at, d.id) < (${beforeCreatedAt}::timestamptz, ${beforeId}::text))
        ORDER BY d.created_at DESC, d.id DESC
        LIMIT ${limit + 1}`;
      const hasMore = rows.length > limit;
      const items = hasMore ? rows.slice(0, limit) : rows;
      const last = items[items.length - 1];
      const nextCursor = hasMore && last ? { createdAt: last.created_at, id: last.dokumen_id } : null;
      return json(res, 200, { items, nextCursor });
    }

    const body = req.body || {};
    const { type, id, action, value, note, idUmat, idUmatPasangan } = body;
    if (!REVIEW_TYPES.has(type) || !validText(id, 160)) {
      return json(res, 400, { error: 'Jenis dan ID objek review wajib valid.' });
    }
    if (!REVIEW_ACTIONS.has(action) || (type === 'DOCUMENT' && !['APPROVE', 'REJECT', 'NEEDS_CONFIRMATION'].includes(action)) || (type === 'FIELD' && !['CORRECT', 'APPROVE', 'REJECT', 'NEEDS_CONFIRMATION'].includes(action)) || (type === 'MATCH' && !['LINK', 'APPROVE', 'REJECT', 'NEEDS_CONFIRMATION'].includes(action)) || (type === 'EVENT_PROPOSAL' && !['LINK', 'APPROVE', 'REJECT', 'NEEDS_CONFIRMATION'].includes(action))) return json(res, 400, { error: 'Aksi review tidak valid untuk jenis objek ini.' });
    if (type === 'FIELD' && action === 'CORRECT' && (typeof value !== 'string' || value.length > 2000)) {
      return json(res, 400, { error: 'Nilai koreksi tidak valid.' });
    }
    if (type === 'MATCH' && ['LINK', 'APPROVE'].includes(action) && !validText(idUmat, 160)) {
      return json(res, 400, { error: 'ID Umat wajib dipilih secara eksplisit.' });
    }
    if (type === 'EVENT_PROPOSAL' && action === 'LINK' && !validText(idUmat, 160)) {
      return json(res, 400, { error: 'ID Umat wajib dipilih secara eksplisit.' });
    }
    const requestId = req.headers?.['x-request-id'];
    if (!validText(requestId, 128)) return json(res, 400, { error: 'X-Request-Id wajib berupa UUID/kunci idempotensi yang valid.' });

    const rows = await sql`SELECT apply_dokumen_review(
      ${type}, ${id}, ${action}, ${actor.username},
      ${typeof value === 'string' ? value : null},
      ${typeof note === 'string' ? note.slice(0, 2000) : null},
      ${requestId}, ${typeof idUmat === 'string' ? idUmat : null},
      ${typeof idUmatPasangan === 'string' && idUmatPasangan ? idUmatPasangan : null}
    ) AS result`;
    return json(res, 200, rows[0].result);
  } catch (error) {
    const mapped = errorResponse(error);
    return json(res, mapped.status, { error: mapped.message });
  }
}
