-- APPMI migration 0006: reviewed identity matches and event proposals from source documents.
-- This migration stores candidates only; it does not mutate canonical umat/peristiwa rows.
CREATE TABLE IF NOT EXISTS dokumen_umat_match (
  id TEXT PRIMARY KEY,
  dokumen_id TEXT NOT NULL REFERENCES dokumen_sumber(id) ON DELETE CASCADE,
  id_umat TEXT NOT NULL REFERENCES umat(id) ON DELETE RESTRICT,
  peran TEXT NOT NULL DEFAULT 'SUBJEK',
  dasar_pencocokan TEXT NOT NULL,
  status_review TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status_review IN ('PENDING','NEEDS_CONFIRMATION','APPROVED','REJECTED')),
  catatan TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (dokumen_id,id_umat,peran)
);
CREATE INDEX IF NOT EXISTS dokumen_umat_match_review_idx ON dokumen_umat_match(status_review);
CREATE TABLE IF NOT EXISTS dokumen_peristiwa_proposal (
  id TEXT PRIMARY KEY,
  dokumen_id TEXT NOT NULL REFERENCES dokumen_sumber(id) ON DELETE CASCADE,
  id_umat TEXT NOT NULL REFERENCES umat(id) ON DELETE RESTRICT,
  id_umat_pasangan TEXT REFERENCES umat(id) ON DELETE RESTRICT,
  jenis_peristiwa TEXT NOT NULL
    CHECK (jenis_peristiwa IN ('BAPTIS','KOMUNI PERTAMA','KRISMA','PERKAWINAN GEREJANI','PERKAWINAN SIPIL')),
  tanggal DATE,
  lokasi TEXT,
  nomor_register TEXT,
  status_review TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status_review IN ('PENDING','NEEDS_CONFIRMATION','APPROVED','REJECTED')),
  catatan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS dokumen_peristiwa_proposal_review_idx ON dokumen_peristiwa_proposal(status_review);
CREATE INDEX IF NOT EXISTS dokumen_peristiwa_proposal_umat_idx ON dokumen_peristiwa_proposal(id_umat,jenis_peristiwa);
