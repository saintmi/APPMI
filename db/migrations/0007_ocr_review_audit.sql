-- APPMI migration 0007: immutable OCR review audit and safe review lifecycle support.
CREATE TABLE IF NOT EXISTS dokumen_review_audit (
  id BIGSERIAL PRIMARY KEY,
  dokumen_id TEXT NOT NULL REFERENCES dokumen_sumber(id) ON DELETE RESTRICT,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('DOCUMENT','FIELD','MATCH','EVENT_PROPOSAL')),
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('CORRECT','APPROVE','REJECT','NEEDS_CONFIRMATION','LINK','CONFLICT','CANONICAL_INSERT')),
  actor TEXT NOT NULL,
  before_state JSONB,
  after_state JSONB,
  note TEXT,
  request_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dokumen_review_audit_document_idx
  ON dokumen_review_audit(dokumen_id, created_at DESC);
CREATE INDEX IF NOT EXISTS dokumen_review_audit_entity_idx
  ON dokumen_review_audit(entity_type, entity_id, created_at DESC);
