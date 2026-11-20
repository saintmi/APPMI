import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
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
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const bucket = process.env.AWS_BUCKET;
  if (!bucket) { res.status(503).json({ error: 'Penyimpanan objek belum dikonfigurasi.' }); return; }
  const { action, objectId, contentType } = req.body || {};
  if (action !== 'upload' && action !== 'download') {
    res.status(400).json({ error: 'action harus upload/download.' });
    return;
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
      const cmd = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
        CacheControl: 'private, no-store',
      });
      const url = await getSignedUrl(s3, cmd, { expiresIn: 300 });
      res.status(200).json({ url, key, expiresIn: 300 });
      return;
    }
    const cmd = new GetObjectCommand({ Bucket: bucket, Key: key });
    const url = await getSignedUrl(s3, cmd, { expiresIn: 300 });
    res.status(200).json({ url, key, expiresIn: 300 });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
}
