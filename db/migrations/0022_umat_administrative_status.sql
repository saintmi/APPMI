-- APPMI migration 0022: separate administrative status from event-derived status.
-- Existing canonical Umat status values are intentionally not rewritten.
CREATE TABLE IF NOT EXISTS umat_status_administratif (
  id_umat TEXT PRIMARY KEY REFERENCES umat(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('AKTIF','NONAKTIF')),
  kategori_alasan TEXT NOT NULL CHECK (length(btrim(kategori_alasan)) BETWEEN 2 AND 80),
  alasan TEXT NOT NULL CHECK (length(btrim(alasan)) BETWEEN 2 AND 1000),
  tanggal_efektif DATE NOT NULL,
  updated_by TEXT NOT NULL CHECK (length(btrim(updated_by)) BETWEEN 1 AND 160),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS umat_status_administratif_history (
  id BIGSERIAL PRIMARY KEY,
  id_umat TEXT NOT NULL REFERENCES umat(id) ON DELETE RESTRICT,
  request_id TEXT NOT NULL UNIQUE,
  actor TEXT NOT NULL,
  aksi TEXT NOT NULL CHECK (aksi IN ('SET','CHANGE')),
  sebelum JSONB,
  sesudah JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS umat_status_administratif_history_umat_idx
  ON umat_status_administratif_history(id_umat, created_at DESC, id DESC);

CREATE OR REPLACE FUNCTION prevent_umat_admin_status_history_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'UMAT_ADMIN_STATUS_HISTORY_IMMUTABLE' USING ERRCODE = '55000';
END;
$$;
DROP TRIGGER IF EXISTS umat_admin_status_history_immutable ON umat_status_administratif_history;
CREATE TRIGGER umat_admin_status_history_immutable
  BEFORE UPDATE OR DELETE ON umat_status_administratif_history
  FOR EACH ROW EXECUTE FUNCTION prevent_umat_admin_status_history_mutation();

CREATE OR REPLACE FUNCTION apply_umat_admin_status(
  p_id_umat TEXT,
  p_status TEXT,
  p_kategori_alasan TEXT,
  p_alasan TEXT,
  p_tanggal_efektif DATE,
  p_actor TEXT,
  p_request_id TEXT
) RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  v_before JSONB;
  v_after JSONB;
  v_action TEXT;
  v_existing RECORD;
  v_row umat_status_administratif%ROWTYPE;
BEGIN
  IF p_status NOT IN ('AKTIF','NONAKTIF')
     OR p_id_umat IS NULL OR length(btrim(p_id_umat)) = 0
     OR p_kategori_alasan IS NULL OR length(btrim(p_kategori_alasan)) NOT BETWEEN 2 AND 80
     OR p_alasan IS NULL OR length(btrim(p_alasan)) NOT BETWEEN 2 AND 1000
     OR p_actor IS NULL OR length(btrim(p_actor)) NOT BETWEEN 1 AND 160
     OR p_request_id IS NULL OR length(btrim(p_request_id)) NOT BETWEEN 8 AND 128
     OR p_tanggal_efektif IS NULL THEN
    RAISE EXCEPTION 'INVALID_UMAT_ADMIN_STATUS' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM umat WHERE id=p_id_umat FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'UMAT_NOT_FOUND' USING ERRCODE = 'P0002'; END IF;

  SELECT id_umat,actor,sesudah INTO v_existing
  FROM umat_status_administratif_history WHERE request_id=p_request_id;
  IF FOUND THEN
    IF v_existing.id_umat <> p_id_umat OR v_existing.actor <> p_actor OR
       v_existing.sesudah->>'status' <> p_status OR
       v_existing.sesudah->>'kategori_alasan' <> btrim(p_kategori_alasan) OR
       v_existing.sesudah->>'alasan' <> btrim(p_alasan) OR
       v_existing.sesudah->>'tanggal_efektif' <> p_tanggal_efektif::text THEN
      RAISE EXCEPTION 'IDEMPOTENCY_KEY_REUSED' USING ERRCODE = '23505';
    END IF;
    RETURN jsonb_build_object('ok',true,'idempotent',true,'after',v_existing.sesudah);
  END IF;

  SELECT jsonb_build_object(
    'status',status,'kategori_alasan',kategori_alasan,'alasan',alasan,
    'tanggal_efektif',tanggal_efektif,'updated_by',updated_by,'updated_at',updated_at
  ) INTO v_before
  FROM umat_status_administratif WHERE id_umat=p_id_umat FOR UPDATE;

  INSERT INTO umat_status_administratif
    (id_umat,status,kategori_alasan,alasan,tanggal_efektif,updated_by,updated_at)
  VALUES
    (p_id_umat,p_status,btrim(p_kategori_alasan),btrim(p_alasan),p_tanggal_efektif,btrim(p_actor),now())
  ON CONFLICT (id_umat) DO UPDATE SET
    status=EXCLUDED.status,kategori_alasan=EXCLUDED.kategori_alasan,
    alasan=EXCLUDED.alasan,tanggal_efektif=EXCLUDED.tanggal_efektif,
    updated_by=EXCLUDED.updated_by,updated_at=now()
  RETURNING * INTO v_row;

  v_after := jsonb_build_object(
    'status',v_row.status,'kategori_alasan',v_row.kategori_alasan,'alasan',v_row.alasan,
    'tanggal_efektif',v_row.tanggal_efektif,'updated_by',v_row.updated_by,'updated_at',v_row.updated_at
  );
  v_action := CASE WHEN v_before IS NULL THEN 'SET' ELSE 'CHANGE' END;
  INSERT INTO umat_status_administratif_history
    (id_umat,request_id,actor,aksi,sebelum,sesudah)
  VALUES (p_id_umat,p_request_id,btrim(p_actor),v_action,v_before,v_after);

  RETURN jsonb_build_object('ok',true,'idempotent',false,'before',v_before,'after',v_after);
END;
$$;
