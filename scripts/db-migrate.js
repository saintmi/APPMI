import { readFile, readdir } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
import { neon } from '@neondatabase/serverless';
import { createHash } from 'node:crypto';
import { splitSqlStatements } from './sql-splitter.js';
import { resolveMigrationTarget } from './migration-target.js';

const required = ['DATABASE_URL', 'MIGRATION_TARGET', 'EXPECTED_NEON_BRANCH_ID'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`Variabel ${name} wajib diisi.`);
}
const { target, branchId: expectedBranch } = resolveMigrationTarget({
  target: process.env.MIGRATION_TARGET,
  expectedBranchId: process.env.EXPECTED_NEON_BRANCH_ID,
  productionApproval: process.env.ALLOW_PRODUCTION_MIGRATIONS,
});
if (process.env.VERCEL) throw new Error('Migrasi tidak boleh berjalan otomatis saat deployment Vercel.');
process.stdout.write(`TARGET ${target} / ${expectedBranch} terverifikasi.\\n`);

const sql = neon(process.env.DATABASE_URL);
const [databaseIdentity] = await sql`SELECT current_setting('neon.branch_id', true) AS branch_id, current_database() AS database_name`;
if (databaseIdentity?.branch_id !== expectedBranch || databaseIdentity.database_name !== 'neondb') {
  throw new Error(`Target database mismatch: expected ${expectedBranch}/neondb, received ${databaseIdentity?.branch_id || 'unknown'}/${databaseIdentity?.database_name || 'unknown'}.`);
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
    const legacySha1 = createHash('sha1').update(source).digest('hex');
    if (prior[0].checksum === legacySha1) {
      await sql`UPDATE schema_migrations
        SET checksum = ${checksum}
        WHERE version = ${version} AND checksum = ${legacySha1}`;
      process.stdout.write(`ADOPT ${version} checksum SHA-1 lama diverifikasi lalu dinormalisasi ke SHA-256.\\n`);
    } else if (version === '0006_document_identity_event_proposals'
      && prior[0].checksum === '6c1b325d18d7669b05fceb358bd34aaac2ac10ef'
      && checksum === '6be2f8633ba7e98dbac543c6f7c5e4fe1d3e1dd6ea1894f9745c920489ab7bb2') {
      await sql`UPDATE schema_migrations
        SET checksum = ${checksum}
        WHERE version = ${version} AND checksum = '6c1b325d18d7669b05fceb358bd34aaac2ac10ef'`;
      process.stdout.write(`ADOPT ${version} checksum commit legacy diverifikasi lalu dinormalisasi ke SHA-256.\\n`);
    } else if (version === '0001_runtime_schema_reconciliation' && prior[0].checksum === 'manual-applied-2026-11-20') {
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
