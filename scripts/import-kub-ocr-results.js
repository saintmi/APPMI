import 'dotenv/config';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { extname, resolve } from 'node:path';
import { neon } from '@neondatabase/serverless';
import {
  buildSourceDocumentId,
  classifyOcrQuality,
  parseOcrManifest,
  safeOcrOutputName,
} from './ocr-batch-utils.js';

const expectedBranch = 'br-billowing-cherry-a11u5dsk';
const required = ['DATABASE_URL', 'MIGRATION_TARGET', 'EXPECTED_NEON_BRANCH_ID'];
for (const key of required) if (!process.env[key]) throw new Error(\`Variabel \${key} wajib diisi.\`);
if (process.env.MIGRATION_TARGET !== 'development' || process.env.EXPECTED_NEON_BRANCH_ID !== expectedBranch) {
  throw new Error('Impor OCR hanya diizinkan ke Neon Development APPMI.');
}
if (process.env.VERCEL) throw new Error('Impor OCR staging tidak boleh berjalan saat deployment.');

const sql = neon(process.env.DATABASE_URL);
const [identity] = await sql\`SELECT current_setting('neon.branch_id', true) AS branch_id, current_database() AS database_name\`;
if (identity?.branch_id !== expectedBranch || identity.database_name !== 'neondb') {
  throw new Error(\`Target database mismatch: expected \${expectedBranch}/neondb, received \${identity?.branch_id || 'unknown'}/\${identity?.database_name || 'unknown'}.\`);
}

const root = 'docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB';
const prefix = \`\${root}/\`;
const manifest = parseOcrManifest(await readFile(resolve('ocr-output/manifest.tsv'), 'utf8'));
const failures = manifest.filter((row) => row.status === 'OCR_FAILED');
if (failures.length) throw new Error(\`Manifest berisi \${failures.length} OCR_FAILED; tidak ada hasil batch yang diimpor.\`);

async function sha256File(path) {
  const hash = createHash('sha256');
  await new Promise((resolveHash, rejectHash) => {
    const stream = createReadStream(path);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', rejectHash);
    stream.on('end', resolveHash);
  });
  return hash.digest('hex');
}

function gitBlobSha1(path) {
  return execFileSync('git', ['hash-object', '--', path], { encoding: 'utf8' }).trim();
}

function mimeType(path) {
  const ext = extname(path).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.tif' || ext === '.tiff') return 'image/tiff';
  if (ext === '.bmp') return 'image/bmp';
  if (ext === '.webp') return 'image/webp';
  return 'application/octet-stream';
}

function sourceLocation(row) {
  const kubNumber = row.kub.slice(3);
  const relative = row.sourceFile.replaceAll('\\', '/');
  if (!relative || relative.startsWith('/') || relative.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw new Error(\`Path sumber OCR tidak aman: \${row.kub}/\${row.sourceFile}\`);
  }
  const sourcePath = \`\${prefix}BERKAS UMAT KUB \${kubNumber}/\${relative}\`;
  const absolutePath = resolve(sourcePath);
  if (!absolutePath.startsWith(resolve(root) + '/') ) throw new Error(\`Path sumber keluar dari root: \${sourcePath}\`);
  return { sourcePath, absolutePath, kubLabel: \`KUB \${kubNumber}\`, category: relative.split('/')[0] || 'TIDAK_TERKLASIFIKASI' };
}

const files = [];
for (const row of manifest) {
  const location = sourceLocation(row);
  const fileStat = await stat(location.absolutePath);
  if (fileStat.size !== row.bytes) throw new Error(\`Ukuran sumber berubah sejak OCR: \${location.sourcePath}\`);
  const [actualSha256] = await Promise.all([sha256File(location.absolutePath)]);
  if (actualSha256 !== row.sha256) throw new Error(\`SHA-256 sumber berubah sejak OCR: \${location.sourcePath}\`);
  const blobSha = gitBlobSha1(location.absolutePath);
  files.push({ ...row, ...location, blobSha, size: fileStat.size });
}

const currentRows = await sql\`SELECT id, source_path, source_file_sha, file_size_bytes, status_pipeline
  FROM dokumen_sumber WHERE source_path LIKE \${prefix + '%'}\`;
const byPath = new Map(currentRows.map((row) => [row.source_path, row]));
const newDocuments = files.filter((file) => !byPath.has(file.sourcePath)).map((file) => ({
  id: buildSourceDocumentId(file.kub, file.sourcePath),
  source_path: file.sourcePath,
  source_file_sha: file.blobSha,
  kub: file.kubLabel,
  kategori_folder: file.category,
  status_pipeline: 'DISCOVERED',
  mime_type: mimeType(file.sourcePath),
  file_size_bytes: file.size,
}));
if (newDocuments.length) {
  await sql\`INSERT INTO dokumen_sumber
    (id, source_path, source_file_sha, kub, kategori_folder, status_pipeline, mime_type, file_size_bytes)
    SELECT x.id, x.source_path, x.source_file_sha, x.kub, x.kategori_folder, x.status_pipeline, x.mime_type, x.file_size_bytes
    FROM jsonb_to_recordset(\${JSON.stringify(newDocuments)}::jsonb) AS x(
      id text, source_path text, source_file_sha text, kub text, kategori_folder text,
      status_pipeline text, mime_type text, file_size_bytes bigint
    )
    ON CONFLICT (source_path) DO NOTHING\`;
}

const registeredRows = await sql\`SELECT id, source_path, source_file_sha, file_size_bytes, status_pipeline
  FROM dokumen_sumber WHERE source_path LIKE \${prefix + '%'}\`;
const docsByPath = new Map(registeredRows.map((row) => [row.source_path, row]));
let integrityMismatch = 0;
const eligible = [];
const mismatchedDocuments = [];
for (const file of files) {
  const doc = docsByPath.get(file.sourcePath);
  if (!doc || doc.source_file_sha !== file.blobSha || Number(doc.file_size_bytes) !== file.size) {
    integrityMismatch++;
    if (doc) mismatchedDocuments.push(doc);
    process.stdout.write(`SOURCE_MISMATCH|${file.kub}|${file.sourceFile}\n`);
    continue;
  }
  eligible.push({ ...file, documentId: doc.id, existingPipelineStatus: doc.status_pipeline });
}
for (const doc of mismatchedDocuments) {
  await sql`UPDATE dokumen_sumber
    SET status_pipeline = CASE
      WHEN status_pipeline IN ('DISCOVERED','READY_FOR_OCR','OCR_DONE','LOW_QUALITY','DUPLICATE_SOURCE') THEN 'NEEDS_REVIEW'
      ELSE status_pipeline
    END,
    notes = concat_ws(' | ', NULLIF(notes,''), 'OCR batch skipped: source Git blob SHA/size differs from registry; manual source integrity review required'),
    updated_at = now()
    WHERE id = ${doc.id}`;
}
if (!eligible.length) throw new Error('Tidak ada sumber OCR dengan integritas registry yang dapat diproses.');

const primaryBySha = new Map();
for (const file of eligible) {
  if (file.status === 'OCR_OK' && !primaryBySha.has(file.sha256)) primaryBySha.set(file.sha256, file);
}
const textBySha = new Map();
const runs = [];
const pipelineUpdates = [];
for (const file of eligible) {
  let rawText = null;
  let confidence = file.confidence;
  let charCount = file.chars;
  let textSha = null;
  let duplicateOf = null;
  let status;
  if (file.status.startsWith('DUPLICATE_OF:')) {
    const primary = primaryBySha.get(file.sha256);
    if (!primary) throw new Error(\`Sumber duplikat tidak memiliki OCR utama: \${file.sourcePath}\`);
    const primaryResult = textBySha.get(file.sha256);
    if (!primaryResult) throw new Error(\`OCR utama belum tersedia untuk duplikat: \${file.sourcePath}\`);
    ({ confidence, charCount, textSha } = primaryResult);
    duplicateOf = primary.documentId;
    status = 'DUPLICATE_SOURCE';
  } else {
    const outputName = safeOcrOutputName(file.sourceFile, file.sha256);
    const outputPath = resolve('ocr-output', file.kub, \`\${outputName}.txt\`);
    rawText = await readFile(outputPath, 'utf8');
    charCount = rawText.length;
    confidence = file.confidence;
    textSha = createHash('sha256').update(rawText, 'utf8').digest('hex');
    status = classifyOcrQuality(rawText, confidence);
    textBySha.set(file.sha256, { confidence, charCount, textSha });
  }
  const engine = 'Tesseract 5.5.0';
  const language = 'ind+eng';
  const pageSegmentation = '3';
  const runId = \`ocr_\${createHash('sha256').update([file.documentId, file.sha256, engine, language, pageSegmentation].join(':')).digest('hex').slice(0, 24)}\`;
  runs.push({
    id: runId,
    dokumen_id: file.documentId,
    source_sha256: file.sha256,
    engine,
    language,
    page_segmentation: pageSegmentation,
    raw_text: rawText,
    text_sha256: textSha,
    char_count: charCount,
    mean_confidence: confidence,
    ocr_status: status,
    duplicate_of_dokumen_id: duplicateOf,
    artifact_run_id: process.env.GITHUB_RUN_ID || null,
  });
  pipelineUpdates.push({
    id: file.documentId,
    pipeline_status: status,
    ocr_method: 'Tesseract 5.5.0 ind+eng PSM 3',
  });
}

for (let offset = 0; offset < runs.length; offset += 25) {
  const batch = runs.slice(offset, offset + 25);
  await sql\`INSERT INTO dokumen_ocr_runs
    (id, dokumen_id, source_sha256, engine, language, page_segmentation, raw_text, text_sha256,
     char_count, mean_confidence, ocr_status, duplicate_of_dokumen_id, artifact_run_id)
    SELECT x.id, x.dokumen_id, x.source_sha256, x.engine, x.language, x.page_segmentation,
      x.raw_text, x.text_sha256, x.char_count, x.mean_confidence, x.ocr_status,
      x.duplicate_of_dokumen_id, x.artifact_run_id
    FROM jsonb_to_recordset(\${JSON.stringify(batch)}::jsonb) AS x(
      id text, dokumen_id text, source_sha256 text, engine text, language text,
      page_segmentation text, raw_text text, text_sha256 text, char_count integer,
      mean_confidence double precision, ocr_status text, duplicate_of_dokumen_id text,
      artifact_run_id text
    )
    ON CONFLICT (dokumen_id, source_sha256, engine, language, page_segmentation) DO NOTHING\`;
}

for (let offset = 0; offset < pipelineUpdates.length; offset += 100) {
  const batch = pipelineUpdates.slice(offset, offset + 100);
  await sql\`UPDATE dokumen_sumber AS d
    SET status_pipeline = CASE
      WHEN d.status_pipeline IN ('DISCOVERED','READY_FOR_OCR') THEN x.pipeline_status
      ELSE d.status_pipeline
    END,
    ocr_method = COALESCE(d.ocr_method, x.ocr_method),
    ocr_completed_at = COALESCE(d.ocr_completed_at, now()),
    updated_at = now()
    FROM jsonb_to_recordset(\${JSON.stringify(batch)}::jsonb) AS x(
      id text, pipeline_status text, ocr_method text
    )
    WHERE d.id = x.id\`;
}

const [runTotals] = await sql\`SELECT COUNT(*)::int AS total,
  COUNT(*) FILTER (WHERE ocr_status='OCR_DONE')::int AS ocr_done,
  COUNT(*) FILTER (WHERE ocr_status='LOW_QUALITY')::int AS low_quality,
  COUNT(*) FILTER (WHERE ocr_status='DUPLICATE_SOURCE')::int AS duplicates,
  COUNT(*) FILTER (WHERE ocr_status='OCR_FAILED')::int AS failed
  FROM dokumen_ocr_runs r JOIN dokumen_sumber d ON d.id=r.dokumen_id
  WHERE d.source_path LIKE \${prefix + '%'}\`;
const [registryTotals] = await sql\`SELECT COUNT(*)::int AS total
  FROM dokumen_sumber WHERE source_path LIKE \${prefix + '%'}\`;
const byKub = await sql\`SELECT d.kub, COUNT(*)::int AS sources,
  COUNT(*) FILTER (WHERE r.ocr_status='OCR_DONE')::int AS ocr_done,
  COUNT(*) FILTER (WHERE r.ocr_status='LOW_QUALITY')::int AS low_quality,
  COUNT(*) FILTER (WHERE r.ocr_status='DUPLICATE_SOURCE')::int AS duplicates
  FROM dokumen_sumber d LEFT JOIN dokumen_ocr_runs r ON r.dokumen_id=d.id
  WHERE d.source_path LIKE \${prefix + '%'} GROUP BY d.kub ORDER BY d.kub\`;

const summary = {
  source_files: files.length,
  unique_content: files.filter((file) => file.status === 'OCR_OK').length,
  duplicate_files: files.filter((file) => file.status.startsWith('DUPLICATE_OF:')).length,
  new_registry_rows: newDocuments.length,
  registry_rows: registryTotals.total,
  ocr_run_rows: runTotals.total,
  ocr_done: runTotals.ocr_done,
  low_quality: runTotals.low_quality,
  duplicates: runTotals.duplicates,
  failed: runTotals.failed,
  integrity_mismatch: integrityMismatch,
  skipped_for_integrity_review: integrityMismatch,
  imported_ocr_runs: eligible.length,
  by_kub: byKub,
  canonical_data_changed: false,
};
await writeFile(resolve('ocr-output/quality-audit.json'), JSON.stringify(summary, null, 2) + '\n');
process.stdout.write(`OCR_STAGING_SUMMARY|${JSON.stringify(summary)}\n`);
if (registryTotals.total !== files.length || runTotals.total !== eligible.length ||
    runTotals.failed !== 0) {
  throw new Error('Verifikasi akhir staging OCR gagal; periksa quality-audit.json.');
}
