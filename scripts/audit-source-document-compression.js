import { readdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname, relative, resolve } from 'node:path';
import sharp from 'sharp';

const root = resolve('docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB');
const targetBytes = 225 * 1024 * 1024;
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
if (!files.length) throw new Error('Tidak ada dokumen JPEG/PNG untuk dianalisis.');
const originals = await Promise.all(files.map(async path => (await stat(path)).size));
const originalBytes = originals.reduce((a, b) => a + b, 0);
console.log(`SOURCE_INVENTORY|files=${files.length}|bytes=${originalBytes}|mib=${(originalBytes/1048576).toFixed(2)}|target_bytes=${targetBytes}`);
let anyUnderTarget = false;
for (const profile of profiles) {
  const temp = await mkdtemp(join(tmpdir(), 'appmi-compress-'));
  let total = 0, failed = 0, changed = 0;
  try {
    for (let i = 0; i < files.length; i++) {
      const input = files[i];
      const output = join(temp, `${i}${extname(input).toLowerCase()}`);
      try {
        const pipeline = sharp(input, { failOn: 'error', limitInputPixels: 300000000, sequentialRead: true })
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
        await sharp(output, { failOn: 'error' }).metadata();
      } catch (error) {
        failed++;
        console.log(`COMPRESS_ERROR|${relative(root, input)}|${error instanceof Error ? error.message : String(error)}`);
      }
    }
    const reduction = (1 - total / originalBytes) * 100;
    const under = total <= targetBytes && failed === 0;
    anyUnderTarget ||= under;
    console.log(`PROFILE|${profile.name}|bytes=${total}|mib=${(total/1048576).toFixed(2)}|reduction_pct=${reduction.toFixed(2)}|smaller_files=${changed}|failed=${failed}|under_225_mib=${under}`);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
if (!anyUnderTarget) {
  console.log('BUDGET_RESULT|NO_PROFILE_WITHIN_225_MIB|No upload or source modification performed.');
  process.exitCode = 2;
} else {
  console.log('BUDGET_RESULT|AT_LEAST_ONE_PROFILE_WITHIN_225_MIB|Source files remain unchanged; this is a compression feasibility audit only.');
}
