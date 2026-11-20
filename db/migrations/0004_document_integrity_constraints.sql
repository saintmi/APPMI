-- APPMI migration 0004: enforce document review metadata integrity.
ALTER TABLE lampiran ADD CONSTRAINT lampiran_confidence_ocr_range
  CHECK (confidence_ocr IS NULL OR confidence_ocr BETWEEN 0 AND 100);
ALTER TABLE lampiran ADD CONSTRAINT lampiran_sha256_format
  CHECK (sha256 IS NULL OR sha256 ~ '^[a-f0-9]{64}$');
ALTER TABLE lampiran ADD CONSTRAINT lampiran_verified_has_reviewer
  CHECK (status_verifikasi <> 'TERVERIFIKASI' OR (diverifikasi_oleh IS NOT NULL AND diverifikasi_pada IS NOT NULL));
