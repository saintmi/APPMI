import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  sql: vi.fn(async (parts: TemplateStringsArray, ...values: unknown[]) => {
    void parts;
    void values;
    return [];
  }),
}));
vi.mock('@neondatabase/serverless', () => ({ neon: () => db.sql }));

import { assertSchemaReady, assertExpectedNeonBranch } from '../api/_lib/db.js';

describe('database schema readiness gate', () => {
  beforeEach(() => {
    db.sql.mockReset();
    delete process.env.EXPECTED_NEON_BRANCH_ID;
    delete process.env.VERCEL;
  });

  it('uses catalog reads only and accepts a complete schema', async () => {
    db.sql.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ unsafe: false }]).mockResolvedValueOnce([{ branch_id: 'br-billowing-cherry-a11u5dsk', database_name: 'neondb' }]);
    await expect(assertSchemaReady()).resolves.toBe(true);
    expect(db.sql).toHaveBeenCalledTimes(5);
    for (const call of db.sql.mock.calls) {
      const query = call[0].join('');
      expect(query).not.toMatch(/\b(?:CREATE|ALTER|DROP|TRUNCATE|INSERT|UPDATE|DELETE)\b/i);
      expect(query).toMatch(/information_schema|to_regclass|to_regprocedure|has_schema_privilege|pg_default_acl|current_setting/i);
    }
  });


  it('shared auth guard accepts the exact expected Neon branch and database', async () => {
    process.env.EXPECTED_NEON_BRANCH_ID = 'br-quiet-tooth-a1qh85gb';
    db.sql.mockResolvedValueOnce([{ branch_id: 'br-quiet-tooth-a1qh85gb', database_name: 'neondb' }]);
    await expect(assertExpectedNeonBranch()).resolves.toBe(true);
  });

  it('shared auth guard rejects a branch mismatch before database-backed authentication', async () => {
    process.env.EXPECTED_NEON_BRANCH_ID = 'br-quiet-tooth-a1qh85gb';
    db.sql.mockResolvedValueOnce([{ branch_id: 'br-billowing-cherry-a11u5dsk', database_name: 'neondb' }]);
    await expect(assertExpectedNeonBranch()).rejects.toThrow('neon_branch_identity_mismatch');
  });

  it('fails closed when the connected Neon branch differs from the expected branch', async () => {
    process.env.EXPECTED_NEON_BRANCH_ID = 'br-quiet-tooth-a1qh85gb';
    db.sql.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ unsafe: false }])
      .mockResolvedValueOnce([{ branch_id: 'br-billowing-cherry-a11u5dsk', database_name: 'neondb' }]);
    await expect(assertSchemaReady()).rejects.toThrow(/neon_branch_identity_mismatch/);
  });

  it('fails closed on Vercel when the expected Neon branch is not configured', async () => {
    process.env.VERCEL = '1';
    db.sql.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ unsafe: false }])
      .mockResolvedValueOnce([{ branch_id: 'br-quiet-tooth-a1qh85gb', database_name: 'neondb' }]);
    await expect(assertSchemaReady()).rejects.toThrow(/expected_neon_branch_id_missing/);
  });

  it('fails closed when Neon Data API roles retain public schema access', async () => {
    db.sql.mockResolvedValueOnce([]).mockResolvedValueOnce([])
      .mockResolvedValueOnce([]).mockResolvedValueOnce([{ unsafe: true }]);
    await expect(assertSchemaReady()).rejects.toThrow(/public_api_roles_have_access/);
  });

  it('fails closed when append-only audit triggers or routines are missing alone', async () => {
    db.sql.mockResolvedValueOnce([]).mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ name: 'source_document_access_audit_no_update_delete' }]);
    await expect(assertSchemaReady()).rejects.toThrow(/source_document_access_audit_no_update_delete/);
  });

  it('fails closed when the access-context constraint is missing alone', async () => {
    db.sql.mockResolvedValueOnce([]).mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ name: 'source_document_access_audit_context_check' }]);
    await expect(assertSchemaReady()).rejects.toThrow(/source_document_access_audit_context_check/);
  });

  it('fails closed when concurrency indexes are missing alone', async () => {
    db.sql.mockResolvedValueOnce([]).mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ name: 'peristiwa_ocr_identity_unique' }]);
    await expect(assertSchemaReady()).rejects.toThrow(/peristiwa_ocr_identity_unique/);
  });

  it('fails closed when administrative status history protections are missing', async () => {
    db.sql.mockResolvedValueOnce([]).mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ name: 'apply_umat_admin_status' }]);
    await expect(assertSchemaReady()).rejects.toThrow(/apply_umat_admin_status/);
  });

  it('fails closed when the OCR queue cursor index is missing alone', async () => {
    db.sql.mockResolvedValueOnce([]).mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ name: 'dokumen_sumber_review_cursor_idx' }]);
    await expect(assertSchemaReady()).rejects.toThrow(/dokumen_sumber_review_cursor_idx/);
  });

  it('fails closed with the exact missing schema components', async () => {
    db.sql.mockResolvedValueOnce([{ name: 'auth_login_attempts' }])
      .mockResolvedValueOnce([{ table_name: 'settings', column_name: 'tema' }])
      .mockResolvedValueOnce([{ name: 'apply_dokumen_review' }, { name: 'reject_source_document_access_audit_mutation' }]);
    await expect(assertSchemaReady()).rejects.toThrow(/auth_login_attempts.*settings\.tema.*apply_dokumen_review/);
  });
});
