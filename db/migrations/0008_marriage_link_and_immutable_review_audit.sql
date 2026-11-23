-- APPMI migration 0008: preserve both spouses on canonical marriage events and harden audit.
ALTER TABLE peristiwa ADD COLUMN IF NOT EXISTS id_umat_pasangan TEXT
  REFERENCES umat(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS peristiwa_pasangan_idx ON peristiwa(id_umat_pasangan)
  WHERE id_umat_pasangan IS NOT NULL;

CREATE OR REPLACE FUNCTION prevent_dokumen_review_audit_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'dokumen_review_audit is append-only';
END;
$$;
DROP TRIGGER IF EXISTS dokumen_review_audit_immutable ON dokumen_review_audit;
CREATE TRIGGER dokumen_review_audit_immutable
BEFORE UPDATE OR DELETE ON dokumen_review_audit
FOR EACH ROW EXECUTE FUNCTION prevent_dokumen_review_audit_mutation();
