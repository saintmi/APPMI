-- APPMI migration 0025: one source document may be approved for multiple people.
-- Field-level OCR application must identify the intended person when a document
-- has more than one approved person link. Canonical values remain human-gated.
DROP INDEX IF EXISTS public.dokumen_umat_match_single_approved_per_document;

-- APPMI migration 0009: atomic OCR review transitions and request idempotency.
CREATE TABLE IF NOT EXISTS dokumen_review_requests (
  request_id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('DOCUMENT','FIELD','MATCH','EVENT_PROPOSAL')),
  entity_id TEXT NOT NULL,
  response JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dokumen_review_requests_entity_idx
  ON dokumen_review_requests(entity_type, entity_id, created_at DESC);

CREATE OR REPLACE FUNCTION apply_dokumen_review(
  p_type TEXT, p_id TEXT, p_action TEXT, p_actor TEXT,
  p_value TEXT DEFAULT NULL, p_note TEXT DEFAULT NULL,
  p_request_id TEXT DEFAULT NULL, p_id_umat TEXT DEFAULT NULL,
  p_id_umat_pasangan TEXT DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  v_before JSONB;
  v_after JSONB;
  v_doc TEXT;
  v_status TEXT;
  v_column TEXT;
  v_umat TEXT;
  v_partner TEXT;
  v_current TEXT;
  v_updated JSONB;
  v_person RECORD;
  v_duplicate TEXT;
  v_event JSONB;
  v_result JSONB;
  v_action TEXT := p_action;
BEGIN
  IF p_type NOT IN ('DOCUMENT','FIELD','MATCH','EVENT_PROPOSAL')
     OR p_action NOT IN ('CORRECT','APPROVE','REJECT','NEEDS_CONFIRMATION','LINK')
     OR p_id IS NULL OR length(p_id)=0 OR p_actor IS NULL OR length(p_actor)=0 THEN
    RAISE EXCEPTION 'OCR_REVIEW_INVALID_INPUT' USING ERRCODE='22023';
  END IF;

  IF p_request_id IS NOT NULL THEN
    SELECT response INTO v_result FROM dokumen_review_requests WHERE request_id=p_request_id;
    IF FOUND THEN
      IF (SELECT entity_type FROM dokumen_review_requests WHERE request_id=p_request_id) <> p_type
         OR (SELECT entity_id FROM dokumen_review_requests WHERE request_id=p_request_id) <> p_id THEN
        RAISE EXCEPTION 'OCR_REVIEW_IDEMPOTENCY_KEY_REUSED' USING ERRCODE='23505';
      END IF;
      RETURN v_result || jsonb_build_object('replayed', true);
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_type || ':' || p_id, 0));

  IF p_type='FIELD' THEN
    SELECT to_jsonb(f), f.dokumen_id, f.review_status
      INTO v_before, v_doc, v_status
      FROM dokumen_ocr_field f WHERE f.id=p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'OCR_REVIEW_NOT_FOUND' USING ERRCODE='P0002'; END IF;
    IF v_status IN ('APPROVED','REJECTED') THEN RAISE EXCEPTION 'OCR_REVIEW_FINAL' USING ERRCODE='55000'; END IF;

    IF p_action='CORRECT' THEN
      IF p_value IS NULL OR length(p_value)>2000 THEN RAISE EXCEPTION 'OCR_REVIEW_INVALID_VALUE' USING ERRCODE='22023'; END IF;
      UPDATE dokumen_ocr_field SET normalized_value=p_value, review_status='PENDING',
        reviewed_by=p_actor, reviewed_at=now() WHERE id=p_id RETURNING to_jsonb(dokumen_ocr_field.*) INTO v_after;
      v_action := 'CORRECT';
    ELSIF p_action='APPROVE' THEN
      v_column := CASE v_before->>'field_key'
        WHEN 'nama' THEN 'nama' WHEN 'jenis_kelamin' THEN 'jenis_kelamin'
        WHEN 'tanggal_lahir' THEN 'tanggal_lahir' WHEN 'agama' THEN 'agama'
        WHEN 'alamat' THEN 'alamat' WHEN 'nik' THEN 'nik' WHEN 'tempat_lahir' THEN 'tempat_lahir'
        WHEN 'pendidikan' THEN 'pendidikan' WHEN 'pekerjaan' THEN 'pekerjaan'
        WHEN 'golongan_darah' THEN 'golongan_darah' WHEN 'status_perkawinan' THEN 'status_perkawinan'
        WHEN 'tanggal_perkawinan' THEN 'tanggal_perkawinan'
        WHEN 'status_hubungan_keluarga' THEN 'status_hubungan_keluarga'
        WHEN 'kewarganegaraan' THEN 'kewarganegaraan' WHEN 'nama_ayah' THEN 'nama_ayah'
        WHEN 'nama_ibu' THEN 'nama_ibu' ELSE NULL END;
      IF v_column IS NULL THEN RAISE EXCEPTION 'OCR_REVIEW_FIELD_UNMAPPED' USING ERRCODE='22023'; END IF;
      IF NULLIF(btrim(v_before->>'normalized_value'),'') IS NULL THEN
        RAISE EXCEPTION 'OCR_REVIEW_EMPTY_VALUE' USING ERRCODE='22023';
      END IF;
      IF p_id_umat IS NULL THEN
        SELECT id_umat INTO v_umat FROM dokumen_umat_match
          WHERE dokumen_id=v_doc AND status_review='APPROVED'
          ORDER BY reviewed_at DESC LIMIT 1;
        IF v_umat IS NULL OR (SELECT count(*) FROM dokumen_umat_match
          WHERE dokumen_id=v_doc AND status_review='APPROVED') <> 1 THEN
          RAISE EXCEPTION 'OCR_REVIEW_MATCH_REQUIRED' USING ERRCODE='23514';
        END IF;
      ELSE
        v_umat := p_id_umat;
        IF NOT EXISTS (SELECT 1 FROM dokumen_umat_match
          WHERE dokumen_id=v_doc AND id_umat=v_umat AND status_review='APPROVED') THEN
          RAISE EXCEPTION 'OCR_REVIEW_MATCH_REQUIRED' USING ERRCODE='23514';
        END IF;
      END IF;
      PERFORM 1 FROM umat WHERE id=v_umat FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'OCR_REVIEW_UMAT_NOT_FOUND' USING ERRCODE='23503'; END IF;
      EXECUTE format('SELECT %I::text FROM umat WHERE id=$1',v_column) INTO v_current USING v_umat;
      IF NULLIF(btrim(v_current),'') IS NOT NULL THEN
        IF btrim(v_current)=btrim(v_before->>'normalized_value') THEN
          UPDATE dokumen_ocr_field SET review_status='APPROVED', reviewed_by=p_actor, reviewed_at=now()
            WHERE id=p_id RETURNING to_jsonb(dokumen_ocr_field.*) INTO v_after;
          v_action := 'APPROVE';
          p_note := COALESCE(p_note,'Nilai identik; canonical tidak diubah');
        ELSE
          UPDATE dokumen_ocr_field SET review_status='NEEDS_CONFIRMATION', reviewed_by=p_actor, reviewed_at=now()
            WHERE id=p_id RETURNING to_jsonb(dokumen_ocr_field.*) INTO v_after;
          v_action := 'CONFLICT';
          p_note := COALESCE(p_note,'Canonical berisi nilai berbeda; nilai canonical dipertahankan');
        END IF;
      ELSE
        EXECUTE format('UPDATE umat SET %I=$1, updated_at=now() WHERE id=$2 AND (%I IS NULL OR btrim(%I)='''') RETURNING to_jsonb(umat.*)',v_column,v_column,v_column)
          INTO v_updated USING (v_before->>'normalized_value'),v_umat;
        IF v_updated IS NULL THEN RAISE EXCEPTION 'OCR_REVIEW_CANONICAL_RACE' USING ERRCODE='40001'; END IF;
        UPDATE dokumen_ocr_field SET review_status='APPROVED', reviewed_by=p_actor, reviewed_at=now()
          WHERE id=p_id RETURNING to_jsonb(dokumen_ocr_field.*) INTO v_after;
        v_action := 'CANONICAL_INSERT';
        p_note := COALESCE(p_note,'Canonical field kosong; nilai OCR disetujui');
      END IF;
    ELSIF p_action IN ('REJECT','NEEDS_CONFIRMATION') THEN
      UPDATE dokumen_ocr_field SET review_status=CASE WHEN p_action='REJECT' THEN 'REJECTED' ELSE 'NEEDS_CONFIRMATION' END,
        reviewed_by=p_actor, reviewed_at=now() WHERE id=p_id RETURNING to_jsonb(dokumen_ocr_field.*) INTO v_after;
    ELSE
      RAISE EXCEPTION 'OCR_REVIEW_ACTION_UNSUPPORTED' USING ERRCODE='22023';
    END IF;

  ELSIF p_type='MATCH' THEN
    SELECT to_jsonb(m),m.dokumen_id,m.status_review INTO v_before,v_doc,v_status
      FROM dokumen_umat_match m WHERE m.id=p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'OCR_REVIEW_NOT_FOUND' USING ERRCODE='P0002'; END IF;
    IF v_status IN ('APPROVED','REJECTED') THEN RAISE EXCEPTION 'OCR_REVIEW_FINAL' USING ERRCODE='55000'; END IF;
    IF p_action IN ('LINK','APPROVE') THEN
      IF p_id_umat IS NULL OR NOT EXISTS(SELECT 1 FROM umat WHERE id=p_id_umat) THEN
        RAISE EXCEPTION 'OCR_REVIEW_UMAT_NOT_FOUND' USING ERRCODE='23503';
      END IF;
      UPDATE dokumen_umat_match SET id_umat=p_id_umat,status_review='APPROVED',
        reviewed_by=p_actor,reviewed_at=now() WHERE id=p_id RETURNING to_jsonb(dokumen_umat_match.*) INTO v_after;
      v_action := 'LINK';
    ELSIF p_action IN ('REJECT','NEEDS_CONFIRMATION') THEN
      UPDATE dokumen_umat_match SET status_review=CASE WHEN p_action='REJECT' THEN 'REJECTED' ELSE 'NEEDS_CONFIRMATION' END,
        reviewed_by=p_actor,reviewed_at=now() WHERE id=p_id RETURNING to_jsonb(dokumen_umat_match.*) INTO v_after;
    ELSE RAISE EXCEPTION 'OCR_REVIEW_ACTION_UNSUPPORTED' USING ERRCODE='22023';
    END IF;

  ELSIF p_type='EVENT_PROPOSAL' THEN
    SELECT to_jsonb(p),p.dokumen_id,p.status_review INTO v_before,v_doc,v_status
      FROM dokumen_peristiwa_proposal p WHERE p.id=p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'OCR_REVIEW_NOT_FOUND' USING ERRCODE='P0002'; END IF;
    IF v_status IN ('APPROVED','REJECTED') THEN RAISE EXCEPTION 'OCR_REVIEW_FINAL' USING ERRCODE='55000'; END IF;
    IF p_action='APPROVE' THEN
      v_umat := COALESCE(p_id_umat,v_before->>'id_umat');
      v_partner := COALESCE(p_id_umat_pasangan,v_before->>'id_umat_pasangan');
      SELECT id,nama,jenis_kelamin,tanggal_lahir,kub INTO v_person FROM umat WHERE id=v_umat FOR UPDATE;
      IF NOT FOUND OR (v_partner IS NOT NULL AND (v_partner=v_umat OR NOT EXISTS(SELECT 1 FROM umat WHERE id=v_partner))) THEN
        RAISE EXCEPTION 'OCR_REVIEW_EVENT_PEOPLE_INVALID' USING ERRCODE='23503';
      END IF;
      IF (v_before->>'tanggal') IS NULL THEN
        UPDATE dokumen_peristiwa_proposal SET status_review='NEEDS_CONFIRMATION',reviewed_by=p_actor,reviewed_at=now(),
          catatan=concat_ws(' | ',NULLIF(catatan,''),'Tanggal peristiwa wajib diverifikasi')
          WHERE id=p_id RETURNING to_jsonb(dokumen_peristiwa_proposal.*) INTO v_after;
        v_action := 'NEEDS_CONFIRMATION';
        p_note := 'Tanggal peristiwa belum tersedia';
      ELSE
        SELECT id INTO v_duplicate FROM peristiwa WHERE id_umat=v_umat AND jenis=v_before->>'jenis_peristiwa'
          AND tanggal IN ((v_before->>'tanggal'),to_char((v_before->>'tanggal')::date,'DD/MM/YYYY')) LIMIT 1;
        IF v_duplicate IS NOT NULL THEN
          UPDATE dokumen_peristiwa_proposal SET status_review='APPROVED',reviewed_by=p_actor,reviewed_at=now(),
            id_umat=v_umat,id_umat_pasangan=v_partner WHERE id=p_id
            RETURNING to_jsonb(dokumen_peristiwa_proposal.*) INTO v_after;
          p_note := COALESCE(p_note,'Event canonical sudah ada; tidak dibuat duplikat');
        ELSE
          INSERT INTO peristiwa(id,jenis,id_umat,id_umat_pasangan,nama,lingkungan,jenis_kelamin,tanggal_lahir,tanggal,keterangan,updated_at)
          VALUES ('OCR-'||p_id,v_before->>'jenis_peristiwa',v_umat,v_partner,v_person.nama,COALESCE(v_person.kub,''),
            COALESCE(v_person.jenis_kelamin,''),COALESCE(v_person.tanggal_lahir,''),v_before->>'tanggal',
            concat_ws(' · ',NULLIF(v_before->>'lokasi',''),NULLIF(v_before->>'nomor_register','')),now())
          RETURNING to_jsonb(peristiwa.*) INTO v_event;
          UPDATE dokumen_peristiwa_proposal SET status_review='APPROVED',reviewed_by=p_actor,reviewed_at=now(),
            id_umat=v_umat,id_umat_pasangan=v_partner WHERE id=p_id
            RETURNING to_jsonb(dokumen_peristiwa_proposal.*) INTO v_after;
          p_note := COALESCE(p_note,'Event canonical dibuat dari proposal yang disetujui');
        END IF;
      END IF;
      v_action := CASE WHEN v_action='NEEDS_CONFIRMATION' THEN v_action
        WHEN v_event IS NOT NULL THEN 'CANONICAL_INSERT' ELSE 'APPROVE' END;
    ELSIF p_action='LINK' THEN
      IF p_id_umat IS NULL OR NOT EXISTS(SELECT 1 FROM umat WHERE id=p_id_umat) THEN
        RAISE EXCEPTION 'OCR_REVIEW_UMAT_NOT_FOUND' USING ERRCODE='23503';
      END IF;
      UPDATE dokumen_peristiwa_proposal SET id_umat=p_id_umat,id_umat_pasangan=p_id_umat_pasangan,
        status_review='NEEDS_CONFIRMATION',reviewed_by=p_actor,reviewed_at=now() WHERE id=p_id
        RETURNING to_jsonb(dokumen_peristiwa_proposal.*) INTO v_after;
    ELSIF p_action IN ('REJECT','NEEDS_CONFIRMATION') THEN
      UPDATE dokumen_peristiwa_proposal SET status_review=CASE WHEN p_action='REJECT' THEN 'REJECTED' ELSE 'NEEDS_CONFIRMATION' END,
        reviewed_by=p_actor,reviewed_at=now() WHERE id=p_id RETURNING to_jsonb(dokumen_peristiwa_proposal.*) INTO v_after;
    ELSE RAISE EXCEPTION 'OCR_REVIEW_ACTION_UNSUPPORTED' USING ERRCODE='22023';
    END IF;

  ELSE
    SELECT to_jsonb(d),d.id,d.review_status INTO v_before,v_doc,v_status
      FROM dokumen_sumber d WHERE d.id=p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'OCR_REVIEW_NOT_FOUND' USING ERRCODE='P0002'; END IF;
    IF v_status IN ('APPROVED','REJECTED') THEN RAISE EXCEPTION 'OCR_REVIEW_FINAL' USING ERRCODE='55000'; END IF;
    IF p_action NOT IN ('APPROVE','REJECT','NEEDS_CONFIRMATION') THEN RAISE EXCEPTION 'OCR_REVIEW_ACTION_UNSUPPORTED' USING ERRCODE='22023'; END IF;
    UPDATE dokumen_sumber SET review_status=CASE WHEN p_action='APPROVE' THEN 'APPROVED' WHEN p_action='REJECT' THEN 'REJECTED' ELSE 'NEEDS_CONFIRMATION' END,
      updated_at=now(),notes=CASE WHEN p_note IS NULL THEN notes ELSE concat_ws(' | ',NULLIF(notes,''),p_note) END
      WHERE id=p_id RETURNING to_jsonb(dokumen_sumber.*) INTO v_after;
  END IF;

  INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
    VALUES (v_doc,p_type,p_id,v_action,p_actor,v_before,
      CASE WHEN v_event IS NULL THEN v_after ELSE jsonb_build_object('proposal',v_after,'event',v_event) END,
      p_note,p_request_id);
  v_result := jsonb_build_object('item',v_after,'canonicalChanged',v_event IS NOT NULL OR v_action='CANONICAL_INSERT',
    'conflict',v_action='CONFLICT','action',v_action);
  IF p_request_id IS NOT NULL THEN
    INSERT INTO dokumen_review_requests(request_id,entity_type,entity_id,response)
      VALUES (p_request_id,p_type,p_id,v_result);
  END IF;
  RETURN v_result;
END;
$$;
