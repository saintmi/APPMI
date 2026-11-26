-- APPMI migration 0032: link exact-name miscellaneous scans and uniquely identified spouses.
-- Only verified files with an exact canonical Umat name prefix, matching KUB, and one candidate are used.
-- Explicit family-role suffixes are excluded from direct matching. Marriage files may also link the one
-- spouse in the same uniquely identified KK. Existing conflicting links exclude the entire document.

WITH docs AS (
  SELECT d.id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) IN ('KOMUNI','KEMATIAN','SURAT KEMATIAN','TIDAK_TERKLASIFIKASI')
), direct_candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, d.filename, u.id AS id_umat
  FROM docs d
  JOIN umat u ON u.kub = d.kub
   AND left(d.filename, length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(d.filename FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]'
   AND d.filename !~ '(ANAK|ISTRI|ISTERI|SUAMI|MERTUA|KELUARGA|ADIK|COPY)'
), direct_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM direct_candidates) d
  WHERE candidate_count = 1
), marriage_docs AS (
  SELECT c.*
  FROM direct_candidates c
  WHERE c.filename ~ '(SURAT NIKAH|AKTA NIKAH)'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk
  FROM marriage_docs d
  JOIN kk k ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS family_count
  FROM family_candidates
), spouse_candidates AS (
  SELECT f.dokumen_id, u.id AS id_umat
  FROM unique_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1 AND u.status_hubungan_keluarga IN ('ISTRI','SUAMI')
), spouse_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS spouse_count FROM spouse_candidates) s
  WHERE spouse_count = 1
), all_targets AS (
  SELECT dokumen_id, id_umat, 'MISC_FILENAME_EXACT_UNIQUE_UMAT_MATCH'::text AS basis, 'SUBJEK'::text AS peran
  FROM direct_targets
  UNION ALL
  SELECT dokumen_id, id_umat, 'MISC_MARRIAGE_EXACT_UNIQUE_SPOUSE', 'PASANGAN'
  FROM spouse_targets
), unique_targets AS (
  SELECT DISTINCT ON (dokumen_id, id_umat) dokumen_id, id_umat, basis, peran
  FROM all_targets
  ORDER BY dokumen_id, id_umat, basis
), conflicts AS (
  SELECT DISTINCT t.dokumen_id
  FROM unique_targets t
  WHERE EXISTS (
    SELECT 1 FROM dokumen_umat_match m
    WHERE m.dokumen_id = t.dokumen_id
      AND NOT EXISTS (
        SELECT 1 FROM unique_targets t2
        WHERE t2.dokumen_id = m.dokumen_id AND t2.id_umat = m.id_umat
      )
  )
), safe_targets AS (
  SELECT t.* FROM unique_targets t
  WHERE NOT EXISTS (SELECT 1 FROM conflicts c WHERE c.dokumen_id = t.dokumen_id)
)
SELECT 1 / CASE WHEN count(DISTINCT dokumen_id) = 16 AND count(*) = 22 THEN 1 ELSE 0 END AS preflight
FROM safe_targets;

