import 'dotenv/config';
import { createReadStream, existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve, sep, join, extname } from 'node:path';
import { neon } from '@neondatabase/serverless';
import sharp from 'sharp';

const execFileAsync = promisify(execFile);
const expectedBranch = 'br-billowing-cherry-a11u5dsk';
const prefix = 'docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB/';
const root = resolve('docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB');
const batchId = 'LOW_QUALITY_REPROCESS_2026-11-23';
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL wajib diisi.');
if (process.env.MIGRATION_TARGET !== 'development' || process.env.EXPECTED_NEON_BRANCH_ID !== expectedBranch) {
  throw new Error('Reprocess OCR hanya diizinkan untuk Neon Development APPMI.');
}
const sql = neon(process.env.DATABASE_URL);
const [identity] = await sql`SELECT current_setting('neon.branch_id', true) AS branch_id, current_database() AS database_name`;
if (identity?.branch_id !== expectedBranch || identity.database_name !== 'neondb') {
  throw new Error(`Target database mismatch: expected ${expectedBranch}/neondb, received ${identity?.branch_id || 'unknown'}/${identity?.database_name || 'unknown'}.`);
}
const versionOutput = await execFileAsync('tesseract', ['--version'], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
const tesseractVersion = String(versionOutput.stdout).split(/\r?\n/)[0].trim();
const engine = `${tesseractVersion} + Sharp preprocess-v1`;
const language = 'ind+eng';
const docs = await sql`
  SELECT d.id, d.source_path, d.source_file_sha, d.file_size_bytes, d.kub, d.kategori_folder,
         r.source_sha256 AS prior_source_sha256, r.raw_text AS prior_raw_text,
         r.char_count AS prior_char_count, r.mean_confidence AS prior_confidence
  FROM dokumen_sumber d
  JOIN LATERAL (
    SELECT source_sha256, raw_text, char_count, mean_confidence, ocr_status
    FROM dokumen_ocr_runs WHERE dokumen_id = d.id
    ORDER BY processed_at DESC LIMIT 1
  ) r ON true
  WHERE r.ocr_status = 'LOW_QUALITY' AND d.source_path LIKE ${prefix + '%'}
  ORDER BY d.id
`;

const report = {
  batch_id: batchId,
  generated_at: new Date().toISOString(),
  neon_branch_id: expectedBranch,
  tesseract_version: tesseractVersion,
  source_candidates: docs.length,
  processed: 0,
  improved_and_appended: 0,
  improved_to_ocr_done: 0,
  improved_but_still_low_quality: 0,
  unchanged: 0,
  source_integrity_skipped: 0,
  failures: [],
  source_files_modified: false,
  canonical_umat_or_peristiwa_modified: false,
  source_mismatch_review: { document_id: 'doc_445dad7748395809', status: 'PENDING', old_blob_available: false },
};
const tempRoot = await mkdtemp(join(tmpdir(), 'appmi-ocr-reprocess-'));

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
function parseTsv(tsv) {
  const lines = String(tsv).split(/\r?\n/);
  if (lines.length < 2) return { rawText: '', charCount: 0, confidence: 0 };
  const groups = new Map();
  let confidenceTotal = 0;
  let confidenceCount = 0;
  for (const line of lines.slice(1)) {
    if (!line) continue;
    const columns = line.split('\t');
    if (columns.length < 12 || columns[0] !== '5') continue;
    const word = (columns[11] || '').trim();
    if (!word) continue;
    const conf = Number(columns[10]);
    const key = [columns[1], columns[2], columns[3], columns[4]].join(':');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(word);
    if (Number.isFinite(conf) && conf >= 0) {
      confidenceTotal += conf;
      confidenceCount++;
    }
  }
  const rawText = Array.from(groups.values()).map(words => words.join(' ')).join('\n').trim();
  return {
    rawText,
    charCount: Array.from(rawText).length,
    confidence: confidenceCount ? confidenceTotal / confidenceCount : 0,
  };
}
async function runOcr(imagePath, psm) {
  const result = await execFileAsync('tesseract', [
    imagePath, 'stdout', '-l', language, '--psm', String(psm), 'tsv',
  ], { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024, timeout: 180000 });
  return { ...parseTsv(result.stdout), psm };
}
function isBetter(candidate, prior) {
  if (!candidate.rawText.trim()) return false;
  const priorChars = Number(prior.prior_char_count) || 0;
  const priorConfidence = Number(prior.prior_confidence) || 0;
  if (priorChars === 0) return candidate.confidence >= 20;
  if (candidate.confidence >= priorConfidence + 3) return true;
  return candidate.charCount >= Math.ceil(priorChars * 1.15) && candidate.confidence >= priorConfidence - 3;
}
async function compareSourceMismatch() {
  const doc = report.source_mismatch_review;
  const rows = await sql`SELECT id, source_path, source_file_sha, file_size_bytes FROM dokumen_sumber WHERE id = ${doc.document_id} LIMIT 1`;
  if (!rows.length) { doc.status = 'NOT_FOUND'; return; }
  const currentPath = resolve(rows[0].source_path);
  if (!existsSync(currentPath)) { doc.status = 'CURRENT_FILE_MISSING'; return; }
  const oldSha = String(rows[0].source_file_sha || '');
  try {
    const old = await execFileAsync('git', ['cat-file', 'blob', oldSha], {
      encoding: 'buffer', maxBuffer: 10 * 1024 * 1024, timeout: 30000,
    });
    const oldBytes = Buffer.from(old.stdout);
    const currentBytes = await (await import('node:fs/promises')).readFile(currentPath);
    const oldGitSha = createHash('sha1').update(Buffer.from('blob ' + oldBytes.length + '\0')).update(oldBytes).digest('hex');
    const currentSize = currentBytes.length;
    const currentGitSha = await gitBlobSha1(currentPath, currentSize);
    const normalize = async input => sharp(input, { failOn: 'error', limitInputPixels: 300000000 })
      .rotate().resize({ width: 900, height: 900, fit: 'contain', background: '#fff' })
      .flatten({ background: '#fff' }).removeAlpha().raw().toBuffer();
    const [oldPixels, newPixels] = await Promise.all([normalize(oldBytes), normalize(currentBytes)]);
    let diff = 0;
    const length = Math.min(oldPixels.length, newPixels.length);
    for (let i = 0; i < length; i++) diff += Math.abs(oldPixels[i] - newPixels[i]);
    const meanDiff = length ? diff / length : 255;
    const similarity = Math.max(0, 100 * (1 - meanDiff / 255));
    const oldPath = join(tempRoot, 'source-mismatch-old.jpeg');
    const newPath = join(tempRoot, 'source-mismatch-current.jpeg');
    await writeFile(oldPath, oldBytes);
    await writeFile(newPath, currentBytes);
    const [oldOcr, newOcr] = await Promise.all([runOcr(oldPath, 6), runOcr(newPath, 6)]);
    const normalizeText = value => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const a = normalizeText(oldOcr.rawText), b = normalizeText(newOcr.rawText);
    const levenshtein = (left, right) => {
      let previous = Array.from({ length: right.length + 1 }, (_, i) => i);
      for (let i = 1; i <= left.length; i++) {
        const current = [i];
        for (let j = 1; j <= right.length; j++) {
          current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1));
        }
        previous = current;
      }
      return previous[right.length];
    };
    const textSimilarity = Math.max(0, 100 * (1 - levenshtein(a, b) / Math.max(1, a.length, b.length)));
    Object.assign(doc, {
      status: 'ANALYZED_MANUAL_DECISION_REQUIRED',
      old_blob_available: true,
      old_blob_sha_matches_registry: oldGitSha === oldSha,
      old_size_bytes: oldBytes.length,
      current_size_bytes: currentSize,
      current_git_sha: currentGitSha,
      current_sha_matches_registry: currentGitSha === oldSha,
      pixel_similarity_percent: Number(similarity.toFixed(3)),
      ocr_text_similarity_percent: Number(textSimilarity.toFixed(3)),
      old_ocr_confidence: Number(oldOcr.confidence.toFixed(2)),
      current_ocr_confidence: Number(newOcr.confidence.toFixed(2)),
      registry_updated: false,
    });
  } catch (error) {
    doc.status = 'OLD_GIT_BLOB_UNAVAILABLE_OR_COMPARISON_FAILED';
    doc.detail = error instanceof Error ? error.message : String(error);
  }
}
async function processDoc(doc) {
  const sourcePath = doc.source_path;
  if (typeof sourcePath !== 'string' || !sourcePath.startsWith(prefix) ||
      sourcePath.split('/').some(part => !part || part === '.' || part === '..') || sourcePath.includes('\\')) {
    throw new Error('source_path tidak aman');
  }
  const filePath = resolve(sourcePath);
  if (!filePath.startsWith(root + sep) || !existsSync(filePath)) throw new Error('File sumber tidak ditemukan di checkout.');
  const size = (await import('node:fs')).statSync(filePath).size;
  const gitSha = await gitBlobSha1(filePath, size);
  const sourceSha256 = await sha256File(filePath);
  if (size !== Number(doc.file_size_bytes) || gitSha !== String(doc.source_file_sha).toLowerCase() ||
      sourceSha256 !== String(doc.prior_source_sha256).toLowerCase()) {
    report.source_integrity_skipped++;
    return { outcome: 'SOURCE_INTEGRITY_SKIPPED' };
  }
  const extension = extname(filePath).toLowerCase();
  if (!['.jpg', '.jpeg', '.png'].includes(extension)) throw new Error('Format gambar tidak didukung.');
  const preprocessedPath = join(tempRoot, `${doc.id.replace(/[^A-Za-z0-9_-]/g, '_')}.png`);
  await sharp(filePath, { failOn: 'error', limitInputPixels: 300000000, sequentialRead: true })
    .rotate()
    .resize({ width: 3000, height: 3000, fit: 'inside', withoutEnlargement: true })
    .greyscale()
    .normalize()
    .sharpen({ sigma: 1 })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(preprocessedPath);
  const psm6 = await runOcr(preprocessedPath, 6);
  let candidates = [psm6];
  if (psm6.confidence < 65 || psm6.charCount < 40) candidates.push(await runOcr(preprocessedPath, 11));
  candidates.sort((a, b) => b.confidence - a.confidence || b.charCount - a.charCount);
  const best = candidates[0];
  report.processed++;
  if (!isBetter(best, doc)) {
    report.unchanged++;
    return { outcome: 'NO_QUALITY_IMPROVEMENT', old_confidence: Number(doc.prior_confidence) || 0, new_confidence: Number(best.confidence.toFixed(2)), old_chars: Number(doc.prior_char_count) || 0, new_chars: best.charCount };
  }
  const status = best.rawText.trim() && best.confidence >= 60 ? 'OCR_DONE' : 'LOW_QUALITY';
  const pageSegmentation = String(best.psm);
  const id = 'ocr_' + createHash('sha256')
    .update([doc.id, sourceSha256, engine, language, pageSegmentation].join(':'))
    .digest('hex').slice(0, 24);
  const textSha = best.rawText.length ? createHash('sha256').update(best.rawText, 'utf8').digest('hex') : null;
  const [inserted] = await sql`
    INSERT INTO dokumen_ocr_runs
      (id, dokumen_id, source_sha256, engine, language, page_segmentation, raw_text, text_sha256,
       char_count, mean_confidence, ocr_status, duplicate_of_dokumen_id, artifact_run_id)
    VALUES
      (${id}, ${doc.id}, ${sourceSha256}, ${engine}, ${language}, ${pageSegmentation}, ${best.rawText},
       ${textSha}, ${best.charCount}, ${best.confidence}, ${status}, NULL, ${batchId})
    ON CONFLICT (dokumen_id, source_sha256, engine, language, page_segmentation) DO NOTHING
    RETURNING id
  `;
  if (inserted?.id) {
    await sql`UPDATE dokumen_sumber
      SET status_pipeline = ${status}, ocr_method = ${engine + ' PSM ' + pageSegmentation},
          ocr_completed_at = now(), updated_at = now()
      WHERE id = ${doc.id}`;
    report.improved_and_appended++;
    if (status === 'OCR_DONE') report.improved_to_ocr_done++;
    else report.improved_but_still_low_quality++;
    return { outcome: 'APPENDED', status, confidence: Number(best.confidence.toFixed(2)), chars: best.charCount, psm: best.psm };
  }
  report.unchanged++;
  return { outcome: 'ALREADY_PRESENT' };
}
async function worker(queue) {
  while (queue.length) {
    const doc = queue.shift();
    if (!doc) return;
    try {
      const result = await processDoc(doc);
      process.stdout.write(`REPROCESS|${doc.id}|${JSON.stringify(result)}\n`);
    } catch (error) {
      report.failures.push({ id: doc.id, message: error instanceof Error ? error.message : String(error) });
      process.stdout.write(`REPROCESS_ERROR|${doc.id}|${error instanceof Error ? error.message : String(error)}\n`);
    }
  }
}

