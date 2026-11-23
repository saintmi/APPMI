import { readdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname, relative, resolve } from 'node:path';
import sharp from 'sharp';

const root = resolve('docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB');
const targetBytes = 225 * 1024 * 1024;
const expectedFiles = 784;
sharp.concurrency(1);
const profiles = [
  { name: 'balanced-2400-q74', max: 2400, quality: 74 },
  { name: 'compact-2200-q70', max: 2200, quality: 70 },
  { name: 'compact-2000-q66', max: 2000, quality: 66 },
];
async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(path));
    else if (/^\.(jpe?g|png)$/i.test(extname(entry.name))) out.push(path);
  }
  return out;
}
const files = await walk(root);
if (files.length !== expectedFiles) {
  throw new Error(`Source inventory mismatch: expected ${expectedFiles}, found ${files.length}. No compression output is accepted.`);
}
const originals = await Promise.all(files.map(async path => (await stat(path)).size));
const originalBytes = originals.reduce((a, b) => a + b, 0);
console.log(`SOURCE_INVENTORY|files=${files.length}|bytes=${originalBytes}|mib=${(originalBytes/1048576).toFixed(2)}|target_bytes=${targetBytes}`);
const profileResults = [];
for (const profile of profiles) {
  const temp = await mkdtemp(join(tmpdir(), 'appmi-compress-'));
  let total = 0, failed = 0, changed = 0;
  const failures = [];
  try {
    for (let i = 0; i < files.length; i++) {
      const input = files[i];
      const output = join(temp, `${i}${extname(input).toLowerCase()}`);
      try {
        const pipeline = sharp(input, { failOn: 'error', limitInputPixels: 1000000000, sequentialRead: true })
          .rotate()
          .resize({ width: profile.max, height: profile.max, fit: 'inside', withoutEnlargement: true });
        if (/\.png$/i.test(input)) {
          await pipeline.png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }).toFile(output);
        } else {
          await pipeline.jpeg({ quality: profile.quality, mozjpeg: true, progressive: true, chromaSubsampling: '4:2:0' }).toFile(output);
        }
        const bytes = (await stat(output)).size;
        total += bytes;
        if (bytes < originals[i]) changed++;
        const metadata = await sharp(output, { failOn: 'error' }).metadata();
        if (!metadata.width || !metadata.height || metadata.width > profile.max || metadata.height > profile.max) {
          throw new Error('Output dimensions are invalid.');
        }
      } catch (error) {
        failed++;
        const message = error instanceof Error ? error.message : String(error);
        failures.push({ source: relative(root, input), message });
        console.log(`COMPRESS_ERROR|${relative(root, input)}|${message}`);
      }
    }
    const reduction = (1 - total / originalBytes) * 100;
    const under = total <= targetBytes && failed === 0;
    const result = {
      name: profile.name, max_dimension: profile.max, jpeg_quality: profile.quality,
      bytes: total, mib: Number((total / 1048576).toFixed(2)),
      reduction_pct: Number(reduction.toFixed(2)), smaller_files: changed,
      failed, under_225_mib: under, failures,
    };
    profileResults.push(result);
    console.log(`PROFILE|${profile.name}|bytes=${total}|mib=${result.mib}|reduction_pct=${result.reduction_pct}|smaller_files=${changed}|failed=${failed}|under_225_mib=${under}`);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
const accepted = profileResults.filter(x => x.under_225_mib).sort((a,b) => b.bytes - a.bytes);
const report = {
  generated_at: new Date().toISOString(),
  source_files: files.length,
  original_bytes: originalBytes,
  original_mib: Number((originalBytes / 1048576).toFixed(2)),
  target_bytes: targetBytes,
  target_mib: 225,
  source_files_modified: false,
  upload_performed: false,
  profiles: profileResults,
  largest_acceptable_profile: accepted[0]?.name ?? null,
  result: accepted.length ? 'SIZE_FEASIBLE_NOT_QUALITY_APPROVED' : 'NO_PROFILE_WITHIN_TARGET',
  note: 'Compression feasibility only. OCR legibility comparison and visual review are still required before any compressed copy can replace an upload candidate.',
};
await writeFile('source-document-compression-audit.json', JSON.stringify(report, null, 2) + '\n');
console.log('COMPRESSION_AUDIT_JSON|source-document-compression-audit.json');
if (!accepted.length) {
  console.log('BUDGET_RESULT|NO_PROFILE_WITHIN_225_MIB|No upload or source modification performed.');
  process.exitCode = 2;
} else {
  console.log('BUDGET_RESULT|SIZE_FEASIBLE_QUALITY_REVIEW_REQUIRED|Source files remain unchanged; no upload performed.');
}
