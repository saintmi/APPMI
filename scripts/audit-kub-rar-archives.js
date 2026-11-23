import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { extname, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const root = resolve('docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB');
const archivePaths = [
  'BERKAS UMAT KUB 1/KK.rar',
  'BERKAS UMAT KUB 2/KKKUB2.rar',
  'BERKAS UMAT KUB 3/KKKUB3.rar',
  'BERKAS UMAT KUB 4/KKKUB4.rar',
];
const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.tif', '.tiff', '.bmp', '.webp']);

async function walk(dir) {
  const output = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) output.push(...await walk(full));
    else if (entry.isFile()) output.push(full);
  }
  return output;
}

async function sha256File(path) {
  const hash = createHash('sha256');
  await new Promise((resolveHash, rejectHash) => {
    const stream = createReadStream(path);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', rejectHash);
    stream.on('end', resolveHash);
  });
  return hash.digest('hex');
}

async function inspectArchive(relativeArchive) {
  const archive = resolve(root, relativeArchive);
  const archiveStat = await stat(archive);
  const archiveSha256 = await sha256File(archive);
  const temp = await mkdtemp(join(tmpdir(), 'appmi-rar-audit-'));
  try {
    execFileSync('7z', ['x', '-y', '-o' + temp, archive], { stdio: 'pipe' });
    const members = await walk(temp);
    const results = [];
    for (const member of members) {
      const memberPath = relative(temp, member).split('\\').join('/');
      const extension = extname(member).toLowerCase();
      const memberStat = await stat(member);
      const sha256 = await sha256File(member);
      results.push({ memberPath, bytes: memberStat.size, sha256, isImage: imageExtensions.has(extension) });
    }
    return { archive: relativeArchive, archive_bytes: archiveStat.size, archive_sha256: archiveSha256, members: results };
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

const sourceFiles = (await walk(root)).filter(path => imageExtensions.has(extname(path).toLowerCase()));
const sourceHashes = new Map();
for (const path of sourceFiles) {
  const sha = await sha256File(path);
  if (!sourceHashes.has(sha)) sourceHashes.set(sha, []);
  sourceHashes.get(sha).push(relative(root, path).split('\\').join('/'));
}

const reports = [];
const errors = [];
for (const archivePath of archivePaths) {
  try {
    const archive = await inspectArchive(archivePath);
    let imageMembers = 0, exactMatches = 0, unmatchedImages = 0, nonImageMembers = 0;
    const unmatched = [];
    const nonImages = [];
    for (const member of archive.members) {
      if (!member.isImage) {
        nonImageMembers++;
        nonImages.push({ path: member.memberPath, bytes: member.bytes, sha256: member.sha256 });
      } else {
        imageMembers++;
        const matches = sourceHashes.get(member.sha256) || [];
        if (matches.length) exactMatches++;
        else {
          unmatchedImages++;
          unmatched.push({ path: member.memberPath, bytes: member.bytes, sha256: member.sha256 });
        }
      }
    }
    reports.push({
      archive: archive.archive, archive_bytes: archive.archive_bytes, archive_sha256: archive.archive_sha256,
      members_total: archive.members.length, image_members: imageMembers, exact_image_matches: exactMatches,
      unmatched_images: unmatchedImages, non_image_members: nonImageMembers, unmatched, non_images: nonImages,
    });
  } catch (error) {
    errors.push({ archive: archivePath, error: error instanceof Error ? error.message : String(error) });
  }
}

const unmatchedTotal = reports.reduce((sum, row) => sum + row.unmatched_images, 0);
const nonImageTotal = reports.reduce((sum, row) => sum + row.non_image_members, 0);
const summary = {
  extracted_source_images: sourceFiles.length,
  archives_total: archivePaths.length,
  archive_bytes_total: reports.reduce((sum, row) => sum + row.archive_bytes, 0),
  archive_members_total: reports.reduce((sum, row) => sum + row.members_total, 0),
  archive_image_members: reports.reduce((sum, row) => sum + row.image_members, 0),
  exact_image_matches: reports.reduce((sum, row) => sum + row.exact_image_matches, 0),
  unmatched_archive_images: unmatchedTotal,
  non_image_members: nonImageTotal,
  extraction_errors: errors.length,
  archives: reports,
  errors,
};
await writeFile(resolve('rar-archive-audit.json'), JSON.stringify(summary, null, 2) + '\n');
const lines = [
  '# APPMI RAR archive inventory audit',
  '',
  '- Extracted source images in KUB folders: ' + summary.extracted_source_images,
  '- RAR archives inspected: ' + summary.archives_total,
  '- Total archive size: ' + summary.archive_bytes_total + ' bytes',
  '- Archive members: ' + summary.archive_members_total,
  '- Image members: ' + summary.archive_image_members,
  '- Exact image matches against extracted source set: ' + summary.exact_image_matches,
  '- Unmatched archive images: ' + summary.unmatched_archive_images,
  '- Non-image archive members: ' + summary.non_image_members,
  '- Extraction errors: ' + summary.extraction_errors,
  '',
  '## Per archive',
  '',
  '| Archive | Members | Image members | Exact matches | Unmatched images | Non-image |',
  '|---|---:|---:|---:|---:|---:|',
  ...reports.map(row => '| ' + row.archive + ' | ' + row.members_total + ' | ' + row.image_members + ' | ' + row.exact_image_matches + ' | ' + row.unmatched_images + ' | ' + row.non_image_members + ' |'),
  '',
  '## Unmatched members',
  '',
  ...reports.flatMap(row => row.unmatched.map(item => '- ' + row.archive + ' :: ' + item.path + ' (' + item.bytes + ' bytes, SHA-256 ' + item.sha256 + ')')),
  '',
  '## Non-image members',
  '',
  ...reports.flatMap(row => row.non_images.map(item => '- ' + row.archive + ' :: ' + item.path + ' (' + item.bytes + ' bytes)')),
  '',
  ...errors.map(row => '- EXTRACTION ERROR ' + row.archive + ': ' + row.error),
  '',
  'Exact hash matches mean archive image bytes are already represented in the extracted KUB image folders. Unmatched or non-image members require separate handling; they are not counted as OCR-complete.',
];
await writeFile(resolve('RAR-ARCHIVE-AUDIT.md'), lines.join('\n') + '\n');
process.stdout.write('RAR_AUDIT_SUMMARY|' + JSON.stringify(summary) + '\n');
if (errors.length || unmatchedTotal || nonImageTotal) process.exitCode = 1;
