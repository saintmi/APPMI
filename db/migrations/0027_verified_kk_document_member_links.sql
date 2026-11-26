-- APPMI migration 0027: link verified KK scans to every canonical Umat in the uniquely identified family.
-- A document is accepted only when its filename begins with exactly one canonical KK head name,
-- the next character is a filename separator, the KUB matches, and private storage is VERIFIED.
-- All members are linked; no canonical Umat/KK field is changed. Ambiguous names are excluded.

WITH candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, k.id AS id_kk, k.nama_kepala_keluarga
  FROM dokumen_sumber d
  JOIN kk k
    ON left(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(k.nama_kepala_keluarga))) + 1, 1) IN (' ', '-', '_', '.')
   AND k.kub = d.kub
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) = 'KK'
), unique_matches AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_kk_count
  FROM candidates
), targets AS (
  SELECT * FROM unique_matches WHERE candidate_kk_count = 1
), people AS (
  SELECT t.dokumen_id, t.source_path, t.kub, t.id_kk, u.id AS id_umat, u.status_hubungan_keluarga
  FROM targets t
  JOIN umat u ON u.id_kk = t.id_kk AND u.kub = t.kub
)
SELECT 1 / CASE WHEN count(DISTINCT dokumen_id) = 85 AND count(*) = 262 THEN 1 ELSE 0 END AS preflight
FROM people;

WITH candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, k.id AS id_kk, k.nama_kepala_keluarga
  FROM dokumen_sumber d
  JOIN kk k
    ON left(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(k.nama_kepala_keluarga))) + 1, 1) IN (' ', '-', '_', '.')
   AND k.kub = d.kub
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) = 'KK'
), unique_matches AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_kk_count
  FROM candidates
), targets AS (
  SELECT * FROM unique_matches WHERE candidate_kk_count = 1
), people AS (
  SELECT t.dokumen_id, t.source_path, t.kub, t.id_kk, u.id AS id_umat, u.status_hubungan_keluarga
  FROM targets t
  JOIN umat u ON u.id_kk = t.id_kk AND u.kub = t.kub
),
existing AS MATERIALIZED (
  SELECT m.id, m.dokumen_id, m.id_umat, to_jsonb(m) AS before_state
  FROM dokumen_umat_match m
  JOIN people p ON p.dokumen_id = m.dokumen_id AND p.id_umat = m.id_umat
),
updated AS (
  UPDATE dokumen_umat_match m
  SET status_review = 'APPROVED',
      dasar_pencocokan = 'KK_FILENAME_EXACT_UNIQUE_FAMILY_MATCH',
      catatan = concat_ws(' | ', NULLIF(m.catatan, ''), 'Dokumen KK cocok dengan tepat satu nama kepala keluarga canonical; seluruh anggota KK ditautkan.'),
      reviewed_by = 'system:verified_kk_filename_linker',
      reviewed_at = now()
  FROM existing e
  WHERE m.id = e.id
  RETURNING m.id, m.dokumen_id, m.id_umat, m.peran, to_jsonb(m) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.dokumen_id, 'MATCH', u.id, 'APPROVE', 'system:verified_kk_filename_linker', e.before_state, u.after_state,
       'Relasi scan KK ke anggota keluarga disahkan berdasarkan kecocokan unik nama kepala keluarga dan KUB.',
       'verified-kk-match-' || u.id
FROM updated u
JOIN existing e ON e.id = u.id;

WITH candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, k.id AS id_kk, k.nama_kepala_keluarga
  FROM dokumen_sumber d
  JOIN kk k
    ON left(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(k.nama_kepala_keluarga))) + 1, 1) IN (' ', '-', '_', '.')
   AND k.kub = d.kub
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) = 'KK'
), unique_matches AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_kk_count
  FROM candidates
), targets AS (
  SELECT * FROM unique_matches WHERE candidate_kk_count = 1
), people AS (
  SELECT t.dokumen_id, t.source_path, t.kub, t.id_kk, u.id AS id_umat, u.status_hubungan_keluarga
  FROM targets t
  JOIN umat u ON u.id_kk = t.id_kk AND u.kub = t.kub
),
inserted AS (
  INSERT INTO dokumen_umat_match
    (id, dokumen_id, id_umat, peran, dasar_pencocokan, status_review, catatan, reviewed_by, reviewed_at, created_at)
  SELECT gen_random_uuid()::text, p.dokumen_id, p.id_umat,
         CASE WHEN p.status_hubungan_keluarga = 'KEPALA KELUARGA' THEN 'KEPALA_KELUARGA' ELSE 'ANGGOTA_KELUARGA' END,
         'KK_FILENAME_EXACT_UNIQUE_FAMILY_MATCH', 'APPROVED',
         'Dokumen KK cocok dengan tepat satu nama kepala keluarga canonical; relasi mencakup seluruh anggota keluarga.',
         'system:verified_kk_filename_linker', now(), now()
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
SELECT i.dokumen_id, 'MATCH', i.id, 'APPROVE', 'system:verified_kk_filename_linker', NULL, to_jsonb(i),
       'Relasi anggota keluarga dibuat dan disahkan dari scan KK yang cocok unik dengan master KK canonical.',
       'verified-kk-match-' || i.id
FROM inserted i;

WITH candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, k.id AS id_kk, k.nama_kepala_keluarga
  FROM dokumen_sumber d
  JOIN kk k
    ON left(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(upper(regexp_replace(d.source_path, '^.*/', '')), length(upper(trim(k.nama_kepala_keluarga))) + 1, 1) IN (' ', '-', '_', '.')
   AND k.kub = d.kub
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) = 'KK'
), unique_matches AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_kk_count
  FROM candidates
), targets AS (
  SELECT * FROM unique_matches WHERE candidate_kk_count = 1
), people AS (
  SELECT t.dokumen_id, t.source_path, t.kub, t.id_kk, u.id AS id_umat, u.status_hubungan_keluarga
  FROM targets t
  JOIN umat u ON u.id_kk = t.id_kk AND u.kub = t.kub
),
doc_targets AS MATERIALIZED (
  SELECT DISTINCT d.id, to_jsonb(d) AS before_state
  FROM dokumen_sumber d
  JOIN people p ON p.dokumen_id = d.id
  WHERE d.review_status <> 'APPROVED'
),
updated_docs AS (
  UPDATE dokumen_sumber d
  SET review_status = 'APPROVED',
      notes = concat_ws(' | ', NULLIF(d.notes, ''), 'Scan KK dan relasi seluruh anggota keluarga diverifikasi dari kecocokan unik nama kepala keluarga canonical dan KUB.'),
      updated_at = now()
  FROM doc_targets t
  WHERE d.id = t.id
  RETURNING d.id, to_jsonb(d) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.id, 'DOCUMENT', u.id, 'APPROVE', 'system:verified_kk_filename_linker', t.before_state, u.after_state,
       'Dokumen KK diverifikasi melalui kecocokan unik nama kepala keluarga canonical dan KUB; semua anggota keluarga telah ditautkan.',
       'verified-kk-document-' || u.id
FROM updated_docs u
JOIN doc_targets t ON t.id = u.id;
