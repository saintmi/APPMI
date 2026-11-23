import { neon } from '@neondatabase/serverless';

export const sql = neon(process.env.DATABASE_URL);

export async function assertExpectedNeonBranch() {
  const expectedBranchId = process.env.EXPECTED_NEON_BRANCH_ID;
  if (!expectedBranchId) {
    if (process.env.VERCEL === '1') throw new Error('expected_neon_branch_id_missing');
    return true;
  }
  const [identity] = await sql`SELECT current_setting('neon.branch_id', true) AS branch_id, current_database() AS database_name`;
  if (identity?.branch_id !== expectedBranchId || identity?.database_name !== 'neondb') {
    throw new Error('neon_branch_identity_mismatch');
  }
  return true;
}

/**
 * Read-only schema gate for API requests.
 * Schema changes are applied only by the guarded migration runner, never by
 * an application request. Missing schema returns a safe 503 instead of
 * attempting CREATE/ALTER on the request path.
 */
export async function assertSchemaReady() {
  const [tables, columns, routines, publicApiAccess, branchIdentity] = await Promise.all([
    sql`SELECT required.name
      FROM (VALUES
        ('settings'), ('kk'), ('umat'), ('peristiwa'), ('umat_status_administratif'), ('umat_status_administratif_history'), ('riwayat_pindah_alamat'),
        ('audit_log'), ('penanda'), ('keputusan_duplikat'), ('lampiran'),
        ('dokumen_sumber'), ('dokumen_ocr_field'), ('dokumen_umat_match'), ('dokumen_peristiwa_proposal'), ('dokumen_review_audit'), ('dokumen_review_requests'), ('source_document_access_audit'), ('storage_objects'),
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
        ('lampiran', 'kategori_dokumen'), ('lampiran', 'status_verifikasi'), ('lampiran', 'confidence_ocr'), ('lampiran', 'nama_asli'), ('lampiran', 'tipe_asli'), ('lampiran', 'ukuran_asli'), ('lampiran', 'sha256_asli'), ('lampiran', 'profil_kompresi'), ('lampiran', 'dikompresi_pada'),
        ('lampiran', 'sumber_data'), ('lampiran', 'sha256'), ('lampiran', 'catatan_verifikasi'),
        ('lampiran', 'diverifikasi_oleh'), ('lampiran', 'diverifikasi_pada'),
        ('peristiwa', 'id_umat_pasangan'),
        ('storage_objects', 'id'), ('storage_objects', 'owner_type'), ('storage_objects', 'owner_id'), ('storage_objects', 'bucket'), ('storage_objects', 'object_key'), ('storage_objects', 'file_name'), ('storage_objects', 'content_type'), ('storage_objects', 'size'), ('storage_objects', 'checksum_sha256'), ('storage_objects', 'verified_at'), ('storage_objects', 'sync_status'),
        ('dokumen_sumber', 'source_path'), ('dokumen_sumber', 'kub'), ('dokumen_sumber', 'kategori_folder'), ('dokumen_sumber', 'kategori_terbaca'), ('dokumen_sumber', 'status_pipeline'), ('dokumen_sumber', 'review_status'), ('dokumen_sumber', 'notes'), ('dokumen_sumber', 'updated_at'),
        ('dokumen_ocr_field', 'dokumen_id'), ('dokumen_ocr_field', 'field_key'), ('dokumen_ocr_field', 'normalized_value'), ('dokumen_ocr_field', 'confidence_percent'), ('dokumen_ocr_field', 'review_status'), ('dokumen_ocr_field', 'reviewed_by'), ('dokumen_ocr_field', 'reviewed_at'), ('dokumen_ocr_field', 'created_at'),
        ('dokumen_umat_match', 'dokumen_id'), ('dokumen_umat_match', 'id_umat'), ('dokumen_umat_match', 'peran'), ('dokumen_umat_match', 'dasar_pencocokan'), ('dokumen_umat_match', 'status_review'), ('dokumen_umat_match', 'reviewed_by'), ('dokumen_umat_match', 'reviewed_at'), ('dokumen_umat_match', 'created_at'),
        ('dokumen_peristiwa_proposal', 'dokumen_id'), ('dokumen_peristiwa_proposal', 'id_umat'), ('dokumen_peristiwa_proposal', 'id_umat_pasangan'), ('dokumen_peristiwa_proposal', 'jenis_peristiwa'), ('dokumen_peristiwa_proposal', 'tanggal'), ('dokumen_peristiwa_proposal', 'lokasi'), ('dokumen_peristiwa_proposal', 'nomor_register'), ('dokumen_peristiwa_proposal', 'status_review'), ('dokumen_peristiwa_proposal', 'reviewed_by'), ('dokumen_peristiwa_proposal', 'reviewed_at'),
        ('dokumen_review_audit', 'dokumen_id'), ('dokumen_review_audit', 'entity_type'), ('dokumen_review_audit', 'entity_id'), ('dokumen_review_audit', 'action'), ('dokumen_review_audit', 'actor'), ('dokumen_review_audit', 'before_state'), ('dokumen_review_audit', 'after_state'), ('dokumen_review_audit', 'request_id'),
        ('dokumen_review_requests', 'request_id'), ('dokumen_review_requests', 'entity_type'), ('dokumen_review_requests', 'entity_id'), ('dokumen_review_requests', 'response'),
        ('source_document_access_audit', 'actor'), ('source_document_access_audit', 'dokumen_id'), ('source_document_access_audit', 'id_umat'), ('source_document_access_audit', 'id_peristiwa'), ('source_document_access_audit', 'access_context'), ('source_document_access_audit', 'accessed_at')
      ) AS required(table_name, column_name)
      WHERE NOT EXISTS (
        SELECT 1 FROM information_schema.columns c
        WHERE c.table_schema = 'public'
          AND c.table_name = required.table_name
          AND c.column_name = required.column_name
      )`,
    sql`SELECT required.name
      FROM (VALUES
        ('apply_dokumen_review', to_regprocedure('public.apply_dokumen_review(text,text,text,text,text,text,text,text,text)') IS NULL),
        ('apply_umat_admin_status', to_regprocedure('public.apply_umat_admin_status(text,text,text,text,date,text,text)') IS NULL),
        ('umat_admin_status_history_immutable', NOT EXISTS (
          SELECT 1 FROM pg_trigger WHERE tgname='umat_admin_status_history_immutable'
            AND tgrelid='public.umat_status_administratif_history'::regclass AND NOT tgisinternal
        )),
        ('reject_source_document_access_audit_mutation', to_regprocedure('public.reject_source_document_access_audit_mutation()') IS NULL),
        ('source_document_access_audit_no_update_delete', NOT EXISTS (
          SELECT 1 FROM pg_trigger WHERE tgname='source_document_access_audit_no_update_delete'
            AND tgrelid='public.source_document_access_audit'::regclass AND NOT tgisinternal
        )),
        ('source_document_access_audit_no_truncate', NOT EXISTS (
          SELECT 1 FROM pg_trigger WHERE tgname='source_document_access_audit_no_truncate'
            AND tgrelid='public.source_document_access_audit'::regclass AND NOT tgisinternal
        )),
        ('source_document_access_audit_context_check', NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conrelid='public.source_document_access_audit'::regclass
            AND conname='source_document_access_audit_context_check'
        )),
        ('dokumen_umat_match_single_approved_per_document', NOT EXISTS (
          SELECT 1 FROM pg_indexes WHERE schemaname='public'
            AND indexname='dokumen_umat_match_single_approved_per_document'
        )),
        ('peristiwa_ocr_identity_unique', NOT EXISTS (
          SELECT 1 FROM pg_indexes WHERE schemaname='public'
            AND indexname='peristiwa_ocr_identity_unique'
        )),
        ('dokumen_sumber_review_cursor_idx', NOT EXISTS (
          SELECT 1 FROM pg_indexes WHERE schemaname='public'
            AND indexname='dokumen_sumber_review_cursor_idx'
        ))
      ) AS required(name, missing)
      WHERE required.missing`,
    sql`SELECT (
      has_schema_privilege('anonymous', 'public', 'USAGE')
      OR has_schema_privilege('authenticated', 'public', 'USAGE')
      OR EXISTS (
        SELECT 1 FROM information_schema.role_table_grants
        WHERE table_schema = 'public' AND grantee IN ('PUBLIC', 'anonymous', 'authenticated')
      )
      OR EXISTS (
        SELECT 1 FROM information_schema.role_usage_grants
        WHERE object_schema = 'public' AND grantee IN ('PUBLIC', 'anonymous', 'authenticated')
      )
      OR EXISTS (
        SELECT 1 FROM information_schema.role_routine_grants
        WHERE specific_schema = 'public' AND grantee IN ('PUBLIC', 'anonymous', 'authenticated')
      )
      OR EXISTS (
        SELECT 1
        FROM pg_default_acl d
        CROSS JOIN LATERAL aclexplode(d.defaclacl) acl
        WHERE d.defaclnamespace = 'public'::regnamespace
          AND acl.grantee IN (
            0,
            'anonymous'::regrole,
            'authenticated'::regrole
          )
      )
    ) AS unsafe`,
    sql`SELECT current_setting('neon.branch_id', true) AS branch_id, current_database() AS database_name`,
  ]);
  const expectedBranchId = process.env.EXPECTED_NEON_BRANCH_ID;
  const branch = branchIdentity[0];
  const branchIdentityMissing = process.env.VERCEL === '1' && !expectedBranchId;
  const branchIdentityMismatch = !!expectedBranchId &&
    (branch?.branch_id !== expectedBranchId || branch?.database_name !== 'neondb');
  if (tables.length || columns.length || routines.length || publicApiAccess[0]?.unsafe || branchIdentityMissing || branchIdentityMismatch) {
    const missing = [
      ...tables.map((row) => String(row.name)),
      ...columns.map((row) => String(row.table_name) + '.' + String(row.column_name)),
      ...routines.map((row) => String(row.name)),
      ...(publicApiAccess[0]?.unsafe ? ['public_api_roles_have_access'] : []),
      ...(branchIdentityMissing ? ['expected_neon_branch_id_missing'] : []),
      ...(branchIdentityMismatch ? ['neon_branch_identity_mismatch'] : []),
    ];
    throw new Error('Schema APPMI belum siap: ' + missing.join(', '));
  }
  return true;
}
