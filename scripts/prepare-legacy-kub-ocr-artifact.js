import { copyFile, readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { safeOcrOutputName } from './ocr-batch-utils.js';

const manifestPath = resolve('ocr-output/manifest.tsv');
const lines = (await readFile(manifestPath, 'utf8')).trimEnd().split(/\r?\n/);
if (lines.length < 2) throw new Error('Manifest OCR lama kosong.');
const headers = lines[0].split('\t');
const index = Object.fromEntries(headers.map((key, i) => [key, i]));
for (const key of ['kub','source_file','sha256','status']) {
  if (index[key] === undefined) throw new Error('Kolom manifest tidak ditemukan: ' + key);
}
const legacyNames = new Map();
let copied = 0;
for (const line of lines.slice(1)) {
  const columns = line.split('\t');
  const kub = columns[index.kub];
  const sourceFile = columns[index.source_file];
  const sha = columns[index.sha256];
  const status = columns[index.status];
  if (status !== 'OCR_OK') continue;
  const legacyName = sourceFile.replaceAll('/', '__').replaceAll(/[^A-Za-z0-9._-]/g, '_');
  const collisionKey = kub + '/' + legacyName;
  const previous = legacyNames.get(collisionKey);
  if (previous && previous !== sourceFile) {
    throw new Error('Nama output OCR lama bertabrakan: ' + collisionKey);
  }
  legacyNames.set(collisionKey, sourceFile);
  const oldBase = resolve('ocr-output', kub, legacyName);
  const newBase = resolve('ocr-output', kub, safeOcrOutputName(sourceFile, sha));
  for (const extension of ['.txt', '.tsv']) {
    const oldPath = oldBase + extension;
    const newPath = newBase + extension;
    const current = await stat(newPath).catch(() => null);
    if (current && current.size > 0) continue;
    const info = await stat(oldPath).catch(() => null);
    if (!info || (extension === '.tsv' && info.size === 0)) throw new Error('Output OCR lama/baru hilang atau kosong: ' + oldPath);
    await copyFile(oldPath, newPath);
  }
  copied++;
}
if (copied !== 717) throw new Error('Jumlah output OCR unik tidak sesuai; diharapkan 717, didapat ' + copied);
process.stdout.write('LEGACY_OCR_OUTPUTS_PREPARED|' + copied + '\n');
