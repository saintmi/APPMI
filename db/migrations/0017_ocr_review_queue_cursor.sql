-- APPMI migration 0017: stable cursor pagination for the full OCR review queue.
CREATE INDEX IF NOT EXISTS dokumen_sumber_review_cursor_idx
  ON public.dokumen_sumber (created_at DESC, id DESC);
