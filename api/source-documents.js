import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import path from 'node:path';
import { sql, assertSchemaReady } from './_lib/db.js';
import { verifyToken, getBearerToken } from './_lib/auth.js';
import { setCors, handleOptions } from './_lib/cors.js';

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'ap-southeast-1',
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
  forcePathStyle: true,
});

function json(res, status, body) { res.status(status).json(body); }
function validId(value) { return typeof value === 'string' && value.trim().length > 0 && value.length <= 160; }

async function signedDocumentUrl(row) {
  const bucket = row.bucket || process.env.AWS_BUCKET;
  if (!bucket || !row.object_key) return null;
  return getSignedUrl(s3, new GetObjectCommand({
    Bucket: bucket,
    Key: row.object_key,
    ResponseContentDisposition: `inline; filename="${path.basename(row.source_path).replace(/["\\r\\n]/g, '_')}"`,
    ResponseContentType: row.mime_type || 'application/octet-stream',
    ResponseCacheControl: 'private, no-store',
  }), { expiresIn: 120 });
}

async function findApprovedEvidence(idUmat, idPeristiwa, dokumenId = null) {
  return sql`
    SELECT DISTINCT d.id AS dokumen_id, d.source_path, d.kub,
      d.kategori_folder, d.kategori_terbaca, d.mime_type,
      d.file_size_bytes, so.bucket, so.object_key,
      ep.jenis_peristiwa, ep.tanggal AS tanggal_proposal, p.id AS id_peristiwa
    FROM dokumen_sumber d
    JOIN storage_objects so ON so.owner_type='dokumen_sumber' AND so.owner_id=d.id AND so.sync_status='VERIFIED'
    JOIN dokumen_umat_match m
      ON m.dokumen_id=d.id AND m.id_umat=${idUmat} AND m.status_review='APPROVED'
    JOIN dokumen_peristiwa_proposal ep
      ON ep.dokumen_id=d.id AND ep.id_umat=${idUmat} AND ep.status_review='APPROVED'
    JOIN peristiwa p
      ON p.id_umat=ep.id_umat AND p.jenis=ep.jenis_peristiwa
      AND ep.tanggal IS NOT NULL
      AND (p.tanggal=to_char(ep.tanggal,'DD/MM/YYYY') OR p.tanggal=ep.tanggal::text)
    WHERE p.id=${idPeristiwa}
      AND (${dokumenId}::text IS NULL OR d.id=${dokumenId})
    ORDER BY d.source_path
  `;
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


    // Multiplex the registry through this existing function to stay within
    // Vercel Hobby's 12-serverless-function deployment limit.
    if (req.query?.action === 'center') {
      const limitRaw = req.query?.limit;
      const offsetRaw = req.query?.offset;
      const limit = limitRaw === undefined ? 100 : (/^\d+$/.test(limitRaw) ? Number(limitRaw) : NaN);
      const offset = offsetRaw === undefined ? 0 : (/^\d+$/.test(offsetRaw) ? Number(offsetRaw) : NaN);
      const q = typeof req.query?.q === 'string' ? req.query.q.trim().slice(0, 160) : '';
      const status = typeof req.query?.status === 'string' ? req.query.status.toUpperCase() : 'ALL';
      if (!Number.isInteger(limit) || limit < 1 || limit > 100 ||
          !Number.isSafeInteger(offset) || offset < 0 || offset > 1000000 ||
          !['ALL','PENDING','NEEDS_CONFIRMATION','APPROVED','REJECTED'].includes(status)) {
        return json(res, 400, { error: 'Filter atau posisi halaman tidak valid.' });
      }
      const allStatuses = status === 'ALL';
      const rows = await sql`SELECT d.id AS dokumen_id,d.source_path,d.mime_type,d.file_size_bytes,d.kub,d.kategori_folder,d.kategori_terbaca,d.status_pipeline,d.review_status AS document_status,d.created_at,d.updated_at,
        EXISTS(SELECT 1 FROM storage_objects so WHERE so.owner_type='dokumen_sumber' AND so.owner_id=d.id AND so.sync_status='VERIFIED') AS storage_verified,
        (SELECT count(*)::int FROM dokumen_umat_match m WHERE m.dokumen_id=d.id) AS match_count,
        (SELECT count(*)::int FROM dokumen_peristiwa_proposal p WHERE p.dokumen_id=d.id) AS event_proposal_count,
        (SELECT count(*)::int FROM dokumen_ocr_field f WHERE f.dokumen_id=d.id) AS field_count
        FROM dokumen_sumber d
        WHERE (${allStatuses} OR d.review_status=${status})
          AND (${q}='' OR d.source_path ILIKE '%'||${q}||'%' OR COALESCE(d.kub,'') ILIKE '%'||${q}||'%' OR COALESCE(d.kategori_folder,'') ILIKE '%'||${q}||'%' OR COALESCE(d.kategori_terbaca,'') ILIKE '%'||${q}||'%' OR d.id::text ILIKE '%'||${q}||'%')
        ORDER BY d.created_at DESC,d.id DESC LIMIT ${limit+1} OFFSET ${offset}`;
      const hasMore = rows.length > limit;
      const items = hasMore ? rows.slice(0, limit) : rows;
      const [summary] = await sql`SELECT count(*)::int AS total,count(*) FILTER(WHERE review_status IN ('PENDING','NEEDS_CONFIRMATION'))::int AS open,count(*) FILTER(WHERE review_status='APPROVED')::int AS approved,count(*) FILTER(WHERE review_status='REJECTED')::int AS rejected FROM dokumen_sumber`;
      res.setHeader('Cache-Control', 'private, no-store');
      return json(res, 200, { items, hasMore, summary, limit, offset });
    }

  const rawUmatId = req.query?.umatId;
  const rawEventId = req.query?.eventId;
  const idUmat = typeof rawUmatId === 'string' ? rawUmatId : '';
  const idPeristiwa = typeof rawEventId === 'string' ? rawEventId : '';
  const dokumenId = typeof req.query?.fileId === 'string' && req.query.fileId.length > 0 ? req.query.fileId : null;
  const hasUmatContext = idUmat.length > 0;
  const hasEventContext = idPeristiwa.length > 0;

  try {
    if ((hasUmatContext && !validId(idUmat)) || (hasEventContext && !validId(idPeristiwa)) || (dokumenId && !validId(dokumenId))) {
      return json(res, 400, { error: 'Konteks atau ID dokumen tidak valid.' });
    }

    // Umat scan preview is minted on demand, not when the list is loaded.
    // This prevents a signed URL from expiring while a petugas is reviewing data.
    if (hasUmatContext && !hasEventContext && dokumenId) {
      const rows = await sql`
        SELECT d.id AS dokumen_id, d.source_path, d.mime_type, so.bucket, so.object_key
        FROM dokumen_sumber d
        JOIN storage_objects so
          ON so.owner_type='dokumen_sumber' AND so.owner_id=d.id AND so.sync_status='VERIFIED'
        JOIN dokumen_umat_match m
          ON m.dokumen_id=d.id AND m.id_umat=${idUmat} AND m.status_review='APPROVED'
        WHERE d.id=${dokumenId}
        LIMIT 1
      `;
      if (!rows.length) return json(res, 404, { error: 'Dokumen tidak ditemukan atau belum disetujui untuk Umat ini.' });
      const url = await signedDocumentUrl(rows[0]);
      if (!url) return json(res, 503, { error: 'Penyimpanan dokumen belum dikonfigurasi.' });
      await sql`INSERT INTO source_document_access_audit
        (actor, dokumen_id, id_umat, id_peristiwa, access_context, accessed_at)
        VALUES (${actor.username}, ${rows[0].dokumen_id}, ${idUmat}, NULL, 'REVIEW_PREVIEW', now())`;
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Location', url);
      return res.status(302).end();
    }

    // Umat review: show only integrity-verified documents explicitly linked to
    // this canonical Umat. This is available from both personal-data review
    // and the "Perlu Ditindaklanjuti" route (which opens the same Umat card).
    if (hasUmatContext && !hasEventContext && !dokumenId) {
      const rows = await sql`
        SELECT DISTINCT d.id AS dokumen_id, d.source_path, d.kub,
          d.kategori_folder, d.kategori_terbaca, d.mime_type,
          d.file_size_bytes, so.bucket, so.object_key
        FROM dokumen_sumber d
        JOIN storage_objects so
          ON so.owner_type='dokumen_sumber' AND so.owner_id=d.id AND so.sync_status='VERIFIED'
        JOIN dokumen_umat_match m
          ON m.dokumen_id=d.id AND m.id_umat=${idUmat} AND m.status_review='APPROVED'
        ORDER BY d.source_path
      `;
      const items = rows.map(row => ({
        dokumenId: row.dokumen_id,
        namaFile: path.basename(row.source_path),
        kub: row.kub,
        kategori: row.kategori_terbaca || row.kategori_folder,
        mimeType: row.mime_type,
        ukuran: Number(row.file_size_bytes) || null,
        url: `/api/source-documents?umatId=${encodeURIComponent(idUmat)}&fileId=${encodeURIComponent(row.dokumen_id)}`,
      }));
      res.setHeader('Cache-Control', 'private, no-store');
      return json(res, 200, { items });
    }

    if (hasUmatContext !== hasEventContext) return json(res, 400, { error: 'umatId dan eventId harus diberikan bersama.' });

    // Review preview: admin may inspect a registered, integrity-verified source
    // document before approving its Umat/event relationship. Every preview is
    // audited with an explicit REVIEW_PREVIEW context before URL release.
    if (dokumenId && !hasUmatContext) {
      const previewRows = await sql`
        SELECT d.id AS dokumen_id, d.source_path, d.mime_type, so.bucket, so.object_key
        FROM dokumen_sumber d
        JOIN storage_objects so
          ON so.owner_type='dokumen_sumber' AND so.owner_id=d.id AND so.sync_status='VERIFIED'
        WHERE d.id=${dokumenId}
        LIMIT 1
      `;
      if (!previewRows.length) return json(res, 404, { error: 'Dokumen tidak ditemukan atau belum terverifikasi di penyimpanan private.' });
      const url = await signedDocumentUrl(previewRows[0]);
      if (!url) return json(res, 503, { error: 'Penyimpanan dokumen belum dikonfigurasi.' });
      await sql`INSERT INTO source_document_access_audit
        (actor, dokumen_id, id_umat, id_peristiwa, access_context, accessed_at)
        VALUES (${actor.username}, ${previewRows[0].dokumen_id}, NULL, NULL, 'REVIEW_PREVIEW', now())`;
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Location', url);
      return res.status(302).end();
    }

    if (!hasUmatContext || !hasEventContext) return json(res, 400, { error: 'umatId dan eventId wajib diisi untuk bukti peristiwa.' });
    const rows = await findApprovedEvidence(idUmat, idPeristiwa, dokumenId);
    if (dokumenId) {
      if (!rows.length) return json(res, 404, { error: 'Dokumen tidak ditemukan atau belum disetujui untuk Umat dan peristiwa ini.' });
      const url = await signedDocumentUrl(rows[0]);
      if (!url) return json(res, 503, { error: 'Penyimpanan dokumen belum dikonfigurasi.' });
      // Audit must commit before the short-lived signed URL is released.
      await sql`INSERT INTO source_document_access_audit
        (actor, dokumen_id, id_umat, id_peristiwa, access_context, accessed_at)
        VALUES (${actor.username}, ${rows[0].dokumen_id}, ${idUmat}, ${idPeristiwa}, 'APPROVED_EVENT', now())`;
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Location', url);
      return res.status(302).end();
    }
    const items = await Promise.all(rows.map(async (row) => ({
      dokumenId: row.dokumen_id,
      namaFile: path.basename(row.source_path),
      sourcePath: row.source_path,
      kub: row.kub,
      kategori: row.kategori_terbaca || row.kategori_folder,
      mimeType: row.mime_type,
      ukuran: Number(row.file_size_bytes) || null,
      url: `/api/source-documents?umatId=${encodeURIComponent(idUmat)}&eventId=${encodeURIComponent(idPeristiwa)}&fileId=${encodeURIComponent(row.dokumen_id)}`,
    })));
    return json(res, 200, { items });
  } catch {
    return json(res, 500, { error: 'Gagal memuat dokumen sumber.' });
  }
}
