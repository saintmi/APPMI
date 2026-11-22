import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseOcrManifest, safeOcrOutputName } from './ocr-batch-utils.js';

const root = 'docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB';
const rows = parseOcrManifest(await readFile(resolve('ocr-output/manifest.tsv'), 'utf8'));
const seen = new Map();
let verified = 0;
let unique = 0;
let duplicates = 0;
let emptyText = 0;
let lowConfidence = 0;

async function sha256File(path) {
  const hash = createHash('sha256');
  await new Promise((done, fail) => {
    const stream = createReadStream(path);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', fail);
    stream.on('end', done);
  });
  return hash.digest('hex');
}

for (const row of rows) {
  const kubNumber = row.kub.slice(3);
  const relative = row.sourceFile.replaceAll('\\', '/');
  if (!relative || relative.startsWith('/') || relative.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw new Error(`Unsafe manifest path: ${row.kub}/${row.sourceFile}`);
  }
  const sourcePath = resolve(root, `BERKAS UMAT KUB ${kubNumber}`, relative);
  const file = await stat(sourcePath);
  if (file.size !== row.bytes || await sha256File(sourcePath) !== row.sha256) {
    throw new Error(`Source integrity mismatch: ${row.kub}/${row.sourceFile}`);
  }
  verified++;
  if (row.status.startsWith('DUPLICATE_OF:')) {
    duplicates++;
    if (!seen.has(row.sha256)) throw new Error(`Duplicate precedes primary OCR: ${row.kub}/${row.sourceFile}`);
    continue;
  }
  if (row.status !== 'OCR_OK') throw new Error(`OCR failure in manifest: ${row.kub}/${row.sourceFile}`);
  unique++;
  seen.set(row.sha256, row);
  const output = safeOcrOutputName(row.sourceFile, row.sha256);
  const outputBase = resolve('ocr-output', row.kub, output);
  const rawText = await readFile(`${outputBase}.txt`, 'utf8');
  await stat(`${outputBase}.tsv`);
  if (!rawText.trim()) emptyText++;
  if (Number(row.confidence) < 60) lowConfidence++;
}
const result = {
  source_files: verified,
  unique_content: unique,
  duplicate_files: duplicates,
  empty_text: emptyText,
  low_confidence_lt_60: lowConfidence,
  source_integrity: 'PASS',
  ocr_artifacts: 'PASS',
};
process.stdout.write(`OCR_ARTIFACT_VERIFY|${JSON.stringify(result)}\n`);
if (verified !== 784 || unique !== 717 || duplicates !== 67) {
  throw new Error('OCR manifest totals differ from the accepted KUB1-KUB4 baseline.');
}
