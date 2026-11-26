import { createHash } from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { verifyToken, getBearerToken } from '../_lib/auth.js';
import { setCors, handleOptions } from '../_lib/cors.js';

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'ap-southeast-1',
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
  forcePathStyle: true,
});

const ALLOWED_UPLOAD_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export function buildOwnedObjectKey(username, objectId) {
  if (typeof username !== 'string' || !username.trim()) {
    throw new Error('Identitas pemilik objek tidak valid.');
  }
  if (typeof objectId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(objectId)) {
    throw new Error('ID objek tidak valid.');
  }
  return `users/${encodeURIComponent(username)}/${objectId}`;
}

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;
  const token = getBearerToken(req);
  if (!token) { res.status(401).json({ error: 'Belum login.' }); return; }
  let payload;
  try { payload = await verifyToken(token); } catch { res.status(401).json({ error: 'Token tidak valid.' }); return; }
  if (payload?.role !== 'admin') { res.status(403).json({ error: 'Akses private storage tidak diizinkan.' }); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const bucket = process.env.AWS_BUCKET;
  if (!bucket) { res.status(503).json({ error: 'Penyimpanan objek belum dikonfigurasi.' }); return; }
  const { action, objectId, contentType, sha256, expectedSize } = req.body || {};
  if (!['upload','download','verify','delete'].includes(action)) {
    res.status(400).json({ error: 'action harus upload/download/verify/delete.' });
    return;
  }
  if (action === 'upload' || action === 'verify') {
    if (typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(sha256) || !Number.isSafeInteger(expectedSize) || expectedSize < 1 || expectedSize > 2 * 1024 * 1024) {
      res.status(400).json({ error: 'Checksum atau ukuran lampiran tidak valid.' });
      return;
    }
  }

  let key;
  try {
    key = buildOwnedObjectKey(payload?.username, objectId);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'ID objek tidak valid.' });
    return;
  }

  if (action === 'upload' && !ALLOWED_UPLOAD_TYPES.has(contentType)) {
    res.status(415).json({ error: 'Tipe file tidak diizinkan.' });
    return;
  }

  try {
    if (action === 'upload') {
      if (!ALLOWED_UPLOAD_TYPES.has(contentType)) {
        res.status(415).json({ error: 'Tipe file tidak diizinkan.' });
        return;
      }
      const cmd = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
        CacheControl: 'private, no-store',
        Metadata: { sha256: sha256.toLowerCase() },
      });
      const url = await getSignedUrl(s3, cmd, { expiresIn: 300 });
      res.status(200).json({ url, key, expiresIn: 300, requiredHeaders: { 'Content-Type': contentType, 'x-amz-meta-sha256': sha256.toLowerCase() } });
      return;
    }
    if (action === 'verify') {
      const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      const headVerified = Number(head.ContentLength) === expectedSize &&
        head.ContentType === contentType &&
        String(head.Metadata?.sha256 || '').toLowerCase() === sha256.toLowerCase();
      if (!headVerified) { res.status(409).json({ error: 'Verifikasi ukuran, MIME, atau metadata SHA-256 object storage tidak cocok.' }); return; }
      const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!object.Body?.transformToByteArray) {
        res.status(502).json({ error: 'Object storage tidak dapat dibaca ulang untuk verifikasi checksum.' });
        return;
      }
      const bytes = Buffer.from(await object.Body.transformToByteArray());
      const actualSha256 = createHash('sha256').update(bytes).digest('hex');
      if (bytes.length !== expectedSize || actualSha256 !== sha256.toLowerCase()) {
        res.status(409).json({ error: 'Checksum SHA-256 atau ukuran read-back object storage tidak cocok.' });
        return;
      }
      res.status(200).json({ verified: true, key, size: bytes.length, contentType: head.ContentType, sha256: actualSha256 });
      return;
    }
    if (action === 'delete') {
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      res.status(200).json({ deleted: true });
      return;
    }
    const cmd = new GetObjectCommand({ Bucket: bucket, Key: key });
    const url = await getSignedUrl(s3, cmd, { expiresIn: 300 });
    res.status(200).json({ url, key, expiresIn: 300 });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
}
