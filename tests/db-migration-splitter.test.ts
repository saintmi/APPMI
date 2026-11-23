import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { splitSqlStatements } from '../scripts/sql-splitter.js';

describe('SQL migration statement parser', () => {
  it('keeps PL/pgSQL dollar-quoted function bodies as one statement', () => {
    const source = `CREATE TABLE sample(id integer);
CREATE FUNCTION audit_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only; do not mutate';
END;
$$;
CREATE TRIGGER audit_guard BEFORE UPDATE OR DELETE ON sample
FOR EACH ROW EXECUTE FUNCTION audit_guard();`;
    const statements = splitSqlStatements(source);
    expect(statements).toHaveLength(3);
    expect(statements[1]).toContain("RAISE EXCEPTION 'append-only; do not mutate'");
    expect(statements[1]).toContain('END;');
  });

  it('does not split semicolons inside quoted strings or comments', () => {
    const statements = splitSqlStatements(`INSERT INTO x VALUES ('a;b'); -- ; comment
/* ; block */ UPDATE x SET value = "semi;colon";`);
    expect(statements).toHaveLength(2);
    expect(statements[0]).toContain("'a;b'");
    expect(statements[1]).toContain('"semi;colon"');
  });

  it('parses the real immutable-audit migration into complete executable statements', () => {
    const source = readFileSync('db/migrations/0008_marriage_link_and_immutable_review_audit.sql', 'utf8');
    const statements = splitSqlStatements(source);
    expect(statements).toHaveLength(5);
    expect(statements[2]).toContain('RAISE EXCEPTION');
    expect(statements[2]).toContain('END;');
    expect(statements[4]).toContain('EXECUTE FUNCTION prevent_dokumen_review_audit_mutation()');
  });

  it('parses the atomic OCR review migration without splitting its function body', () => {
    const source = readFileSync('db/migrations/0009_atomic_ocr_review.sql', 'utf8');
    const statements = splitSqlStatements(source);
    expect(statements).toHaveLength(3);
    expect(statements[2]).toContain('CREATE OR REPLACE FUNCTION apply_dokumen_review');
    expect(statements[2]).toContain('INSERT INTO dokumen_review_audit');
    expect(statements[2]).toContain('END;');
  });

  it('parses the marriage-pair guard migration as one function statement', () => {
    const source = readFileSync('db/migrations/0010_marriage_pair_review_guard.sql', 'utf8');
    const statements = splitSqlStatements(source);
    expect(statements).toHaveLength(1);
    expect(statements[0]).toContain('OCR_REVIEW_MARRIAGE_SPOUSE_REQUIRED');
    expect(statements[0]).toContain('id_umat_pasangan IS NOT DISTINCT FROM v_partner');
  });

  it('parses the concurrent idempotency migration as one function statement', () => {
    const source = readFileSync('db/migrations/0011_ocr_review_concurrent_idempotency.sql', 'utf8');
    const statements = splitSqlStatements(source);
    expect(statements).toHaveLength(1);
    expect(statements[0]).toContain('Recheck after acquiring the per-entity lock');
    expect(statements[0]).toContain("OCR_REVIEW_IDEMPOTENCY_KEY_REUSED");
    expect(statements[0].indexOf('pg_advisory_xact_lock')).toBeLessThan(
      statements[0].indexOf('Recheck after acquiring the per-entity lock'),
    );
  });

  it('parses the review-preview audit migration without splitting its constraint block', () => {
    const source = readFileSync('db/migrations/0015_source_document_review_preview_audit.sql', 'utf8');
    const statements = splitSqlStatements(source);
    expect(statements).toHaveLength(3);
    expect(statements[0]).toContain('id_umat DROP NOT NULL');
    expect(statements[0]).toContain('access_context');
    expect(statements[1]).toContain('source_document_access_audit_context_check');
    expect(statements[1]).toContain('REVIEW_PREVIEW');
    expect(statements[2]).toContain('idx_source_document_access_audit_context_time');
  });

  it('parses OCR concurrency uniqueness indexes as two complete statements', () => {
    const source = readFileSync('db/migrations/0016_ocr_review_concurrency_unique_indexes.sql', 'utf8');
    const statements = splitSqlStatements(source);
    expect(statements).toHaveLength(2);
    expect(statements[0]).toContain("WHERE status_review = 'APPROVED'");
    expect(statements[1]).toContain('peristiwa_ocr_identity_unique');
    expect(statements[1]).toContain('LEAST(id_umat');
    expect(statements[1]).toContain('GREATEST(id_umat');
  });

  it('parses the OCR queue cursor index migration', () => {
    const source = readFileSync('db/migrations/0017_ocr_review_queue_cursor.sql', 'utf8');
    const statements = splitSqlStatements(source);
    expect(statements).toHaveLength(1);
    expect(statements[0]).toContain('dokumen_sumber_review_cursor_idx');
    expect(statements[0]).toContain('created_at DESC, id DESC');
  });

  it('rejects unterminated quoted migration bodies', () => {
    expect(() => splitSqlStatements('CREATE FUNCTION x() RETURNS void AS $$ BEGIN;')).toThrow(/tidak tertutup/);
  });
});
