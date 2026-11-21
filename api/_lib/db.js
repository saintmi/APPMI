import { neon } from '@neondatabase/serverless';

export const sql = neon(process.env.DATABASE_URL);

/**
 * Read-only schema gate for API requests.
 * Schema changes are applied only by the guarded migration runner, never by
 * an application request. Missing schema returns a safe 503 instead of
 * attempting CREATE/ALTER on the request path.
 */
export async function assertSchemaReady() {
  const [tables, columns] = await Promise.all([
    sql`SELECT required.name
      FROM (VALUES
        ('settings'), ('kk'), ('umat'), ('peristiwa'), ('riwayat_pindah_alamat'),
        ('audit_log'), ('penanda'), ('keputusan_duplikat'), ('lampiran'),\n        ('dokumen_sumber'), ('dokumen_ocr_field'), ('dokumen_umat_match'), ('dokumen_peristiwa_proposal'), ('dokumen_review_audit'),
        ('app_meta'), ('emergency_backups'), ('app_users'), ('user_sessions'), ('auth_login_attempts'), ('schema_migrations')
      ) AS required(name)
      WHERE to_regclass('public.' || required.name) IS NULL`,
    sql`SELECT required.table_name, required.column_name
      FROM (VALUES
        ('settings', 'tema'), ('settings', 'bahasa'), ('settings', 'format_tanggal'),
        ('settings', 'cadangan_otomatis'), ('settings', 'interval_cadangan_menit'),
        ('settings', 'retensi_audit_hari'), ('settings', 'pengaturan_lain'), ('settings', 'updated_by'),
        ('app_meta', 'key'), ('app_meta', 'value'),
        ('emergency_backups', 'username'), ('emergency_backups', 'reason'), ('emergency_backups', 'snapshot'),
        ('audit_log', 'id'), ('audit_log', 'waktu'), ('audit_log', 'aksi'),
        ('audit_log', 'entitas'), ('audit_log', 'id_entitas'), ('audit_log', 'sebelum'), ('audit_log', 'sesudah'),
        ('app_users', 'username'), ('app_users', 'password_hash'), ('app_users', 'role'),
        ('schema_migrations', 'version'), ('schema_migrations', 'checksum'),
        ('user_sessions', 'id'), ('user_sessions', 'username'), ('user_sessions', 'token_hash'),
        ('user_sessions', 'expires_at'), ('user_sessions', 'revoked_at'),
        ('auth_login_attempts', 'key_hash'), ('auth_login_attempts', 'attempts'),
        ('auth_login_attempts', 'window_started_at'), ('auth_login_attempts', 'blocked_until'),
        ('lampiran', 'kategori_dokumen'), ('lampiran', 'status_verifikasi'), ('lampiran', 'confidence_ocr'),
        ('lampiran', 'sumber_data'), ('lampiran', 'sha256'), ('lampiran', 'catatan_verifikasi'),
        ('lampiran', 'diverifikasi_oleh'), ('lampiran', 'diverifikasi_pada'),\n        ('peristiwa', 'id_umat_pasangan'), ('dokumen_review_audit', 'actor'), ('dokumen_review_audit', 'before_state'), ('dokumen_review_audit', 'after_state')
      ) AS required(table_name, column_name)
      WHERE NOT EXISTS (
        SELECT 1 FROM information_schema.columns c
        WHERE c.table_schema = 'public'
          AND c.table_name = required.table_name
          AND c.column_name = required.column_name
      )`,
  ]);
  if (tables.length || columns.length) {
    const missing = [
      ...tables.map((row) => String(row.name)),
      ...columns.map((row) => String(row.table_name) + '.' + String(row.column_name)),
    ];
    throw new Error('Schema APPMI belum siap: ' + missing.join(', '));
  }
  return true;
}
