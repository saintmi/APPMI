import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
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
function validId(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 160;
}

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;
  if (!['GET', 'POST'].includes(req.method)) return json(res, 405, { error: 'Method not allowed' });

  const token = getBearerToken(req);
  if (!token) return json(res, 401, { error: 'Belum login.' });
  let actor;
  try { actor = await verifyToken(token); } catch { return json(res, 401, { error: 'Token tidak valid.' }); }
  if (actor.role !== 'admin') return json(res, 403, { error: 'Akses bukti dokumen memerlukan peran admin.' });

  try { await assertSchemaReady(); } catch {
    return json(res, 503, { error: 'Skema inti belum siap.' });
  }

  try {
    if (req.method === 'POST') {
      const { dokumenId, idUmat, idPeristiwa, storageObjectId } = req.body || {};
      if (![dokumenId, idUmat, idPeristiwa, storageObjectId].every(validId)) {
        return json(res, 400, { error: 'ID dokumen, Umat, peristiwa, dan objek penyimpanan wajib valid.' });
      }
      const rows = await sql`
        INSERT INTO dokumen_bukti_link
          (id, dokumen_id, id_umat, id_peristiwa, storage_object_id, linked_by)
        SELECT
          'DBL-' || md5(${dokumenId} || ':' || ${idUmat} || ':' || ${idPeristiwa} || ':' || ${storageObjectId}),
          d.id, u.id, p.id, so.id, ${actor.username}
        FROM dokumen_sumber d
        JOIN umat u ON u.id = ${idUmat}
        JOIN peristiwa p ON p.id = ${idPeristiwa} AND p.id_umat = u.id
        JOIN storage_objects so ON so.id = ${storageObjectId}
        WHERE d.id = ${dokumenId}
          AND (
            EXISTS (SELECT 1 FROM dokumen_umat_match m
              WHERE m.dokumen_id=d.id AND m.id_umat=u.id AND m.status_review='APPROVED')
            OR EXISTS (SELECT 1 FROM dokumen_peristiwa_proposal ep
              WHERE ep.dokumen_id=d.id AND ep.id_umat=u.id AND ep.status_review='APPROVED')
          )
        ON CONFLICT (dokumen_id, id_umat, id_peristiwa, storage_object_id)
        DO UPDATE SET status='APPROVED', linked_by=EXCLUDED.linked_by,
          linked_at=now(), revoked_by=NULL, revoked_at=NULL
        RETURNING id, dokumen_id, id_umat, id_peristiwa, storage_object_id, linked_by, linked_at
      `;
      if (!rows.length) return json(res, 409, { error: 'Relasi tidak valid. Pastikan dokumen memiliki pencocokan Umat yang disetujui dan peristiwa benar-benar milik Umat tersebut.' });
      return json(res, 200, { item: rows[0] });
    }

    const idUmat = req.query?.umatId;
    const idPeristiwa = req.query?.eventId;
    if (!validId(idUmat) || !validId(idPeristiwa)) {
      return json(res, 400, { error: 'umatId dan eventId wajib diisi.' });
    }
    const rows = await sql`
      SELECT l.id AS link_id, d.id AS dokumen_id, d.source_path, d.kub,
        d.kategori_folder, d.kategori_terbaca, d.mime_type, d.file_size_bytes,
        so.bucket, so.object_key, so.file_name, so.content_type
      FROM dokumen_bukti_link l
      JOIN dokumen_sumber d ON d.id=l.dokumen_id
      JOIN storage_objects so ON so.id=l.storage_object_id
      JOIN peristiwa p ON p.id=l.id_peristiwa AND p.id_umat=l.id_umat
      WHERE l.id_umat=${idUmat} AND l.id_peristiwa=${idPeristiwa}
        AND l.status='APPROVED'
      ORDER BY l.linked_at DESC
    `;
    const bucketFallback = process.env.AWS_BUCKET;
    const items = await Promise.all(rows.map(async (row) => {
      const bucket = row.bucket || bucketFallback;
      if (!bucket || !row.object_key) return { ...row, previewUrl: null };
      const previewUrl = await getSignedUrl(s3,
        new GetObjectCommand({ Bucket: bucket, Key: row.object_key }), { expiresIn: 120 });
      return { ...row, previewUrl };
    }));
    return json(res, 200, { items });
  } catch {
    return json(res, 500, { error: 'Gagal memuat atau mengaitkan bukti dokumen.' });
  }
}
