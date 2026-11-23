-- APPMI migration 0019: prevent whitespace-only OCR output from carrying a misleading confidence score.
CREATE OR REPLACE FUNCTION normalize_empty_dokumen_ocr_confidence()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.raw_text IS NOT NULL AND btrim(NEW.raw_text) = '' THEN
    NEW.mean_confidence := 0;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER dokumen_ocr_empty_text_confidence_guard
BEFORE INSERT OR UPDATE OF raw_text, mean_confidence ON dokumen_ocr_runs
FOR EACH ROW
EXECUTE FUNCTION normalize_empty_dokumen_ocr_confidence();
UPDATE dokumen_ocr_runs
SET mean_confidence = 0
WHERE raw_text IS NOT NULL AND btrim(raw_text) = '' AND mean_confidence <> 0;
