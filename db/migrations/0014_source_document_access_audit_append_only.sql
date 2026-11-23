-- APPMI migration 0014: enforce append-only source document access audit.
-- Additive security hardening. Existing audit rows are not modified.
CREATE OR REPLACE FUNCTION public.reject_source_document_access_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'source_document_access_audit is append-only';
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'source_document_access_audit_no_update_delete'
      AND tgrelid = 'public.source_document_access_audit'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER source_document_access_audit_no_update_delete
      BEFORE UPDATE OR DELETE ON public.source_document_access_audit
      FOR EACH ROW EXECUTE FUNCTION public.reject_source_document_access_audit_mutation();
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'source_document_access_audit_no_truncate'
      AND tgrelid = 'public.source_document_access_audit'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER source_document_access_audit_no_truncate
      BEFORE TRUNCATE ON public.source_document_access_audit
      FOR EACH STATEMENT EXECUTE FUNCTION public.reject_source_document_access_audit_mutation();
  END IF;
END;
$$;
