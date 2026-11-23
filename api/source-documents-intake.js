import { createHash, randomUUID } from 'node:crypto';
import { S3Client, PutObjectCommand, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { sql } from './_lib/db.js';
import { verifyToken, getBearerToken } from './_lib/auth.js';
import { setCors, handleOptions } from './_lib/cors.js';

const STORAGE_TARGETS = {
  'br-billowing-cherry-a11u5dsk': {
    bucket: 'appmi-source-documents',
    endpoint: 'https://br-billowing-cherry-a11u5dsk.storage.c-1.ap-southeast-1.aws.neon.tech',
  },
  'br-quiet-tooth-a1qh85gb': {
    bucket: 'appmi-source-documents',
    endpoint: 'https://br-quiet-tooth-a1qh85gb.storage.c-1.ap-southeast-1.aws.neon.tech',
  },
};
const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'ap-southeast-1',
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

function json(res, status, body) { return res.status(status).json(body); }
function validId(value) { return typeof value === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(value); }
function validSha(value) { return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value); }
function safeName(value) {
  if (typeof value !== 'string') return 'scan';
  const base = value.split(/[\\/]/).pop() || 'scan';
  return base.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120) || 'scan';
}
function validCategory(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 80;
}
function storageCredentialsReady() {
  return !!process.env.DATABASE_URL && !!process.env.AWS_BUCKET &&
    !!process.env.AWS_ENDPOINT_URL_S3 && !!process.env.AWS_ACCESS_KEY_ID &&
    !!process.env.AWS_SECRET_ACCESS_KEY;
}
async function assertAllowedDatabaseTarget() {
  const [identity] = await sql`SELECT current_setting('neon.branch_id', true) AS branch_id, current_database() AS database_name`;
  const target = STORAGE_TARGETS[identity?.branch_id];
  if (!target || identity.database_name !== 'neondb') {
    throw new Error('Target database mismatch: APPMI intake hanya mengizinkan Neon Development atau Production yang terdaftar.');
  }
  if (process.env.AWS_BUCKET !== target.bucket || process.env.AWS_ENDPOINT_URL_S3 !== target.endpoint) {
    throw new Error('Storage target mismatch: bucket/endpoint tidak cocok dengan branch database aktif.');
  }
  return target;
}
async function authenticatedActor(req) {
  const token = getBearerToken(req);
  if (!token) return null;
  try {
    const actor = await verifyToken(token);
    return actor?.role === 'admin' ? actor : null;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
  const actor = await authenticatedActor(req);
  if (!actor) return json(res, 403, { error: 'Hanya petugas admin yang dapat mendaftarkan scan dokumen umat.' });
  if (!storageCredentialsReady()) return json(res, 503, { error: 'Kredensial private object storage belum dikonfigurasi.' });

  try {
    const storageTarget = await assertAllowedDatabaseTarget();
    const body = req.body || {};
    const { action, umatId, docId, fileName, contentType, size, sha256, category } = body;
    if (!validId(umatId)) return json(res, 400, { error: 'ID Umat tidak valid.' });
    if (!ALLOWED_TYPES.has(contentType)) return json(res, 415, { error: 'Format scan harus JPEG, PNG, WebP, atau PDF.' });
    if (!Number.isInteger(size) || size < 1 || size > MAX_BYTES) {
      return json(res, 413, { error: 'Ukuran file setelah kompresi harus maksimal 2 MB.' });
    }
    if (!validSha(sha256)) return json(res, 400, { error: 'Checksum SHA-256 tidak valid.' });
    if (!validCategory(category)) return json(res, 400, { error: 'Kategori dokumen wajib diisi.' });

    const [umat] = await sql`SELECT id, kub FROM umat WHERE id = ${umatId} LIMIT 1`;
    if (!umat) return json(res, 404, { error: 'Umat tujuan tidak ditemukan.' });

    const bucket = storageTarget.bucket;
    if (action === 'prepare') {
      // A stable document ID makes prepare/PUT/complete safe to retry after
      // a network timeout. The same bytes for the same Umat resolve to the
      // same private object key; identical bytes linked to another Umat remain
      // a duplicate requiring staff review rather than a second stored copy.
      const digest = createHash('sha256').update(umatId + ':' + sha256.toLowerCase()).digest('hex');
      const uuidBytes = Buffer.from(digest.slice(0, 32), 'hex');
      uuidBytes[6] = (uuidBytes[6] & 0x0f) | 0x50;
      uuidBytes[8] = (uuidBytes[8] & 0x3f) | 0x80;
      const uuid = uuidBytes.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
      const id = 'doc_' + uuid;
      const duplicate = await sql`SELECT owner_id FROM storage_objects
        WHERE checksum_sha256 = ${sha256.toLowerCase()} AND sync_status = 'VERIFIED' LIMIT 1`;
      if (duplicate.length) {
        if (duplicate[0].owner_id === id) {
          return json(res, 200, { docId: id, alreadyCompleted: true, status: 'VERIFIED' });
        }
        return json(res, 409, { error: 'Scan dengan isi identik sudah terdaftar. Periksa antrean dokumen sebelum mengunggah ulang.', duplicateDocumentId: duplicate[0].owner_id });
      }
      const key = `source-documents/${id}`;
      const checksum = Buffer.from(sha256, 'hex').toString('base64');
      const metadata = {
        'source-document-id': id,
        'umat-id': umatId,
        sha256,
        size: String(size),
      };
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
        CacheControl: 'private, no-store',
        ChecksumSHA256: checksum,
        Metadata: metadata,
      });
      const url = await getSignedUrl(s3, command, { expiresIn: 300 });
      return json(res, 200, {
        docId: id,
        uploadUrl: url,
        headers: {
          'Content-Type': contentType,
          'x-amz-checksum-sha256': checksum,
          'x-amz-meta-source-document-id': id,
          'x-amz-meta-umat-id': umatId,
          'x-amz-meta-sha256': sha256,
          'x-amz-meta-size': String(size),
        },
        expiresIn: 300,
      });
    }

    if (action !== 'complete' || !/^doc_[a-f0-9-]{36}$/.test(String(docId || ''))) {
      return json(res, 400, { error: 'Aksi atau ID dokumen tidak valid.' });
    }
    const key = `source-documents/${docId}`;
    const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    if (Number(head.ContentLength) !== size || head.ContentType !== contentType ||
        head.Metadata?.['source-document-id'] !== docId ||
        head.Metadata?.['umat-id'] !== umatId ||
        head.Metadata?.sha256 !== sha256 ||
        head.Metadata?.size !== String(size)) {
      return json(res, 409, { error: 'Verifikasi metadata, ukuran, atau identitas objek gagal.' });
    }
    const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!object.Body?.transformToByteArray) return json(res, 502, { error: 'Objek tidak dapat dibaca ulang untuk verifikasi checksum.' });
    const bytes = Buffer.from(await object.Body.transformToByteArray());
    const actualSha256 = createHash('sha256').update(bytes).digest('hex');
    if (bytes.length !== size || actualSha256 !== sha256) {
      return json(res, 409, { error: 'Checksum SHA-256 objek tidak cocok dengan file yang dikirim.' });
    }
    const gitBlobSha = createHash('sha1')
      .update(Buffer.from('blob ' + bytes.length + '\0'))
      .update(bytes)
      .digest('hex');
    const duplicate = await sql`SELECT owner_id FROM storage_objects
      WHERE checksum_sha256 = ${actualSha256} AND sync_status = 'VERIFIED' LIMIT 1`;
    if (duplicate.length && duplicate[0].owner_id !== docId) {
      return json(res, 409, { error: 'Scan identik sudah terdaftar pada dokumen lain; tidak dibuatkan salinan kedua.', duplicateDocumentId: duplicate[0].owner_id });
    }

    const ocrInput = body.ocr && typeof body.ocr === 'object' ? body.ocr : null;
    let ocrRunId = null;
    let ocrStatus = null;
    let ocrText = null;
    let ocrTextSha = null;
    let ocrConfidence = null;
    let ocrCharCount = 0;
    let pipelineStatus = null;
    const ocrEngine = 'Tesseract.js 7.0.0';
    const ocrLanguage = 'ind';
    const ocrPsm = '6';
    if (ocrInput) {
      if (ocrInput.failed === true) {
        ocrStatus = 'OCR_FAILED';
        ocrConfidence = 0;
        pipelineStatus = 'FAILED';
      } else {
        if (typeof ocrInput.rawText !== 'string' || ocrInput.rawText.length > 250000 ||
            typeof ocrInput.confidence !== 'number' || !Number.isFinite(ocrInput.confidence) ||
            ocrInput.confidence < 0 || ocrInput.confidence > 100) {
          return json(res, 400, { error: 'Hasil OCR tidak valid atau melebihi batas ukuran.' });
        }
        ocrText = ocrInput.rawText;
        ocrCharCount = ocrText.length;
        ocrConfidence = ocrInput.confidence;
        ocrTextSha = ocrText.length ? createHash('sha256').update(ocrText, 'utf8').digest('hex') : null;
        ocrStatus = !ocrText.trim() || ocrConfidence < 60 ? 'LOW_QUALITY' : 'OCR_DONE';
        pipelineStatus = ocrStatus;
      }
      ocrRunId = 'ocr_' + createHash('sha256')
        .update([docId, actualSha256, ocrEngine, ocrLanguage, ocrPsm].join(':'))
        .digest('hex').slice(0, 24);
    }

    const name = safeName(fileName);
    const sourcePath = `uploads/umat/${umatId}/${docId}/${name}`;
    const note = `Unggahan scan umat oleh ${String(actor.username || 'petugas').slice(0, 80)}; menunggu OCR dan verifikasi petugas.`;
    const result = await sql`
      WITH doc AS (
        INSERT INTO dokumen_sumber
          (id, source_path, source_file_sha, kub, kategori_folder, status_pipeline, mime_type, file_size_bytes, notes)
        VALUES
          (${docId}, ${sourcePath}, ${gitBlobSha}, ${umat.kub || ''}, ${category.trim()}, 'READY_FOR_OCR', ${contentType}, ${size}, ${note})
        ON CONFLICT (id) DO UPDATE SET updated_at = now()
        RETURNING id
      ),
      stored AS (
        INSERT INTO storage_objects
          (id, owner_type, owner_id, bucket, object_key, file_name, content_type, size, checksum_sha256, verified_at, sync_status)
        SELECT ${'src-' + docId}, 'dokumen_sumber', doc.id, ${bucket}, ${key}, ${name}, ${contentType}, ${size}, ${actualSha256}, now(), 'VERIFIED'
        FROM doc
        ON CONFLICT (object_key) DO UPDATE SET
          checksum_sha256 = EXCLUDED.checksum_sha256,
          size = EXCLUDED.size,
          verified_at = now(),
          sync_status = 'VERIFIED'
        RETURNING owner_id
      ),
      linked AS (
        INSERT INTO dokumen_umat_match
          (id, dokumen_id, id_umat, peran, dasar_pencocokan, status_review, catatan)
        SELECT ${'match_' + randomUUID()}, doc.id, ${umatId}, 'SUBJEK', 'PETUGAS_UPLOAD_UMAT_BARU', 'PENDING',
          'Pengaitan awal dari unggahan scan; menunggu pemeriksaan petugas.'
        FROM doc
        ON CONFLICT (dokumen_id, id_umat, peran) DO NOTHING
        RETURNING id
      ),
      ocr_run AS (
        INSERT INTO dokumen_ocr_runs
          (id, dokumen_id, source_sha256, engine, language, page_segmentation, raw_text, text_sha256,
           char_count, mean_confidence, ocr_status, duplicate_of_dokumen_id, artifact_run_id)
        SELECT ${ocrRunId}, doc.id, ${actualSha256}, ${ocrEngine}, ${ocrLanguage}, ${ocrPsm},
          ${ocrText}, ${ocrTextSha}, ${ocrCharCount}, ${ocrConfidence}, ${ocrStatus}, NULL, 'NEW_UMAT_UPLOAD'
        FROM doc
        WHERE ${ocrRunId}::text IS NOT NULL
        ON CONFLICT (dokumen_id, source_sha256, engine, language, page_segmentation) DO NOTHING
        RETURNING id
      ),
      pipeline AS (
        UPDATE dokumen_sumber
        SET status_pipeline = ${pipelineStatus},
            ocr_method = ${ocrRunId ? ocrEngine + ' ' + ocrLanguage + ' PSM ' + ocrPsm : null},
            ocr_completed_at = CASE WHEN ${ocrRunId}::text IS NOT NULL THEN now() ELSE NULL END,
            updated_at = now()
        WHERE id = (SELECT id FROM doc) AND ${ocrRunId}::text IS NOT NULL
        RETURNING id
      )
      SELECT id FROM doc
    `;
    if (!result.length) return json(res, 500, { error: 'Registrasi dokumen gagal.' });
    res.setHeader('Cache-Control', 'no-store');
    return json(res, 201, {
      docId,
      sourcePath,
      status: 'READY_FOR_OCR',
      storageVerified: true,
      linkStatus: 'PENDING',
      ocrStatus,
      message: 'Scan tersimpan dan checksum terverifikasi. Hasil OCR tetap menunggu verifikasi petugas; data canonical belum diubah.',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('Target database mismatch') || message.includes('Storage target mismatch')) return json(res, 503, { error: message });
    return json(res, 500, { error: 'Gagal mendaftarkan scan umat ke penyimpanan private.' });
  }
}
