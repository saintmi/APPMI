-- APPMI migration 0020: server-side gate for OCR review decisions.
-- UI locks are not a security boundary; the audit insert runs in the same transaction
-- as canonical changes, so raising here rolls the entire review operation back.
CREATE OR REPLACE FUNCTION require_verified_source_scan_for_ocr_review()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.action IN ('APPROVE','REJECT','LINK','CORRECT','CANONICAL_INSERT','CONFLICT')
     AND NOT EXISTS (
       SELECT 1 FROM storage_objects so
       WHERE so.owner_type = 'dokumen_sumber'
         AND so.owner_id = NEW.dokumen_id
         AND so.sync_status = 'VERIFIED'
     ) THEN
    RAISE EXCEPTION 'OCR_REVIEW_SOURCE_NOT_VERIFIED'
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER dokumen_review_requires_verified_scan
BEFORE INSERT ON dokumen_review_audit
FOR EACH ROW
EXECUTE FUNCTION require_verified_source_scan_for_ocr_review();
