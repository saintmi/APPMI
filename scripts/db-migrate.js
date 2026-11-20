import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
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
const version = '0001_runtime_schema_reconciliation';
const path = resolve('db/migrations/0001_runtime_schema_reconciliation.sql');
const source = await readFile(path, 'utf8');
const checksum = createHash('sha256').update(source).digest('hex');
const statements = source.split(';').map((part) => part.trim()).filter(Boolean);

await sql`CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
)`;
const prior = await sql`SELECT checksum FROM schema_migrations WHERE version = ${version}`;
if (prior.length) {
  if (prior[0].checksum === 'manual-applied-2026-11-20') {
    await sql`UPDATE schema_migrations SET checksum = ${checksum} WHERE version = ${version} AND checksum = 'manual-applied-2026-11-20'`;
    process.stdout.write(`ADOPT ${version} checksum terverifikasi.\\n`);
  } else if (prior[0].checksum !== checksum) {
    throw new Error('Checksum migrasi berubah setelah diterapkan; buat migrasi baru.');
  } else {
    process.stdout.write(`SKIP ${version} sudah diterapkan.\\n`);
  }
} else {
  const commands = [
    sql`SELECT pg_advisory_xact_lock(771920261120)`,
    ...statements.map((statement) => sql.query(statement)),
    sql`INSERT INTO schema_migrations(version, checksum) VALUES (${version}, ${checksum})`,
  ];
  await sql.transaction(commands);
  process.stdout.write(`APPLIED ${version}\\n`);
}
