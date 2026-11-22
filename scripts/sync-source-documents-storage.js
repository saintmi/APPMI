import 'dotenv/config';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, basename, sep } from 'node:path';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { neon } from '@neondatabase/serverless';

const expectedBranch = 'br-billowing-cherry-a11u5dsk';
const required = ['DATABASE_URL', 'AWS_BUCKET', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'EXPECTED_NEON_BRANCH_ID'];
for (const key of required) if (!process.env[key]) throw new Error(`Variabel ${key} wajib diisi.`);
if (process.env.MIGRATION_TARGET !== 'development' || process.env.EXPECTED_NEON_BRANCH_ID !== expectedBranch) {
  throw new Error('Sinkronisasi hanya diizinkan untuk Neon Development APPMI.');
}
if (process.env.VERCEL) throw new Error('Sinkronisasi arsip tidak boleh berjalan saat deployment.');
const dryRun = process.argv.includes('--dry-run');
const root = resolve('docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB');
const prefix = 'docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB/';
const bucket = process.env.AWS_BUCKET;
const expectedEndpoint = 'https://br-billowing-cherry-a11u5dsk.storage.c-1.ap-southeast-1.aws.neon.tech';
if (bucket !== 'appmi-source-documents' || process.env.AWS_ENDPOINT_URL_S3 !== expectedEndpoint) {
  throw new Error('Sinkronisasi hanya boleh menggunakan bucket private appmi-source-documents pada endpoint Neon Development yang terverifikasi.');
}
const sql = neon(process.env.DATABASE_URL);
const [databaseIdentity] = await sql`SELECT current_setting('neon.branch_id', true) AS branch_id, current_database() AS database_name`;
if (databaseIdentity?.branch_id !== expectedBranch || databaseIdentity.database_name !== 'neondb') {
  throw new Error(`Target database mismatch: expected ${expectedBranch}/neondb, received ${databaseIdentity?.branch_id || 'unknown'}/${databaseIdentity?.database_name || 'unknown'}.`);
}
const s3 = new S3Client({
  region: process.env.AWS_REGION || 'ap-southeast-1',
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  forcePathStyle: true,
  credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY },
});
const docs = await sql`SELECT id, source_path, source_file_sha, mime_type, file_size_bytes
  FROM dokumen_sumber WHERE source_path LIKE ${prefix + '%'} ORDER BY id`;
