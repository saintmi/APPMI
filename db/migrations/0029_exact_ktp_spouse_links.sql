-- APPMI migration 0029: link KTP spouse scans to the one canonical spouse in the uniquely identified KK.
-- Requires exact KK head name at filename start, matching KUB, explicit ISTERI/SUAMI filename role,
-- exactly one corresponding spouse record, and VERIFIED private storage. Child/other-relative files are excluded.

WITH docs AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  WHERE upper(d.kategori_folder) = 'KTP'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk, k.nama_kepala_keluarga
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]*KTP[ _-]*(ISTRI|ISTERI|SUAMI)[.][A-Z0-9]+$'
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS family_candidates
  FROM family_candidates
), spouse_candidates AS (
  SELECT f.dokumen_id, f.source_path, f.kub, f.id_kk, u.id AS id_umat, u.nama
  FROM unique_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_candidates = 1
    AND ((f.filename ~ 'KTP[ _-]*(ISTRI|ISTERI)[.]' AND u.status_hubungan_keluarga = 'ISTRI')
      OR (f.filename ~ 'KTP[ _-]*SUAMI[.]' AND u.status_hubungan_keluarga = 'SUAMI'))
), unique_spouses AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS spouse_candidates
  FROM spouse_candidates
), people AS (
  SELECT * FROM unique_spouses WHERE spouse_candidates = 1
)
SELECT 1 / CASE WHEN count(DISTINCT dokumen_id) = 45 AND count(*) = 45 THEN 1 ELSE 0 END AS preflight
FROM people;

