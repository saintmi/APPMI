-- APPMI migration 0012: external object integrity metadata.
-- Additive only. No file payloads or canonical records are modified.
ALTER TABLE storage_objects
  ADD COLUMN IF NOT EXISTS checksum_sha256 TEXT,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sync_status TEXT NOT NULL DEFAULT 'PENDING';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.storage_objects'::regclass
      AND conname = 'storage_objects_sync_status_check'
  ) THEN
    ALTER TABLE storage_objects
      ADD CONSTRAINT storage_objects_sync_status_check
      CHECK (sync_status IN ('PENDING', 'VERIFIED', 'MISSING', 'MISMATCH', 'FAILED'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.storage_objects'::regclass
      AND conname = 'storage_objects_checksum_sha256_check'
  ) THEN
    ALTER TABLE storage_objects
      ADD CONSTRAINT storage_objects_checksum_sha256_check
      CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[a-f0-9]{64}$');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_storage_objects_owner
  ON storage_objects (owner_type, owner_id);
CREATE INDEX IF NOT EXISTS idx_storage_objects_sync_status
  ON storage_objects (sync_status);
