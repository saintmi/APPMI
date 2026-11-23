-- APPMI migration 0015: allow audited admin previews before Umat/event approval.
-- Existing rows remain classified as APPROVED_EVENT; audit remains append-only.
ALTER TABLE public.source_document_access_audit
  ALTER COLUMN id_umat DROP NOT NULL,
  ALTER COLUMN id_peristiwa DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS access_context TEXT NOT NULL DEFAULT 'APPROVED_EVENT';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.source_document_access_audit'::regclass
      AND conname = 'source_document_access_audit_context_check'
  ) THEN
    ALTER TABLE public.source_document_access_audit
      ADD CONSTRAINT source_document_access_audit_context_check
      CHECK (access_context IN ('REVIEW_PREVIEW', 'APPROVED_EVENT'));
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_source_document_access_audit_context_time
  ON public.source_document_access_audit (access_context, accessed_at DESC);