WITH docs AS (
  SELECT d.id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) IN ('KOMUNI','KEMATIAN','SURAT KEMATIAN','TIDAK_TERKLASIFIKASI')
), direct_candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, d.filename, u.id AS id_umat
  FROM docs d
  JOIN umat u ON u.kub = d.kub
   AND left(d.filename, length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(d.filename FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]'
   AND d.filename !~ '(ANAK|ISTRI|ISTERI|SUAMI|MERTUA|KELUARGA|ADIK|COPY)'
), direct_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM direct_candidates) d
  WHERE candidate_count = 1
), marriage_docs AS (
  SELECT c.*
  FROM direct_candidates c
  WHERE c.filename ~ '(SURAT NIKAH|AKTA NIKAH)'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk
  FROM marriage_docs d
  JOIN kk k ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS family_count
  FROM family_candidates
), spouse_candidates AS (
  SELECT f.dokumen_id, u.id AS id_umat
  FROM unique_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1 AND u.status_hubungan_keluarga IN ('ISTRI','SUAMI')
), spouse_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS spouse_count FROM spouse_candidates) s
  WHERE spouse_count = 1
), all_targets AS (
  SELECT dokumen_id, id_umat, 'MISC_FILENAME_EXACT_UNIQUE_UMAT_MATCH'::text AS basis, 'SUBJEK'::text AS peran
  FROM direct_targets
  UNION ALL
  SELECT dokumen_id, id_umat, 'MISC_MARRIAGE_EXACT_UNIQUE_SPOUSE', 'PASANGAN'
  FROM spouse_targets
), unique_targets AS (
  SELECT DISTINCT ON (dokumen_id, id_umat) dokumen_id, id_umat, basis, peran
  FROM all_targets
  ORDER BY dokumen_id, id_umat, basis
), conflicts AS (
  SELECT DISTINCT t.dokumen_id
  FROM unique_targets t
  WHERE EXISTS (
    SELECT 1 FROM dokumen_umat_match m
    WHERE m.dokumen_id = t.dokumen_id
      AND NOT EXISTS (
        SELECT 1 FROM unique_targets t2
        WHERE t2.dokumen_id = m.dokumen_id AND t2.id_umat = m.id_umat
      )
  )
), safe_targets AS (
  SELECT t.* FROM unique_targets t
  WHERE NOT EXISTS (SELECT 1 FROM conflicts c WHERE c.dokumen_id = t.dokumen_id)
),
existing AS MATERIALIZED (
  SELECT m.id, m.dokumen_id, m.id_umat, to_jsonb(m) AS before_state, t.basis
  FROM dokumen_umat_match m
  JOIN safe_targets t ON t.dokumen_id = m.dokumen_id AND t.id_umat = m.id_umat
  WHERE m.status_review <> 'APPROVED'
),
updated AS (
  UPDATE dokumen_umat_match m
  SET status_review = 'APPROVED',
      dasar_pencocokan = e.basis,
      catatan = concat_ws(' | ', NULLIF(m.catatan, ''), 'Dokumen cocok dengan nama Umat canonical exact dan KUB; relasi pasangan ditautkan hanya bila tunggal.'),
      reviewed_by = 'system:exact_misc_document_linker',
      reviewed_at = now()
  FROM existing e
  WHERE m.id = e.id
  RETURNING m.id, m.dokumen_id, m.id_umat, m.peran, to_jsonb(m) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.dokumen_id, 'MATCH', u.id, 'APPROVE', 'system:exact_misc_document_linker', e.before_state, u.after_state,
       'Relasi dokumen disahkan dari nama canonical exact dan KUB; relasi pasangan hanya untuk pasangan tunggal.',
       'verified-misc-match-' || u.id
FROM updated u JOIN existing e ON e.id = u.id;

WITH docs AS (
  SELECT d.id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) IN ('KOMUNI','KEMATIAN','SURAT KEMATIAN','TIDAK_TERKLASIFIKASI')
), direct_candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, d.filename, u.id AS id_umat
  FROM docs d
  JOIN umat u ON u.kub = d.kub
   AND left(d.filename, length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(d.filename FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]'
   AND d.filename !~ '(ANAK|ISTRI|ISTERI|SUAMI|MERTUA|KELUARGA|ADIK|COPY)'
), direct_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM direct_candidates) d
  WHERE candidate_count = 1
), marriage_docs AS (
  SELECT c.*
  FROM direct_candidates c
  WHERE c.filename ~ '(SURAT NIKAH|AKTA NIKAH)'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk
  FROM marriage_docs d
  JOIN kk k ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS family_count
  FROM family_candidates
), spouse_candidates AS (
  SELECT f.dokumen_id, u.id AS id_umat
  FROM unique_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1 AND u.status_hubungan_keluarga IN ('ISTRI','SUAMI')
), spouse_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS spouse_count FROM spouse_candidates) s
  WHERE spouse_count = 1
), all_targets AS (
  SELECT dokumen_id, id_umat, 'MISC_FILENAME_EXACT_UNIQUE_UMAT_MATCH'::text AS basis, 'SUBJEK'::text AS peran
  FROM direct_targets
  UNION ALL
  SELECT dokumen_id, id_umat, 'MISC_MARRIAGE_EXACT_UNIQUE_SPOUSE', 'PASANGAN'
  FROM spouse_targets
), unique_targets AS (
  SELECT DISTINCT ON (dokumen_id, id_umat) dokumen_id, id_umat, basis, peran
  FROM all_targets
  ORDER BY dokumen_id, id_umat, basis
), conflicts AS (
  SELECT DISTINCT t.dokumen_id
  FROM unique_targets t
  WHERE EXISTS (
    SELECT 1 FROM dokumen_umat_match m
    WHERE m.dokumen_id = t.dokumen_id
      AND NOT EXISTS (
        SELECT 1 FROM unique_targets t2
        WHERE t2.dokumen_id = m.dokumen_id AND t2.id_umat = m.id_umat
      )
  )
), safe_targets AS (
  SELECT t.* FROM unique_targets t
  WHERE NOT EXISTS (SELECT 1 FROM conflicts c WHERE c.dokumen_id = t.dokumen_id)
),
inserted AS (
  INSERT INTO dokumen_umat_match
    (id, dokumen_id, id_umat, peran, dasar_pencocokan, status_review, catatan, reviewed_by, reviewed_at, created_at)
  SELECT gen_random_uuid()::text, t.dokumen_id, t.id_umat, t.peran, t.basis, 'APPROVED',
         'Dokumen cocok dengan nama Umat canonical exact dan KUB; relasi pasangan ditautkan hanya bila tunggal.',
         'system:exact_misc_document_linker', now(), now()
  FROM safe_targets t
  WHERE NOT EXISTS (
    SELECT 1 FROM dokumen_umat_match m
    WHERE m.dokumen_id = t.dokumen_id AND m.id_umat = t.id_umat
  )
  ON CONFLICT (dokumen_id, id_umat, peran) DO NOTHING
  RETURNING id, dokumen_id, id_umat, peran
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT i.dokumen_id, 'MATCH', i.id, 'APPROVE', 'system:exact_misc_document_linker', NULL, to_jsonb(i),
       'Relasi dokumen dibuat dari nama canonical exact dan KUB.',
       'verified-misc-match-' || i.id
FROM inserted i;

WITH docs AS (
  SELECT d.id, d.source_path, d.kub, upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
  WHERE upper(d.kategori_folder) IN ('KOMUNI','KEMATIAN','SURAT KEMATIAN','TIDAK_TERKLASIFIKASI')
), direct_candidates AS (
  SELECT d.id AS dokumen_id, d.source_path, d.kub, d.filename, u.id AS id_umat
  FROM docs d
  JOIN umat u ON u.kub = d.kub
   AND left(d.filename, length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(d.filename FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]'
   AND d.filename !~ '(ANAK|ISTRI|ISTERI|SUAMI|MERTUA|KELUARGA|ADIK|COPY)'
), direct_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM direct_candidates) d
  WHERE candidate_count = 1
), marriage_docs AS (
  SELECT c.*
  FROM direct_candidates c
  WHERE c.filename ~ '(SURAT NIKAH|AKTA NIKAH)'
), family_candidates AS (
  SELECT d.*, k.id AS id_kk
  FROM marriage_docs d
  JOIN kk k ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
), unique_families AS (
  SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS family_count
  FROM family_candidates
), spouse_candidates AS (
  SELECT f.dokumen_id, u.id AS id_umat
  FROM unique_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1 AND u.status_hubungan_keluarga IN ('ISTRI','SUAMI')
), spouse_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS spouse_count FROM spouse_candidates) s
  WHERE spouse_count = 1
), all_targets AS (
  SELECT dokumen_id, id_umat, 'MISC_FILENAME_EXACT_UNIQUE_UMAT_MATCH'::text AS basis, 'SUBJEK'::text AS peran
  FROM direct_targets
  UNION ALL
  SELECT dokumen_id, id_umat, 'MISC_MARRIAGE_EXACT_UNIQUE_SPOUSE', 'PASANGAN'
  FROM spouse_targets
), unique_targets AS (
  SELECT DISTINCT ON (dokumen_id, id_umat) dokumen_id, id_umat, basis, peran
  FROM all_targets
  ORDER BY dokumen_id, id_umat, basis
), conflicts AS (
  SELECT DISTINCT t.dokumen_id
  FROM unique_targets t
  WHERE EXISTS (
    SELECT 1 FROM dokumen_umat_match m
    WHERE m.dokumen_id = t.dokumen_id
      AND NOT EXISTS (
        SELECT 1 FROM unique_targets t2
        WHERE t2.dokumen_id = m.dokumen_id AND t2.id_umat = m.id_umat
      )
  )
), safe_targets AS (
  SELECT t.* FROM unique_targets t
  WHERE NOT EXISTS (SELECT 1 FROM conflicts c WHERE c.dokumen_id = t.dokumen_id)
),
doc_targets AS MATERIALIZED (
  SELECT DISTINCT d.id, to_jsonb(d) AS before_state
  FROM dokumen_sumber d JOIN safe_targets t ON t.dokumen_id = d.id
  WHERE d.review_status <> 'APPROVED'
),
updated_docs AS (
  UPDATE dokumen_sumber d
  SET review_status = 'APPROVED',
      notes = concat_ws(' | ', NULLIF(d.notes, ''), 'Dokumen dipasangkan melalui kecocokan nama canonical exact dan KUB.'),
      updated_at = now()
  FROM doc_targets t
  WHERE d.id = t.id
  RETURNING d.id, to_jsonb(d) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.id, 'DOCUMENT', u.id, 'APPROVE', 'system:exact_misc_document_linker', t.before_state, u.after_state,
       'Dokumen ditautkan ke Umat melalui nama canonical exact dan KUB.',
       'verified-misc-document-' || u.id
FROM updated_docs u JOIN doc_targets t ON t.id = u.id;
