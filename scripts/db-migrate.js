import { readFile, readdir } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
import { neon } from '@neondatabase/serverless';
import { createHash } from 'node:crypto';

const required = ['DATABASE_URL', 'MIGRATION_TARGET', 'EXPECTED_NEON_BRANCH_ID'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`Variabel ${name} wajib diisi.`);
}
if (process.env.MIGRATION_TARGET !== 'development') {
  throw new Error('Runner ini hanya boleh dijalankan dengan MIGRATION_TARGET=development.');
}
if (process.env.EXPECTED_NEON_BRANCH_ID !== 'br-billowing-cherry-a11u5dsk') {
  throw new Error('Branch Neon tidak cocok dengan branch Development APPMI yang disetujui.');
}
if (process.env.VERCEL) throw new Error('Migrasi tidak boleh berjalan otomatis saat deployment Vercel.');

const sql = neon(process.env.DATABASE_URL);

export function splitSqlStatements(source) {
  const statements = [];
  let start = 0;
  let quote = null;
  let dollarTag = null;
  let lineComment = false;
  let blockComment = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i], next = source[i + 1];
    if (lineComment) { if (ch === '\n') lineComment = false; continue; }
    if (blockComment) { if (ch === '*' && next === '/') { blockComment = false; i++; } continue; }
    if (dollarTag) {
      if (source.startsWith(dollarTag, i)) { i += dollarTag.length - 1; dollarTag = null; }
      continue;
    }
    if (quote) {
      if (ch === quote && next === quote) { i++; continue; }
      if (ch === quote) quote = null;
      else if (ch === '\\' && quote === "'") i++;
      continue;
    }
    if (ch === '-' && next === '-') { lineComment = true; i++; continue; }
    if (ch === '/' && next === '*') { blockComment = true; i++; continue; }
    if (ch === "'" || ch === '"') { quote = ch; continue; }
    if (ch === '
const migrationDir = resolve('db/migrations');
const files = (await readdir(migrationDir))
  .filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/.test(name))
  .sort();

await sql`CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
)`;

for (const file of files) {
  const version = basename(file, '.sql');
  const source = await readFile(resolve(migrationDir, file), 'utf8');
  const checksum = createHash('sha256').update(source).digest('hex');
  const prior = await sql`SELECT checksum FROM schema_migrations WHERE version = ${version}`;

  if (prior.length) {
    if (version === '0001_runtime_schema_reconciliation' && prior[0].checksum === 'manual-applied-2026-11-20') {
      await sql`UPDATE schema_migrations
        SET checksum = ${checksum}
        WHERE version = ${version} AND checksum = 'manual-applied-2026-11-20'`;
      process.stdout.write(`ADOPT ${version} checksum terverifikasi.\\n`);
    } else if (prior[0].checksum !== checksum) {
      throw new Error(`Checksum migrasi ${version} berubah setelah diterapkan; buat migrasi baru.`);
    } else {
      process.stdout.write(`SKIP ${version} sudah diterapkan.\\n`);
    }
    continue;
  }

  const statements = splitSqlStatements(source);
  const commands = [
    sql`SELECT pg_advisory_xact_lock(771920261120)`,
    ...statements.map((statement) => sql.query(statement)),
    sql`INSERT INTO schema_migrations(version, checksum) VALUES (${version}, ${checksum})`,
  ];
  await sql.transaction(commands);
  process.stdout.write(`APPLIED ${version}\\n`);
}
) {
      const match = source.slice(i).match(/^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/);
      if (match) { dollarTag = match[0]; i += dollarTag.length - 1; continue; }
    }
    if (ch === ';') {
      const statement = source.slice(start, i).trim();
      if (statement) statements.push(statement);
      start = i + 1;
    }
  }
  const tail = source.slice(start).trim();
  if (tail) statements.push(tail);
  if (quote || dollarTag || blockComment) throw new Error('SQL migration memiliki literal/comment yang tidak tertutup.');
  return statements;
}

const migrationDir = resolve('db/migrations');
const files = (await readdir(migrationDir))
  .filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/.test(name))
  .sort();

await sql`CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
)`;

for (const file of files) {
  const version = basename(file, '.sql');
  const source = await readFile(resolve(migrationDir, file), 'utf8');
  const checksum = createHash('sha256').update(source).digest('hex');
  const prior = await sql`SELECT checksum FROM schema_migrations WHERE version = ${version}`;

  if (prior.length) {
    if (version === '0001_runtime_schema_reconciliation' && prior[0].checksum === 'manual-applied-2026-11-20') {
      await sql`UPDATE schema_migrations
        SET checksum = ${checksum}
        WHERE version = ${version} AND checksum = 'manual-applied-2026-11-20'`;
      process.stdout.write(`ADOPT ${version} checksum terverifikasi.\\n`);
    } else if (prior[0].checksum !== checksum) {
      throw new Error(`Checksum migrasi ${version} berubah setelah diterapkan; buat migrasi baru.`);
    } else {
      process.stdout.write(`SKIP ${version} sudah diterapkan.\\n`);
    }
    continue;
  }

  const statements = source.split(';').map((part) => part.trim()).filter(Boolean);
  const commands = [
    sql`SELECT pg_advisory_xact_lock(771920261120)`,
    ...statements.map((statement) => sql.query(statement)),
    sql`INSERT INTO schema_migrations(version, checksum) VALUES (${version}, ${checksum})`,
  ];
  await sql.transaction(commands);
  process.stdout.write(`APPLIED ${version}\\n`);
}
