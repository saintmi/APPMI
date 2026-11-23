-- APPMI migration 0016: serialize approval cardinality and OCR event identity at the database boundary.
-- These partial unique indexes are additive; current Development audit found no conflicting rows.
CREATE UNIQUE INDEX IF NOT EXISTS dokumen_umat_match_single_approved_per_document
  ON public.dokumen_umat_match (dokumen_id)
  WHERE status_review = 'APPROVED';

CREATE UNIQUE INDEX IF NOT EXISTS peristiwa_ocr_identity_unique
  ON public.peristiwa (
    jenis,
    (LEAST(id_umat, COALESCE(id_umat_pasangan, id_umat))),
    (GREATEST(id_umat, COALESCE(id_umat_pasangan, id_umat))),
    (CASE
      WHEN tanggal ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN tanggal
      WHEN tanggal ~ '^[0-9]{2}/[0-9]{2}/[0-9]{4}$'
        THEN substring(tanggal FROM 7 FOR 4) || '-' || substring(tanggal FROM 4 FOR 2) || '-' || substring(tanggal FROM 1 FOR 2)
      ELSE tanggal
    END)
  )
  WHERE id LIKE 'OCR-%' AND tanggal IS NOT NULL;
