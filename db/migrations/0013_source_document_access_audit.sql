-- APPMI migration 0013: immutable audit trail for opening source scans.
-- Additive only. No existing source records or objects are changed.
CREATE TABLE IF NOT EXISTS source_document_access_audit (
  id BIGSERIAL PRIMARY KEY,
  actor TEXT NOT NULL,
  dokumen_id TEXT NOT NULL,
  id_umat TEXT NOT NULL,
  id_peristiwa TEXT NOT NULL,
  accessed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_source_document_access_audit_document_time
  ON source_document_access_audit (dokumen_id, accessed_at DESC);
CREATE INDEX IF NOT EXISTS idx_source_document_access_audit_actor_time
  ON source_document_access_audit (actor, accessed_at DESC);
