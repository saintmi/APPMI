import 'dotenv/config';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { resolve, basename, sep, extname, join } from 'node:path';
import { S3Client, PutObjectCommand, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { neon } from '@neondatabase/serverless';
import sharp from 'sharp';

const expectedBranch = 'br-quiet-tooth-a1qh85gb';
if (process.env.RUN_SOURCE_STORAGE_SYNC !== 'true') {
  process.stdout.write('SOURCE_STORAGE_SYNC_SKIPPED|RUN_SOURCE_STORAGE_SYNC is not true\\n');
  process.exit(0);
}
const required = ['DATABASE_URL', 'AWS_BUCKET', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'EXPECTED_NEON_BRANCH_ID'];
for (const key of required) if (!process.env[key]) throw new Error(`Variabel ${key} wajib diisi.`);
if (process.env.MIGRATION_TARGET !== 'production' || process.env.EXPECTED_NEON_BRANCH_ID !== expectedBranch) {
  throw new Error('Sinkronisasi hanya diizinkan untuk Neon Production main APPMI.');
}
if (process.env.VERCEL && process.env.VERCEL_GIT_COMMIT_REF !== 'main') {
  throw new Error('Sinkronisasi Production hanya boleh berjalan dari branch Git main.');
}
const dryRun = process.argv.includes('--dry-run');
const root = resolve('docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB');
const prefix = 'docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB/';
const bucket = process.env.AWS_BUCKET;
const targetBytes = 225 * 1024 * 1024;
const compressionProfile = 'balanced-2400-q74';
const expectedEndpoint = 'https://br-quiet-tooth-a1qh85gb.storage.c-1.ap-southeast-1.aws.neon.tech';
if (bucket !== 'appmi-source-documents' || process.env.AWS_ENDPOINT_URL_S3 !== expectedEndpoint) {
  throw new Error('Sinkronisasi hanya boleh menggunakan bucket private appmi-source-documents pada endpoint Neon Production main yang terverifikasi.');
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
if (docs.length !== 784) throw new Error(`Inventaris registry tidak cocok: diharapkan 784 sumber, ditemukan ${docs.length}. Tidak ada unggahan dilakukan.`);

const report = {
  compression_profile: compressionProfile,
  target_bytes: targetBytes,
  target_mib: 225,
  source_count: docs.length,
  eligible_count: 0,
  original_bytes: 0,
  compressed_bytes: 0,
  reduction_percent: null,
  verified_count: 0,
  missing_count: 0,
  source_mismatch_count: 0,
  failed_count: 0,
  dry_run: dryRun,
  source_files_modified: false,
  upload_performed: false,
  within_budget: false,
  status: 'PREFLIGHT',
};
const tempRoot = await mkdtemp(join(tmpdir(), 'appmi-source-sync-'));
const prepared = [];
const missingDocs = [];
const mismatchedDocs = [];
const failedDocs = [];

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
async function sha256Readable(body) {
  const hash = createHash('sha256');
  let bytes = 0;
  for await (const chunk of body) {
    hash.update(chunk);
    bytes += chunk.length;
  }
  return { checksum: hash.digest('hex'), bytes };
}
function safeSourcePath(sourcePath) {
  if (typeof sourcePath !== 'string' || !sourcePath.startsWith(prefix) ||
      sourcePath.split('/').some(part => !part || part === '.' || part === '..') || sourcePath.includes('\\')) {
    throw new Error('source_path tidak aman');
  }
  const filePath = resolve(sourcePath);
  if (!filePath.startsWith(root + sep)) throw new Error('source_path keluar dari root');
  return filePath;
}
async function compressSource(filePath, outputPath) {
  const extension = extname(filePath).toLowerCase();
  const pipeline = sharp(filePath, { failOn: 'error', limitInputPixels: 300000000, sequentialRead: true })
    .rotate()
    .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true });
  if (extension === '.png') {
    await pipeline.png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }).toFile(outputPath);
  } else if (['.jpg', '.jpeg'].includes(extension)) {
    await pipeline.jpeg({ quality: 74, mozjpeg: true, progressive: true, chromaSubsampling: '4:2:0' }).toFile(outputPath);
  } else {
    throw new Error(`Format tidak didukung untuk profil kompresi terverifikasi: ${extension}`);
  }
  const metadata = await sharp(outputPath, { failOn: 'error' }).metadata();
  if (!metadata.width || !metadata.height || metadata.width > 2400 || metadata.height > 2400) {
    throw new Error('Dimensi hasil kompresi tidak valid.');
  }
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
async function markMissing(doc) {
  await sql`UPDATE storage_objects SET sync_status='MISSING', verified_at=NULL
    WHERE owner_type='dokumen_sumber' AND owner_id=${doc.id} AND sync_status <> 'MISMATCH'`;
}
async function preflightWorker(queue) {
  while (queue.length) {
    const doc = queue.shift();
    if (!doc) return;
    try {
      const filePath = safeSourcePath(doc.source_path);
      if (!existsSync(filePath)) {
        missingDocs.push(doc);
        process.stdout.write(`MISSING|${doc.id}\n`);
        continue;
      }
      const originalSize = statSync(filePath).size;
      const gitSha = await gitBlobSha1(filePath, originalSize);
      if (originalSize !== Number(doc.file_size_bytes) || gitSha !== String(doc.source_file_sha || '').toLowerCase()) {
        mismatchedDocs.push(doc);
        process.stdout.write(`SOURCE_MISMATCH|${doc.id}|source_size_or_git_sha_mismatch\n`);
        continue;
      }
      const extension = extname(filePath).toLowerCase();
      const outputPath = join(tempRoot, `${doc.id.replace(/[^A-Za-z0-9_-]/g, '_')}${extension}`);
      await compressSource(filePath, outputPath);
      const compressedSize = statSync(outputPath).size;
      const checksum = await sha256File(outputPath);
      prepared.push({
        doc, filePath, outputPath, originalSize, gitSha, compressedSize, checksum,
        contentType: doc.mime_type || (extension === '.png' ? 'image/png' : 'image/jpeg'),
      });
      process.stdout.write(`PREFLIGHT_OK|${doc.id}|${originalSize}|${compressedSize}\n`);
    } catch (error) {
      failedDocs.push({ doc, error: error instanceof Error ? error.message : String(error) });
      process.stdout.write(`PREFLIGHT_ERROR|${doc.id}|${error instanceof Error ? error.message : String(error)}\n`);
    }
  }
}
async function uploadWorker(queue) {
  while (queue.length) {
    const item = queue.shift();
    if (!item) return;
    const { doc, outputPath, compressedSize, checksum, gitSha, originalSize, contentType } = item;
    const key = `source-documents/${doc.id}`;
    try {
      await s3.send(new PutObjectCommand({
        Bucket: bucket, Key: key, Body: createReadStream(outputPath), ContentLength: compressedSize,
        ContentType: contentType, CacheControl: 'private, no-store',
        Metadata: {
          'source-document-id': doc.id,
          sha256: checksum,
          'source-git-blob-sha': gitSha,
          'source-original-size': String(originalSize),
          'compression-profile': compressionProfile,
        },
      }));
      const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      if (Number(head.ContentLength) !== compressedSize || head.Metadata?.sha256 !== checksum ||
          head.Metadata?.['source-git-blob-sha'] !== gitSha ||
          head.Metadata?.['source-original-size'] !== String(originalSize) ||
          head.Metadata?.['compression-profile'] !== compressionProfile) {
        throw new Error('HEAD verification mismatch: size or metadata differs.');
      }
      const remote = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!remote.Body) throw new Error('GET read-back returned an empty body.');
      const readback = await sha256Readable(remote.Body);
      if (readback.bytes !== compressedSize || readback.checksum !== checksum) {
        throw new Error('GET read-back SHA-256 or size mismatch.');
      }
      await sql`INSERT INTO storage_objects
        (id, owner_type, owner_id, bucket, object_key, file_name, content_type, size, checksum_sha256, verified_at, sync_status)
        VALUES (${'src-' + doc.id}, 'dokumen_sumber', ${doc.id}, ${bucket}, ${key},
          ${basename(doc.source_path)}, ${contentType}, ${compressedSize}, ${checksum}, now(), 'VERIFIED')
        ON CONFLICT (object_key) DO UPDATE SET
          bucket=EXCLUDED.bucket, owner_type=EXCLUDED.owner_type, owner_id=EXCLUDED.owner_id,
          file_name=EXCLUDED.file_name, content_type=EXCLUDED.content_type, size=EXCLUDED.size,
          checksum_sha256=EXCLUDED.checksum_sha256, verified_at=now(), sync_status='VERIFIED'`;
      report.verified_count++;
      report.upload_performed = true;
      process.stdout.write(`VERIFIED|${doc.id}|${compressedSize}|${checksum}\n`);
    } catch (error) {
      report.failed_count++;
      try {
        await sql`UPDATE storage_objects SET sync_status='FAILED', verified_at=NULL
          WHERE owner_type='dokumen_sumber' AND owner_id=${doc.id} AND sync_status <> 'MISMATCH'`;
      } catch { /* keep original upload error */ }
      process.stdout.write(`UPLOAD_ERROR|${doc.id}|${error instanceof Error ? error.message : String(error)}\n`);
    }
  }
}

