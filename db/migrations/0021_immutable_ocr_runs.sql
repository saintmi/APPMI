-- APPMI migration 0021: OCR batch evidence is append-only and cannot be removed with its source row.
ALTER TABLE dokumen_ocr_runs
  DROP CONSTRAINT IF EXISTS dokumen_ocr_runs_dokumen_id_fkey;
ALTER TABLE dokumen_ocr_runs
  ADD CONSTRAINT dokumen_ocr_runs_dokumen_id_fkey
  FOREIGN KEY (dokumen_id) REFERENCES dokumen_sumber(id) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION prevent_dokumen_ocr_runs_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'dokumen_ocr_runs is append-only';
END;
$$;
DROP TRIGGER IF EXISTS dokumen_ocr_runs_immutable ON dokumen_ocr_runs;
CREATE TRIGGER dokumen_ocr_runs_immutable
BEFORE UPDATE OR DELETE ON dokumen_ocr_runs
FOR EACH ROW EXECUTE FUNCTION prevent_dokumen_ocr_runs_mutation();
