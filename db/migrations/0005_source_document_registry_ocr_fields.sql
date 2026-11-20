-- APPMI migration 0005: source document registry and field-level OCR proposals.
-- OCR proposals remain non-canonical until reviewed and approved.
CREATE TABLE IF NOT EXISTS dokumen_sumber (
  id TEXT PRIMARY KEY,
  source_path TEXT NOT NULL UNIQUE,
  source_file_sha TEXT NOT NULL,
  kub TEXT NOT NULL,
  kategori_folder TEXT NOT NULL,
  kategori_terbaca TEXT,
  status_pipeline TEXT NOT NULL DEFAULT 'DISCOVERED'
    CHECK (status_pipeline IN ('DISCOVERED','READY_FOR_OCR','OCR_IN_PROGRESS','OCR_DONE','LOW_QUALITY','CATEGORY_MISMATCH','DUPLICATE_SOURCE','NEEDS_REVIEW','APPROVED','REJECTED','LINKED_TO_CANONICAL','CONFLICT','FAILED')),
  mime_type TEXT,
  file_size_bytes BIGINT,
  ocr_method TEXT,
  ocr_completed_at TIMESTAMPTZ,
  review_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (review_status IN ('PENDING','APPROVED','REJECTED','NEEDS_CONFIRMATION')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dokumen_sumber_kub_status_idx ON dokumen_sumber(kub, status_pipeline);
CREATE INDEX IF NOT EXISTS dokumen_sumber_category_idx ON dokumen_sumber(kategori_terbaca);
CREATE TABLE IF NOT EXISTS dokumen_ocr_field (
  id TEXT PRIMARY KEY,
  dokumen_id TEXT NOT NULL REFERENCES dokumen_sumber(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  raw_value TEXT,
  normalized_value TEXT,
  confidence_percent DOUBLE PRECISION CHECK (confidence_percent IS NULL OR confidence_percent BETWEEN 0 AND 100),
  page_number INTEGER,
  source_region TEXT,
  review_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (review_status IN ('PENDING','APPROVED','REJECTED','NEEDS_CONFIRMATION')),
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (dokumen_id, field_key)
);
CREATE INDEX IF NOT EXISTS dokumen_ocr_field_review_idx ON dokumen_ocr_field(review_status);
