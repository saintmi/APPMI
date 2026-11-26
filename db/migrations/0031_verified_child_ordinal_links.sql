-- APPMI migration 0031: link child documents using an explicit child ordinal and exact KK head name.
-- The KK head name must be an exact filename prefix with a delimiter, KUB must match,
-- private storage must be VERIFIED, and the child must be the unique ordinal by valid/unique DOB.
-- Files without an ordinal are linked only when the KK has exactly one child.
-- Any document with a pre-existing link to a different Umat is excluded.
-- Canonical Umat/KK values are never modified.

WITH children_raw AS (
  SELECT u.id, u.id_kk, u.kub, u.nama, u.tanggal_lahir,
    count(*) OVER (PARTITION BY u.id_kk) AS child_count,
    count(*) FILTER (WHERE u.tanggal_lahir !~ '^[0-9]{2}/[0-9]{2}/[0-9]{4}$')
      OVER (PARTITION BY u.id_kk) AS invalid_date_count,
    count(*) OVER (PARTITION BY u.id_kk, u.tanggal_lahir) AS same_date_count
  FROM umat u
  WHERE u.status_hubungan_keluarga = 'ANAK'
), children AS (
  SELECT *,
    row_number() OVER (PARTITION BY id_kk ORDER BY to_date(tanggal_lahir, 'DD/MM/YYYY'), id) AS child_order
  FROM children_raw
  WHERE invalid_date_count = 0 AND same_date_count = 1
), docs AS (
  SELECT d.id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) <> 'KK'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk,
    CASE
      WHEN d.filename ~ 'ANAK PERTAMA' THEN 1
      WHEN d.filename ~ 'ANAK KEDUA' THEN 2
      WHEN d.filename ~ 'ANAK KETIGA' THEN 3
      WHEN d.filename ~ 'ANAK KEEMPAT' THEN 4
      ELSE NULL
    END AS target_order
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE d.filename ~ 'ANAK'
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_candidates
  FROM family_candidates
), people AS (
  SELECT f.id AS dokumen_id, f.source_path, f.kub, f.id_kk, c.id AS id_umat, c.nama,
         f.target_order, c.child_order
  FROM unique_families f
  JOIN children c ON c.id_kk = f.id_kk
  WHERE f.family_candidates = 1
    AND ((f.target_order IS NOT NULL AND c.child_order = f.target_order)
      OR (f.target_order IS NULL AND c.child_count = 1))
), conflicts AS (
  SELECT DISTINCT p.dokumen_id
  FROM people p
  WHERE EXISTS (
    SELECT 1 FROM dokumen_umat_match m
    WHERE m.dokumen_id = p.dokumen_id
      AND NOT EXISTS (
        SELECT 1 FROM people p2
        WHERE p2.dokumen_id = m.dokumen_id AND p2.id_umat = m.id_umat
      )
  )
), safe_people AS (
  SELECT p.* FROM people p
  WHERE NOT EXISTS (SELECT 1 FROM conflicts c WHERE c.dokumen_id = p.dokumen_id)
)
SELECT 1 / CASE WHEN count(DISTINCT dokumen_id) = 101 AND count(*) = 101 THEN 1 ELSE 0 END AS preflight
FROM safe_people;