let done = 0, missing = 0, failed = 0, mismatched = 0;
async function gitBlobSha1(filePath, size) {
  const hash = createHash('sha1');
  hash.update(Buffer.from('blob ' + size + '\0'));
  await new Promise((resolveHash, rejectHash) => {
    const stream = createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', rejectHash);
    stream.on('end', resolveHash);
  });
  return hash.digest('hex');
}
async function sha256File(filePath) {
  const hash = createHash('sha256');
  await new Promise((resolveHash, rejectHash) => {
    const stream = createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', rejectHash);
    stream.on('end', resolveHash);
  });
  return hash.digest('hex');
}
async function recordStorageMismatch(doc) {
  const key = `source-documents/${doc.id}`;
  await sql`INSERT INTO storage_objects
      (id, owner_type, owner_id, bucket, object_key, file_name, content_type, size, checksum_sha256, verified_at, sync_status)
    VALUES (${'src-' + doc.id}, 'dokumen_sumber', ${doc.id}, ${bucket}, ${key},
      ${basename(doc.source_path)}, ${doc.mime_type || 'application/octet-stream'}, ${Number(doc.file_size_bytes) || null},
      NULL, NULL, 'MISMATCH')
    ON CONFLICT (object_key) DO UPDATE SET
      bucket=EXCLUDED.bucket, owner_type=EXCLUDED.owner_type, owner_id=EXCLUDED.owner_id,
      file_name=EXCLUDED.file_name, content_type=EXCLUDED.content_type, size=EXCLUDED.size,
      checksum_sha256=NULL, verified_at=NULL, sync_status='MISMATCH'`;
}
const queue = [...docs];
async function worker() {
  while (queue.length) {
    const doc = queue.shift();
    if (!doc) return;
    try {
      if (typeof doc.source_path !== 'string' || !doc.source_path.startsWith(prefix) ||
          doc.source_path.split('/').some(part => !part || part === '.' || part === '..') || doc.source_path.includes('\\')) {
        throw new Error('source_path tidak aman');
      }
      const filePath = resolve(doc.source_path);
      if (!filePath.startsWith(root + sep) || !existsSync(filePath)) {
        missing++;
        if (!dryRun) await sql`UPDATE storage_objects SET sync_status='MISSING', verified_at=NULL WHERE owner_type='dokumen_sumber' AND owner_id=${doc.id} AND sync_status <> 'MISMATCH'`;
        process.stdout.write(`MISSING|${doc.id}\\n`);
        continue;
      }
      const size = statSync(filePath).size;
      const gitSha = await gitBlobSha1(filePath, size);
      if (size !== Number(doc.file_size_bytes) || gitSha !== String(doc.source_file_sha || '').toLowerCase()) {
        mismatched++;
        if (!dryRun) await recordStorageMismatch(doc);
        process.stdout.write(`MISMATCH|${doc.id}|source_size_or_git_sha_mismatch\\n`);
        continue;
      }
      const checksum = await sha256File(filePath);
      const key = `source-documents/${doc.id}`;
      if (!dryRun) {
        await s3.send(new PutObjectCommand({
          Bucket: bucket, Key: key, Body: createReadStream(filePath), ContentLength: size,
          ContentType: doc.mime_type || 'application/octet-stream',
          CacheControl: 'private, no-store',
          Metadata: { 'source-document-id': doc.id, sha256: checksum },
        }));
        const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        const remoteChecksum = head.Metadata?.sha256;
        if (Number(head.ContentLength) !== size || remoteChecksum !== checksum) {
          mismatched++;
          await recordStorageMismatch(doc);
          throw new Error('Verifikasi objek gagal: ukuran atau SHA-256 tidak cocok');
        }
        await sql`INSERT INTO storage_objects
          (id, owner_type, owner_id, bucket, object_key, file_name, content_type, size, checksum_sha256, verified_at, sync_status)
          VALUES (${'src-' + doc.id}, 'dokumen_sumber', ${doc.id}, ${bucket}, ${key},
            ${basename(filePath)}, ${doc.mime_type || 'application/octet-stream'}, ${size}, ${checksum}, now(), 'VERIFIED')
          ON CONFLICT (object_key) DO UPDATE SET
            bucket=EXCLUDED.bucket, owner_type=EXCLUDED.owner_type, owner_id=EXCLUDED.owner_id,
            file_name=EXCLUDED.file_name, content_type=EXCLUDED.content_type, size=EXCLUDED.size,
            checksum_sha256=EXCLUDED.checksum_sha256, verified_at=now(), sync_status='VERIFIED'`;
      }
      done++;
      process.stdout.write(`OK|${doc.id}|${size}\n`);
    } catch (error) {
      failed++;
      if (!dryRun) {
        try {
          await sql`UPDATE storage_objects SET sync_status='FAILED', verified_at=NULL WHERE owner_type='dokumen_sumber' AND owner_id=${doc.id} AND sync_status <> 'MISMATCH'`;
        } catch (statusError) {
          process.stdout.write(`STATUS_UPDATE_ERROR|${doc.id}|${statusError instanceof Error ? statusError.message : String(statusError)}\\n`);
        }
      }
      process.stdout.write(`ERROR|${doc.id}|${error instanceof Error ? error.message : String(error)}\\n`);
    }
  }
}
await Promise.all(Array.from({ length: 3 }, worker));
process.stdout.write(`SUMMARY|total=${docs.length}|synced_or_validated=${done}|missing=${missing}|mismatched=${mismatched}|failed=${failed}|dry_run=${dryRun}\n`);
if (missing || mismatched || failed) process.exitCode = 1;