try {
  await compareSourceMismatch();
  const queue = [...docs];
  await Promise.all(Array.from({ length: 2 }, () => worker(queue)));
  const [remaining] = await sql`
    SELECT count(*)::int AS count
    FROM dokumen_sumber d
    JOIN LATERAL (
      SELECT ocr_status FROM dokumen_ocr_runs
      WHERE dokumen_id = d.id ORDER BY processed_at DESC LIMIT 1
    ) r ON true
    WHERE r.ocr_status = 'LOW_QUALITY' AND d.source_path LIKE ${prefix + '%'}
  `;
  report.remaining_low_quality = Number(remaining?.count || 0);
  report.status = report.failures.length || report.source_integrity_skipped ? 'PARTIAL_REVIEW_REQUIRED' : 'REPROCESS_COMPLETE';
} catch (error) {
  report.status = 'FAILED';
  report.fatal_error = error instanceof Error ? error.message : String(error);
} finally {
  await writeFile(resolve('low-quality-ocr-reprocess-report.json'), JSON.stringify(report, null, 2) + '\n');
  await rm(tempRoot, { recursive: true, force: true });
  process.stdout.write(`REPROCESS_SUMMARY|${JSON.stringify(report)}\n`);
}
if (report.status === 'FAILED' || report.failures.length) process.exitCode = 1;
