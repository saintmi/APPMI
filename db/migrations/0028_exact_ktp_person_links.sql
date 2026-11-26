-- APPMI migration 0028: link KTP scans to the uniquely named canonical Umat.
-- A match requires the exact canonical Umat name at the beginning of the filename,
-- a KTP-only suffix (no spouse/child/family role inference), matching KUB,
-- exactly one candidate Umat, and VERIFIED private storage.
-- No canonical Umat fields are changed.

WITH candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, u.id AS id_umat, u.nama
  FROM dokumen_sumber d
  JOIN umat u
    ON u.kub = d.kub
   AND left(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(upper(regexp_replace(d.source_path, '^.*/', '')) FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]*KTP[.][A-Z0-9]+$'
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) = 'KTP'
), unique_matches AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count
  FROM candidates
), people AS (
  SELECT * FROM unique_matches WHERE candidate_count = 1
)
SELECT 1 / CASE WHEN count(DISTINCT dokumen_id) = 65 AND count(*) = 65 THEN 1 ELSE 0 END AS preflight
FROM people;

WITH candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, u.id AS id_umat, u.nama
  FROM dokumen_sumber d
  JOIN umat u
    ON u.kub = d.kub
   AND left(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(upper(regexp_replace(d.source_path, '^.*/', '')) FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]*KTP[.][A-Z0-9]+$'
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) = 'KTP'
), unique_matches AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count
  FROM candidates
), people AS (
  SELECT * FROM unique_matches WHERE candidate_count = 1
),
existing AS MATERIALIZED (
  SELECT m.id, m.dokumen_id, m.id_umat, to_jsonb(m) AS before_state
  FROM dokumen_umat_match m
  JOIN people p ON p.dokumen_id = m.dokumen_id AND p.id_umat = m.id_umat
),
updated AS (
  UPDATE dokumen_umat_match m
  SET status_review = 'APPROVED',
      dasar_pencocokan = 'KTP_FILENAME_EXACT_UNIQUE_UMAT_MATCH',
      catatan = concat_ws(' | ', NULLIF(m.catatan, ''), 'KTP cocok dengan tepat satu nama Umat canonical dan KUB.'),
      reviewed_by = 'system:verified_ktp_filename_linker',
      reviewed_at = now()
  FROM existing e
  WHERE m.id = e.id
  RETURNING m.id, m.dokumen_id, m.id_umat, m.peran, to_jsonb(m) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.dokumen_id, 'MATCH', u.id, 'APPROVE', 'system:verified_ktp_filename_linker', e.before_state, u.after_state,
       'Relasi KTP disahkan melalui kecocokan unik nama canonical Umat dan KUB.',
       'verified-ktp-match-' || u.id
FROM updated u
JOIN existing e ON e.id = u.id;

WITH candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, u.id AS id_umat, u.nama
  FROM dokumen_sumber d
  JOIN umat u
    ON u.kub = d.kub
   AND left(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(upper(regexp_replace(d.source_path, '^.*/', '')) FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]*KTP[.][A-Z0-9]+$'
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) = 'KTP'
), unique_matches AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count
  FROM candidates
), people AS (
  SELECT * FROM unique_matches WHERE candidate_count = 1
),
inserted AS (
  INSERT INTO dokumen_umat_match
    (id, dokumen_id, id_umat, peran, dasar_pencocokan, status_review, catatan, reviewed_by, reviewed_at, created_at)
  SELECT gen_random_uuid()::text, p.dokumen_id, p.id_umat, 'SUBJEK', 'KTP_FILENAME_EXACT_UNIQUE_UMAT_MATCH', 'APPROVED',
         'KTP cocok dengan tepat satu nama Umat canonical dan KUB.',
         'system:verified_ktp_filename_linker', now(), now()
  FROM people p
  WHERE NOT EXISTS (
    SELECT 1 FROM dokumen_umat_match m
    WHERE m.dokumen_id = p.dokumen_id AND m.id_umat = p.id_umat
  )
  ON CONFLICT (dokumen_id, id_umat, peran) DO NOTHING
  RETURNING id, dokumen_id, id_umat, peran
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT i.dokumen_id, 'MATCH', i.id, 'APPROVE', 'system:verified_ktp_filename_linker', NULL, to_jsonb(i),
       'Relasi KTP dibuat dan disahkan dari kecocokan unik nama Umat canonical.',
       'verified-ktp-match-' || i.id
FROM inserted i;

WITH candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, u.id AS id_umat, u.nama
  FROM dokumen_sumber d
  JOIN umat u
    ON u.kub = d.kub
   AND left(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(upper(regexp_replace(d.source_path, '^.*/', '')) FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]*KTP[.][A-Z0-9]+$'
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) = 'KTP'
), unique_matches AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count
  FROM candidates
), people AS (
  SELECT * FROM unique_matches WHERE candidate_count = 1
),
doc_targets AS MATERIALIZED (
  SELECT DISTINCT d.id, to_jsonb(d) AS before_state
  FROM dokumen_sumber d JOIN people p ON p.dokumen_id = d.id
  WHERE d.review_status <> 'APPROVED'
),
updated_docs AS (
  UPDATE dokumen_sumber d
  SET review_status = 'APPROVED',
      notes = concat_ws(' | ', NULLIF(d.notes, ''), 'Scan KTP dipasangkan ke Umat berdasarkan kecocokan nama canonical unik dan KUB.'),
      updated_at = now()
  FROM doc_targets t
  WHERE d.id = t.id
  RETURNING d.id, to_jsonb(d) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.id, 'DOCUMENT', u.id, 'APPROVE', 'system:verified_ktp_filename_linker', t.before_state, u.after_state,
       'Dokumen KTP diverifikasi berdasarkan kecocokan unik nama Umat canonical dan KUB.',
       'verified-ktp-document-' || u.id
FROM updated_docs u
JOIN doc_targets t ON t.id = u.id;
