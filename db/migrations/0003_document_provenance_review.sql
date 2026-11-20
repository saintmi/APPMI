-- APPMI migration 0003: document classification, provenance and human review.
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS kategori_dokumen TEXT NOT NULL DEFAULT 'LAINNYA'
  CHECK (kategori_dokumen IN ('KTP', 'KK', 'KARTU_BAPTIS', 'KOMUNI_PERTAMA', 'KRISMA', 'PERKAWINAN', 'LAINNYA'));
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS status_verifikasi TEXT NOT NULL DEFAULT 'MENUNGGU'
  CHECK (status_verifikasi IN ('MENUNGGU', 'TERVERIFIKASI', 'PERLU_REVISI'));
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS confidence_ocr DOUBLE PRECISION;
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS sumber_data TEXT NOT NULL DEFAULT 'UNGGAH'
  CHECK (sumber_data IN ('UNGGAH', 'SCAN_OCR', 'IMPOR'));
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS sha256 TEXT;
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS catatan_verifikasi TEXT;
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS diverifikasi_oleh TEXT;
ALTER TABLE lampiran ADD COLUMN IF NOT EXISTS diverifikasi_pada TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS lampiran_status_verifikasi_idx ON lampiran(status_verifikasi);
CREATE INDEX IF NOT EXISTS lampiran_kategori_dokumen_idx ON lampiran(kategori_dokumen);