try {
  const originalBytes = docs.reduce((sum, doc) => sum + (Number(doc.file_size_bytes) || 0), 0);
  report.original_bytes = originalBytes;
  const preflightQueue = [...docs];
  await Promise.all(Array.from({ length: 3 }, () => preflightWorker(preflightQueue)));
  report.eligible_count = prepared.length;
  report.missing_count = missingDocs.length;
  report.source_mismatch_count = mismatchedDocs.length;
  report.failed_count = failedDocs.length;
  report.compressed_bytes = prepared.reduce((sum, item) => sum + item.compressedSize, 0);
  report.reduction_percent = originalBytes ? Number(((1 - report.compressed_bytes / originalBytes) * 100).toFixed(2)) : null;
  report.within_budget = report.compressed_bytes <= targetBytes && failedDocs.length === 0;
  process.stdout.write(`COMPRESSION_PREFLIGHT|sources=${docs.length}|eligible=${prepared.length}|original_bytes=${originalBytes}|compressed_bytes=${report.compressed_bytes}|reduction_pct=${report.reduction_percent}|within_225_mib=${report.within_budget}\n`);

  if (failedDocs.length || !report.within_budget) {
    report.status = 'BLOCKED_PREFLIGHT';
  } else {
    if (!dryRun) {
      for (const doc of mismatchedDocs) await recordStorageMismatch(doc);
      for (const doc of missingDocs) await markMissing(doc);
      const uploadQueue = [...prepared];
      await Promise.all(Array.from({ length: 3 }, () => uploadWorker(uploadQueue)));
    }
    report.status = dryRun ? 'DRY_RUN_READY' : (report.verified_count === prepared.length ? 'VERIFIED' : 'PARTIAL');
  }
} catch (error) {
  report.status = 'FAILED';
  report.error = error instanceof Error ? error.message : String(error);
  report.failed_count++;
  process.stdout.write(`SYNC_FATAL|${report.error}\n`);
} finally {
  await writeFile(resolve('source-storage-sync-report.json'), JSON.stringify(report, null, 2) + '\n');
  await rm(tempRoot, { recursive: true, force: true });
  process.stdout.write(`SUMMARY|${JSON.stringify(report)}\n`);
}
if (report.failed_count || report.missing_count || report.source_mismatch_count || !report.within_budget ||
    (!dryRun && report.verified_count !== report.eligible_count)) process.exitCode = 1;