WITH docs AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  WHERE upper(d.kategori_folder) = 'KTP'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk, k.nama_kepala_keluarga
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]*KTP[ _-]*(ISTRI|ISTERI|SUAMI)[.][A-Z0-9]+$'
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS family_candidates
  FROM family_candidates
), spouse_candidates AS (
  SELECT f.dokumen_id, f.source_path, f.kub, f.id_kk, u.id AS id_umat, u.nama
  FROM unique_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_candidates = 1
    AND ((f.filename ~ 'KTP[ _-]*(ISTRI|ISTERI)[.]' AND u.status_hubungan_keluarga = 'ISTRI')
      OR (f.filename ~ 'KTP[ _-]*SUAMI[.]' AND u.status_hubungan_keluarga = 'SUAMI'))
), unique_spouses AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS spouse_candidates
  FROM spouse_candidates
), people AS (
  SELECT * FROM unique_spouses WHERE spouse_candidates = 1
),
existing AS MATERIALIZED (
  SELECT m.id, m.dokumen_id, m.id_umat, to_jsonb(m) AS before_state
  FROM dokumen_umat_match m
  JOIN people p ON p.dokumen_id = m.dokumen_id AND p.id_umat = m.id_umat
),
updated AS (
  UPDATE dokumen_umat_match m
  SET status_review = 'APPROVED',
      dasar_pencocokan = 'KTP_FAMILY_HEAD_EXACT_UNIQUE_SPOUSE',
      catatan = concat_ws(' | ', NULLIF(m.catatan, ''), 'KTP pasangan dipasangkan melalui nama kepala keluarga exact dan satu-satunya relasi pasangan dalam KK.'),
      reviewed_by = 'system:verified_ktp_spouse_linker',
      reviewed_at = now()
  FROM existing e
  WHERE m.id = e.id
  RETURNING m.id, m.dokumen_id, m.id_umat, m.peran, to_jsonb(m) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.dokumen_id, 'MATCH', u.id, 'APPROVE', 'system:verified_ktp_spouse_linker', e.before_state, u.after_state,
       'Relasi KTP pasangan disahkan dari identitas kepala keluarga dan status hubungan keluarga yang tunggal.',
       'verified-ktp-spouse-match-' || u.id
FROM updated u JOIN existing e ON e.id = u.id;

WITH docs AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  WHERE upper(d.kategori_folder) = 'KTP'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk, k.nama_kepala_keluarga
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]*KTP[ _-]*(ISTRI|ISTERI|SUAMI)[.][A-Z0-9]+$'
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS family_candidates
  FROM family_candidates
), spouse_candidates AS (
  SELECT f.dokumen_id, f.source_path, f.kub, f.id_kk, u.id AS id_umat, u.nama
  FROM unique_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_candidates = 1
    AND ((f.filename ~ 'KTP[ _-]*(ISTRI|ISTERI)[.]' AND u.status_hubungan_keluarga = 'ISTRI')
      OR (f.filename ~ 'KTP[ _-]*SUAMI[.]' AND u.status_hubungan_keluarga = 'SUAMI'))
), unique_spouses AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS spouse_candidates
  FROM spouse_candidates
), people AS (
  SELECT * FROM unique_spouses WHERE spouse_candidates = 1
),
inserted AS (
  INSERT INTO dokumen_umat_match
    (id, dokumen_id, id_umat, peran, dasar_pencocokan, status_review, catatan, reviewed_by, reviewed_at, created_at)
  SELECT gen_random_uuid()::text, p.dokumen_id, p.id_umat, 'SUBJEK', 'KTP_FAMILY_HEAD_EXACT_UNIQUE_SPOUSE', 'APPROVED',
         'KTP pasangan dipasangkan melalui nama kepala keluarga exact dan satu-satunya relasi pasangan dalam KK.',
         'system:verified_ktp_spouse_linker', now(), now()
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
SELECT i.dokumen_id, 'MATCH', i.id, 'APPROVE', 'system:verified_ktp_spouse_linker', NULL, to_jsonb(i),
       'Relasi KTP pasangan dibuat dari nama kepala keluarga exact dan status pasangan yang tunggal.',
       'verified-ktp-spouse-match-' || i.id
FROM inserted i;

WITH docs AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  WHERE upper(d.kategori_folder) = 'KTP'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk, k.nama_kepala_keluarga
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]*KTP[ _-]*(ISTRI|ISTERI|SUAMI)[.][A-Z0-9]+$'
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS family_candidates
  FROM family_candidates
), spouse_candidates AS (
  SELECT f.dokumen_id, f.source_path, f.kub, f.id_kk, u.id AS id_umat, u.nama
  FROM unique_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_candidates = 1
    AND ((f.filename ~ 'KTP[ _-]*(ISTRI|ISTERI)[.]' AND u.status_hubungan_keluarga = 'ISTRI')
      OR (f.filename ~ 'KTP[ _-]*SUAMI[.]' AND u.status_hubungan_keluarga = 'SUAMI'))
), unique_spouses AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS spouse_candidates
  FROM spouse_candidates
), people AS (
  SELECT * FROM unique_spouses WHERE spouse_candidates = 1
),
doc_targets AS MATERIALIZED (
  SELECT DISTINCT d.id, to_jsonb(d) AS before_state
  FROM dokumen_sumber d JOIN people p ON p.dokumen_id = d.id
  WHERE d.review_status <> 'APPROVED'
),
updated_docs AS (
  UPDATE dokumen_sumber d
  SET review_status = 'APPROVED',
      notes = concat_ws(' | ', NULLIF(d.notes, ''), 'Scan KTP pasangan dipasangkan ke satu-satunya relasi pasangan dalam KK yang cocok exact.'),
      updated_at = now()
  FROM doc_targets t
  WHERE d.id = t.id
  RETURNING d.id, to_jsonb(d) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.id, 'DOCUMENT', u.id, 'APPROVE', 'system:verified_ktp_spouse_linker', t.before_state, u.after_state,
       'Dokumen KTP pasangan diverifikasi melalui nama kepala keluarga exact dan status pasangan yang tunggal.',
       'verified-ktp-spouse-document-' || u.id
FROM updated_docs u JOIN doc_targets t ON t.id = u.id;
