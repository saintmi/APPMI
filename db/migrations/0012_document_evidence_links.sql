-- APPMI migration 0012: explicit, auditable source-document evidence links.
-- A source document is visible from a Umat/event only after an operator explicitly links it.
CREATE TABLE IF NOT EXISTS dokumen_bukti_link (
  id TEXT PRIMARY KEY,
  dokumen_id TEXT NOT NULL REFERENCES dokumen_sumber(id) ON DELETE RESTRICT,
  id_umat TEXT NOT NULL REFERENCES umat(id) ON DELETE RESTRICT,
  id_peristiwa TEXT NOT NULL REFERENCES peristiwa(id) ON DELETE RESTRICT,
  storage_object_id TEXT NOT NULL REFERENCES storage_objects(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'APPROVED'
    CHECK (status IN ('APPROVED','REVOKED')),
  linked_by TEXT NOT NULL,
  linked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_by TEXT,
  revoked_at TIMESTAMPTZ,
  UNIQUE (dokumen_id, id_umat, id_peristiwa, storage_object_id)
);
CREATE INDEX IF NOT EXISTS dokumen_bukti_link_umat_event_idx
  ON dokumen_bukti_link(id_umat, id_peristiwa, status);
CREATE INDEX IF NOT EXISTS dokumen_bukti_link_document_idx
  ON dokumen_bukti_link(dokumen_id, status);