WITH children_raw AS (
  SELECT u.id, u.id_kk, u.kub, u.nama, u.tanggal_lahir,
    count(*) OVER (PARTITION BY u.id_kk) AS child_count,
    count(*) FILTER (WHERE u.tanggal_lahir !~ '^[0-9]{2}/[0-9]{2}/[0-9]{4}$')
      OVER (PARTITION BY u.id_kk) AS invalid_date_count,
    count(*) OVER (PARTITION BY u.id_kk, u.tanggal_lahir) AS same_date_count
  FROM umat u
  WHERE u.status_hubungan_keluarga = 'ANAK'
), children AS (
  SELECT *,
    row_number() OVER (PARTITION BY id_kk ORDER BY to_date(tanggal_lahir, 'DD/MM/YYYY'), id) AS child_order
  FROM children_raw
  WHERE invalid_date_count = 0 AND same_date_count = 1
), docs AS (
  SELECT d.id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) <> 'KK'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk,
    CASE
      WHEN d.filename ~ 'ANAK PERTAMA' THEN 1
      WHEN d.filename ~ 'ANAK KEDUA' THEN 2
      WHEN d.filename ~ 'ANAK KETIGA' THEN 3
      WHEN d.filename ~ 'ANAK KEEMPAT' THEN 4
      ELSE NULL
    END AS target_order
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE d.filename ~ 'ANAK'
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_candidates
  FROM family_candidates
), people AS (
  SELECT f.id AS dokumen_id, f.source_path, f.kub, f.id_kk, c.id AS id_umat, c.nama,
         f.target_order, c.child_order
  FROM unique_families f
  JOIN children c ON c.id_kk = f.id_kk
  WHERE f.family_candidates = 1
    AND ((f.target_order IS NOT NULL AND c.child_order = f.target_order)
      OR (f.target_order IS NULL AND c.child_count = 1))
), conflicts AS (
  SELECT DISTINCT p.dokumen_id
  FROM people p
  WHERE EXISTS (
    SELECT 1 FROM dokumen_umat_match m
    WHERE m.dokumen_id = p.dokumen_id
      AND NOT EXISTS (
        SELECT 1 FROM people p2
        WHERE p2.dokumen_id = m.dokumen_id AND p2.id_umat = m.id_umat
      )
  )
), safe_people AS (
  SELECT p.* FROM people p
  WHERE NOT EXISTS (SELECT 1 FROM conflicts c WHERE c.dokumen_id = p.dokumen_id)
),
existing AS MATERIALIZED (
  SELECT m.id, m.dokumen_id, m.id_umat, to_jsonb(m) AS before_state
  FROM dokumen_umat_match m
  JOIN safe_people p ON p.dokumen_id = m.dokumen_id AND p.id_umat = m.id_umat
  WHERE m.status_review <> 'APPROVED'
),
updated AS (
  UPDATE dokumen_umat_match m
  SET status_review = 'APPROVED',
      dasar_pencocokan = 'CHILD_ORDINAL_EXACT_FAMILY_MATCH',
      catatan = concat_ws(' | ', NULLIF(m.catatan, ''), 'Subjek anak ditentukan dari label urutan pada nama file dan urutan tanggal lahir yang valid serta unik dalam KK.'),
      reviewed_by = 'system:verified_child_ordinal_linker',
      reviewed_at = now()
  FROM existing e
  WHERE m.id = e.id
  RETURNING m.id, m.dokumen_id, m.id_umat, m.peran, to_jsonb(m) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.dokumen_id, 'MATCH', u.id, 'APPROVE', 'system:verified_child_ordinal_linker', e.before_state, u.after_state,
       'Relasi scan anak disahkan melalui urutan anak eksplisit dan tanggal lahir canonical yang valid serta unik.',
       'verified-child-match-' || u.id
FROM updated u JOIN existing e ON e.id = u.id;

WITH children_raw AS (
  SELECT u.id, u.id_kk, u.kub, u.nama, u.tanggal_lahir,
    count(*) OVER (PARTITION BY u.id_kk) AS child_count,
    count(*) FILTER (WHERE u.tanggal_lahir !~ '^[0-9]{2}/[0-9]{2}/[0-9]{4}$')
      OVER (PARTITION BY u.id_kk) AS invalid_date_count,
    count(*) OVER (PARTITION BY u.id_kk, u.tanggal_lahir) AS same_date_count
  FROM umat u
  WHERE u.status_hubungan_keluarga = 'ANAK'
), children AS (
  SELECT *,
    row_number() OVER (PARTITION BY id_kk ORDER BY to_date(tanggal_lahir, 'DD/MM/YYYY'), id) AS child_order
  FROM children_raw
  WHERE invalid_date_count = 0 AND same_date_count = 1
), docs AS (
  SELECT d.id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) <> 'KK'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk,
    CASE
      WHEN d.filename ~ 'ANAK PERTAMA' THEN 1
      WHEN d.filename ~ 'ANAK KEDUA' THEN 2
      WHEN d.filename ~ 'ANAK KETIGA' THEN 3
      WHEN d.filename ~ 'ANAK KEEMPAT' THEN 4
      ELSE NULL
    END AS target_order
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE d.filename ~ 'ANAK'
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_candidates
  FROM family_candidates
), people AS (
  SELECT f.id AS dokumen_id, f.source_path, f.kub, f.id_kk, c.id AS id_umat, c.nama,
         f.target_order, c.child_order
  FROM unique_families f
  JOIN children c ON c.id_kk = f.id_kk
  WHERE f.family_candidates = 1
    AND ((f.target_order IS NOT NULL AND c.child_order = f.target_order)
      OR (f.target_order IS NULL AND c.child_count = 1))
), conflicts AS (
  SELECT DISTINCT p.dokumen_id
  FROM people p
  WHERE EXISTS (
    SELECT 1 FROM dokumen_umat_match m
    WHERE m.dokumen_id = p.dokumen_id
      AND NOT EXISTS (
        SELECT 1 FROM people p2
        WHERE p2.dokumen_id = m.dokumen_id AND p2.id_umat = m.id_umat
      )
  )
), safe_people AS (
  SELECT p.* FROM people p
  WHERE NOT EXISTS (SELECT 1 FROM conflicts c WHERE c.dokumen_id = p.dokumen_id)
),
inserted AS (
  INSERT INTO dokumen_umat_match
    (id, dokumen_id, id_umat, peran, dasar_pencocokan, status_review, catatan, reviewed_by, reviewed_at, created_at)
  SELECT gen_random_uuid()::text, p.dokumen_id, p.id_umat, 'SUBJEK', 'CHILD_ORDINAL_EXACT_FAMILY_MATCH', 'APPROVED',
         'Subjek anak ditentukan dari label urutan pada nama file dan urutan tanggal lahir yang valid serta unik dalam KK.',
         'system:verified_child_ordinal_linker', now(), now()
  FROM safe_people p
  WHERE NOT EXISTS (
    SELECT 1 FROM dokumen_umat_match m
    WHERE m.dokumen_id = p.dokumen_id AND m.id_umat = p.id_umat
  )
  ON CONFLICT (dokumen_id, id_umat, peran) DO NOTHING
  RETURNING id, dokumen_id, id_umat, peran
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT i.dokumen_id, 'MATCH', i.id, 'APPROVE', 'system:verified_child_ordinal_linker', NULL, to_jsonb(i),
       'Relasi scan anak dibuat dari urutan anak eksplisit dan tanggal lahir canonical yang valid serta unik.',
       'verified-child-match-' || i.id
FROM inserted i;

WITH children_raw AS (
  SELECT u.id, u.id_kk, u.kub, u.nama, u.tanggal_lahir,
    count(*) OVER (PARTITION BY u.id_kk) AS child_count,
    count(*) FILTER (WHERE u.tanggal_lahir !~ '^[0-9]{2}/[0-9]{2}/[0-9]{4}$')
      OVER (PARTITION BY u.id_kk) AS invalid_date_count,
    count(*) OVER (PARTITION BY u.id_kk, u.tanggal_lahir) AS same_date_count
  FROM umat u
  WHERE u.status_hubungan_keluarga = 'ANAK'
), children AS (
  SELECT *,
    row_number() OVER (PARTITION BY id_kk ORDER BY to_date(tanggal_lahir, 'DD/MM/YYYY'), id) AS child_order
  FROM children_raw
  WHERE invalid_date_count = 0 AND same_date_count = 1
), docs AS (
  SELECT d.id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) <> 'KK'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk,
    CASE
      WHEN d.filename ~ 'ANAK PERTAMA' THEN 1
      WHEN d.filename ~ 'ANAK KEDUA' THEN 2
      WHEN d.filename ~ 'ANAK KETIGA' THEN 3
      WHEN d.filename ~ 'ANAK KEEMPAT' THEN 4
      ELSE NULL
    END AS target_order
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE d.filename ~ 'ANAK'
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_candidates
  FROM family_candidates
), people AS (
  SELECT f.id AS dokumen_id, f.source_path, f.kub, f.id_kk, c.id AS id_umat, c.nama,
         f.target_order, c.child_order
  FROM unique_families f
  JOIN children c ON c.id_kk = f.id_kk
  WHERE f.family_candidates = 1
    AND ((f.target_order IS NOT NULL AND c.child_order = f.target_order)
      OR (f.target_order IS NULL AND c.child_count = 1))
), conflicts AS (
  SELECT DISTINCT p.dokumen_id
  FROM people p
  WHERE EXISTS (
    SELECT 1 FROM dokumen_umat_match m
    WHERE m.dokumen_id = p.dokumen_id
      AND NOT EXISTS (
        SELECT 1 FROM people p2
        WHERE p2.dokumen_id = m.dokumen_id AND p2.id_umat = m.id_umat
      )
  )
), safe_people AS (
  SELECT p.* FROM people p
  WHERE NOT EXISTS (SELECT 1 FROM conflicts c WHERE c.dokumen_id = p.dokumen_id)
),
doc_targets AS MATERIALIZED (
  SELECT DISTINCT d.id, to_jsonb(d) AS before_state
  FROM dokumen_sumber d
  JOIN safe_people p ON p.dokumen_id = d.id
  WHERE d.review_status <> 'APPROVED'
),
updated_docs AS (
  UPDATE dokumen_sumber d
  SET review_status = 'APPROVED',
      notes = concat_ws(' | ', NULLIF(d.notes, ''), 'Scan anak dipasangkan berdasarkan label urutan dan urutan tanggal lahir canonical yang valid serta unik dalam KK.'),
      updated_at = now()
  FROM doc_targets t
  WHERE d.id = t.id
  RETURNING d.id, to_jsonb(d) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.id, 'DOCUMENT', u.id, 'APPROVE', 'system:verified_child_ordinal_linker', t.before_state, u.after_state,
       'Dokumen anak telah ditautkan ke Umat yang unik berdasarkan urutan anak pada nama file dan tanggal lahir.',
       'verified-child-document-' || u.id
FROM updated_docs u JOIN doc_targets t ON t.id = u.id;
