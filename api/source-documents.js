import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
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
  if (!['GET', 'POST'].includes(req.method)) return json(res, 405, { error: 'Method not allowed' });
  const token = getBearerToken(req);
  if (!token) return json(res, 401, { error: 'Belum login.' });
  let actor;
  try { actor = await verifyToken(token); } catch { return json(res, 401, { error: 'Token tidak valid.' }); }
  if (actor.role !== 'admin') return json(res, 403, { error: 'Akses dokumen sumber memerlukan peran admin.' });
  try { await assertSchemaReady(); } catch { return json(res, 503, { error: 'Skema inti belum siap.' }); }

  if (req.method === 'POST') {
    if (req.query?.action !== 'link') return json(res, 405, { error: 'Aksi dokumen tidak didukung.' });
    const body = req.body || {};
    const dokumenId = body.dokumenId;
    const idUmat = body.idUmat;
    const peran = typeof body.peran === 'string' ? body.peran.toUpperCase() : 'SUBJEK';
    const allowedRoles = new Set(['SUBJEK','ANGGOTA_KELUARGA','KEPALA_KELUARGA','PASANGAN','SAKSI','LAINNYA']);
    if (!validId(dokumenId) || !validId(idUmat) || !allowedRoles.has(peran)) {
      return json(res, 400, { error: 'Dokumen, Umat, atau peran pengaitan tidak valid.' });
    }
    try {
      const [doc] = await sql`SELECT d.id,
        EXISTS(SELECT 1 FROM storage_objects so WHERE so.owner_type='dokumen_sumber'
          AND so.owner_id=d.id AND so.sync_status='VERIFIED') AS storage_verified
        FROM dokumen_sumber d WHERE d.id=${dokumenId}`;
      if (!doc) return json(res, 404, { error: 'Dokumen sumber tidak ditemukan.' });
      if (!doc.storage_verified) return json(res, 409, { error: 'Scan asli belum terverifikasi di penyimpanan private.' });
      const [person] = await sql`SELECT id FROM umat WHERE id=${idUmat}`;
      if (!person) return json(res, 404, { error: 'Umat canonical tidak ditemukan.' });
      const rows = await sql`WITH linked AS (
        INSERT INTO dokumen_umat_match
          (id,dokumen_id,id_umat,peran,dasar_pencocokan,status_review,catatan,created_at,reviewed_by,reviewed_at)
        VALUES (${randomUUID()},${dokumenId},${idUmat},${peran},'MANUAL_DOCUMENT_CENTER','APPROVED',
          'Diverifikasi dan ditautkan langsung oleh petugas berwenang',now(),${actor.username},now())
        ON CONFLICT (dokumen_id,id_umat,peran) DO UPDATE SET
          status_review='APPROVED',reviewed_by=${actor.username},reviewed_at=now(),
          catatan='Diverifikasi dan ditautkan langsung oleh petugas berwenang'
        WHERE dokumen_umat_match.status_review NOT IN ('APPROVED','REJECTED')
        RETURNING id,dokumen_id,id_umat,peran,status_review,reviewed_by,reviewed_at
      ), current_link AS (
        SELECT * FROM linked
        UNION ALL
        SELECT m.id,m.dokumen_id,m.id_umat,m.peran,m.status_review,m.reviewed_by,m.reviewed_at
        FROM dokumen_umat_match m
        WHERE m.dokumen_id=${dokumenId} AND m.id_umat=${idUmat} AND m.peran=${peran}
          AND m.status_review='APPROVED' AND NOT EXISTS(SELECT 1 FROM linked)
      ), document_before AS (
        SELECT id,review_status FROM dokumen_sumber WHERE id=${dokumenId} FOR UPDATE
      ), document_updated AS (
        UPDATE dokumen_sumber d SET review_status='APPROVED',updated_at=now()
        FROM current_link c WHERE d.id=${dokumenId}
        RETURNING d.id,d.review_status
      ), match_audit AS (
        INSERT INTO dokumen_review_audit
          (dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
        SELECT ${dokumenId},'MATCH',l.id,'LINK',${actor.username},NULL,to_jsonb(l),
          'Relasi Umat diverifikasi dan disimpan langsung oleh petugas berwenang',${randomUUID()}
        FROM linked l RETURNING id
      ), document_audit AS (
        INSERT INTO dokumen_review_audit
          (dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
        SELECT ${dokumenId},'DOCUMENT',d.id,'APPROVE',${actor.username},to_jsonb(b),to_jsonb(d),
          'Dokumen diverifikasi saat petugas berwenang menautkan Umat',${randomUUID()}
        FROM document_updated d JOIN document_before b ON b.id=d.id
        WHERE b.review_status IS DISTINCT FROM 'APPROVED' RETURNING id
      )
      SELECT * FROM current_link`;
      if (!rows.length) return json(res, 409, { error: 'Relasi ini sebelumnya ditolak. Periksa riwayat dokumen sebelum membuat perubahan baru.' });
      res.setHeader('Cache-Control', 'private, no-store');
      return json(res, 200, { item: rows[0], created: true, approved: true, documentApproved: true });

    } catch {
      return json(res, 500, { error: 'Gagal membuat usulan pengaitan dokumen.' });
    }
  }

  if (req.method === 'GET' && req.query?.action === 'workspace') {
    const dokumenId = req.query?.fileId;
    if (!validId(dokumenId)) return json(res, 400, { error: 'ID dokumen tidak valid.' });
    try {
      const [document] = await sql`SELECT d.id AS dokumen_id,d.source_path,d.mime_type,d.file_size_bytes,d.kub,
        d.kategori_folder,d.kategori_terbaca,d.status_pipeline,d.review_status AS document_status,d.notes,
        EXISTS(SELECT 1 FROM storage_objects so WHERE so.owner_type='dokumen_sumber' AND so.owner_id=d.id AND so.sync_status='VERIFIED') AS storage_verified
        FROM dokumen_sumber d WHERE d.id=${dokumenId}`;
      if (!document) return json(res, 404, { error: 'Dokumen sumber tidak ditemukan.' });
      const matches = await sql`SELECT m.id AS match_id,m.id_umat,m.peran,m.dasar_pencocokan,m.status_review,m.catatan,m.reviewed_by,m.reviewed_at,
        u.nama,u.jenis_kelamin,u.tanggal_lahir,u.kub AS umat_kub,u.id_kk,
        k.nomor_kk,k.nama_kepala_keluarga,k.alamat AS alamat_keluarga,k.kub AS keluarga_kub
        FROM dokumen_umat_match m JOIN umat u ON u.id=m.id_umat
        LEFT JOIN kk k ON k.id=u.id_kk
        WHERE m.dokumen_id=${dokumenId}
        ORDER BY CASE m.status_review WHEN 'APPROVED' THEN 0 WHEN 'PENDING' THEN 1 ELSE 2 END,u.nama,m.id`;
      res.setHeader('Cache-Control', 'private, no-store');
      return json(res, 200, { document, matches, previewUrl: document.storage_verified ? `/api/source-documents?fileId=${encodeURIComponent(dokumenId)}` : null });
    } catch {
      return json(res, 500, { error: 'Gagal memuat ruang kerja dokumen.' });
    }
  }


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
      const [summary] = await sql`SELECT count(*)::int AS total,count(*) FILTER(WHERE review_status IN ('PENDING','NEEDS_CONFIRMATION'))::int AS open,count(*) FILTER(WHERE review_status='APPROVED')::int AS approved,count(*) FILTER(WHERE review_status='REJECTED')::int AS rejected,count(*) FILTER(WHERE NOT EXISTS(SELECT 1 FROM dokumen_umat_match m WHERE m.dokumen_id=dokumen_sumber.id))::int AS unlinked,count(*) FILTER(WHERE EXISTS(SELECT 1 FROM dokumen_umat_match m WHERE m.dokumen_id=dokumen_sumber.id) AND NOT EXISTS(SELECT 1 FROM dokumen_umat_match m WHERE m.dokumen_id=dokumen_sumber.id AND m.status_review='APPROVED'))::int AS link_pending,count(*) FILTER(WHERE NOT EXISTS(SELECT 1 FROM storage_objects so WHERE so.owner_type='dokumen_sumber' AND so.owner_id=dokumen_sumber.id AND so.sync_status='VERIFIED'))::int AS storage_unverified FROM dokumen_sumber`;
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
        SELECT * FROM (
          SELECT DISTINCT ON (d.id) d.id AS dokumen_id, d.source_path, d.kub,
            d.kategori_folder, d.kategori_terbaca, d.mime_type,
            d.file_size_bytes, m.status_review AS link_status, m.peran,
            m.dasar_pencocokan, m.reviewed_by, m.reviewed_at
          FROM dokumen_sumber d
          JOIN storage_objects so
            ON so.owner_type='dokumen_sumber' AND so.owner_id=d.id AND so.sync_status='VERIFIED'
          JOIN dokumen_umat_match m
            ON m.dokumen_id=d.id AND m.id_umat=${idUmat}
          ORDER BY d.id, CASE m.status_review WHEN 'APPROVED' THEN 0 WHEN 'PENDING' THEN 1 ELSE 2 END,
            m.reviewed_at DESC NULLS LAST, m.id
        ) linked
        ORDER BY linked.source_path
      `;
      const items = rows.map(row => ({
        dokumenId: row.dokumen_id,
        namaFile: path.basename(row.source_path),
        kub: row.kub,
        kategori: row.kategori_terbaca || row.kategori_folder,
        mimeType: row.mime_type,
        ukuran: Number(row.file_size_bytes) || null,
        statusReview: row.link_status,
        peran: row.peran,
        dasarPencocokan: row.dasar_pencocokan,
        reviewedBy: row.reviewed_by,
        reviewedAt: row.reviewed_at,
        url: row.link_status === 'APPROVED'
          ? `/api/source-documents?umatId=${encodeURIComponent(idUmat)}&fileId=${encodeURIComponent(row.dokumen_id)}`
          : null,
        workspaceUrl: `#/document-center/${encodeURIComponent(row.dokumen_id)}`,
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
