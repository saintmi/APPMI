-- APPMI migration 0018: immutable full-text OCR batch evidence.
-- Raw machine OCR output is kept separate from structured field proposals and canonical data.
CREATE TABLE IF NOT EXISTS dokumen_ocr_runs (
  id TEXT PRIMARY KEY,
  dokumen_id TEXT NOT NULL REFERENCES dokumen_sumber(id) ON DELETE CASCADE,
  source_sha256 TEXT NOT NULL CHECK (length(source_sha256) = 64),
  engine TEXT NOT NULL,
  language TEXT NOT NULL,
  page_segmentation TEXT NOT NULL,
  raw_text TEXT,
  text_sha256 TEXT CHECK (text_sha256 IS NULL OR length(text_sha256) = 64),
  char_count INTEGER NOT NULL DEFAULT 0 CHECK (char_count >= 0),
  mean_confidence DOUBLE PRECISION CHECK (mean_confidence IS NULL OR mean_confidence BETWEEN 0 AND 100),
  ocr_status TEXT NOT NULL CHECK (ocr_status IN ('OCR_DONE','LOW_QUALITY','DUPLICATE_SOURCE','OCR_FAILED')),
  duplicate_of_dokumen_id TEXT REFERENCES dokumen_sumber(id) ON DELETE RESTRICT,
  artifact_run_id TEXT,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (dokumen_id, source_sha256, engine, language, page_segmentation)
);
CREATE INDEX IF NOT EXISTS dokumen_ocr_runs_document_idx ON dokumen_ocr_runs(dokumen_id, processed_at DESC);
CREATE INDEX IF NOT EXISTS dokumen_ocr_runs_quality_idx ON dokumen_ocr_runs(ocr_status, mean_confidence);
