import 'dotenv/config';
import { neon } from '@neondatabase/serverless';

const expectedBranch = 'br-billowing-cherry-a11u5dsk';
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL wajib diisi.');
if (process.env.MIGRATION_TARGET !== 'development' || process.env.EXPECTED_NEON_BRANCH_ID !== expectedBranch) {
  throw new Error('Pemeriksaan ini hanya diizinkan untuk Neon Development APPMI.');
}
if (process.env.VERCEL) throw new Error('Pemeriksaan kapasitas tidak boleh dijalankan saat deployment.');

const sql = neon(process.env.DATABASE_URL);
const [identity] = await sql`SELECT current_setting('neon.branch_id', true) AS branch_id, current_database() AS database_name`;
if (identity?.branch_id !== expectedBranch || identity.database_name !== 'neondb') {
  throw new Error(`Target database mismatch: expected ${expectedBranch}/neondb, received ${identity?.branch_id || 'unknown'}/${identity?.database_name || 'unknown'}.`);
}
const [db] = await sql`
  SELECT current_database() AS database_name,
         pg_database_size(current_database())::bigint AS database_bytes,
         pg_size_pretty(pg_database_size(current_database())) AS database_size
`;
const tables = await sql`
  SELECT schemaname, relname,
         pg_total_relation_size(format('%I.%I', schemaname, relname)::regclass)::bigint AS total_bytes,
         pg_size_pretty(pg_total_relation_size(format('%I.%I', schemaname, relname)::regclass)) AS total_size
  FROM pg_stat_user_tables
  ORDER BY pg_total_relation_size(format('%I.%I', schemaname, relname)::regclass) DESC
  LIMIT 20
`;
const bytes = Number(db.database_bytes);
const mb = bytes / (1024 * 1024);
const status = mb >= 350 ? 'HARD_LIMIT_EXCEEDED'
  : mb >= 315 ? 'CRITICAL'
  : mb >= 280 ? 'WARNING'
  : 'NORMAL';
process.stdout.write(JSON.stringify({
  target: 'development',
  database: db.database_name,
  databaseBytes: bytes,
  databaseMiB: Number(mb.toFixed(2)),
  budgetMiB: 350,
  utilizationPercent: Number((mb / 350 * 100).toFixed(2)),
  status,
  largestRelations: tables.map(row => ({
    schema: row.schemaname, table: row.relname,
    bytes: Number(row.total_bytes), size: row.total_size,
  })),
}, null, 2) + '\\n');
if (mb >= 350) process.exitCode = 2;
