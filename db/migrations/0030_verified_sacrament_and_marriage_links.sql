-- APPMI migration 0030: link uniquely identified sacramental and marriage scans.
-- Direct sacramental links require exact canonical Umat name + KUB and a type-only filename suffix.
-- Spouse sacramental links require exact KK head name + KUB, explicit spouse role in the filename,
-- and exactly one matching spouse record.
-- Marriage links require exact KK head name + KUB, exactly one head and one spouse.
-- Any document with an existing link outside the computed target set is excluded as a conflict.
-- Only integrity-verified private-storage objects are eligible. Canonical Umat data is not modified.

WITH docs AS (
  SELECT d.id, d.source_path, d.kub, d.kategori_folder,
         upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
), spouse_families AS (
  SELECT d.*, k.id AS id_kk
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE upper(d.kategori_folder) IN ('BAPTIS','SURAT BAPTIS','KRISMA','SURAT KRISMA','KOMUNI_PERTAMA','SURAT KOMUNI')
), unique_spouse_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_count
  FROM spouse_families
), spouse_candidates AS (
  SELECT f.id AS dokumen_id, u.id AS id_umat
  FROM unique_spouse_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1
    AND f.filename ~ '(BAPTIS|PERMANDIAN|KOMUNI|KRISMA).*(ISTRI|ISTERI|SUAMI)[.]'
    AND ((f.filename ~ '(ISTRI|ISTERI)[.]' AND u.status_hubungan_keluarga = 'ISTRI')
      OR (f.filename ~ 'SUAMI[.]' AND u.status_hubungan_keluarga = 'SUAMI'))
), spouse_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM spouse_candidates) s
  WHERE candidate_count = 1
), marriage_families AS (
  SELECT d.*, k.id AS id_kk
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE upper(d.kategori_folder) IN ('NIKAH_GEREJA','SURAT NIKAH GEREJA','NIKAH_SIPIL','SURAT NIKAH SIPIL')
    AND d.filename ~ 'SURAT NIKAH'
), unique_marriage_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_count
  FROM marriage_families
), couples AS (
  SELECT f.id AS dokumen_id, f.id_kk,
    count(*) FILTER (WHERE u.status_hubungan_keluarga = 'KEPALA KELUARGA') AS head_count,
    count(*) FILTER (WHERE u.status_hubungan_keluarga IN ('ISTRI','SUAMI')) AS spouse_count
  FROM unique_marriage_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1
  GROUP BY f.id, f.id_kk
), marriage_targets AS (
  SELECT c.dokumen_id, u.id AS id_umat
  FROM couples c
  JOIN umat u ON u.id_kk = c.id_kk
  WHERE c.head_count = 1 AND c.spouse_count = 1
    AND u.status_hubungan_keluarga IN ('KEPALA KELUARGA','ISTRI','SUAMI')
), direct_candidates AS (
  SELECT d.id AS dokumen_id, u.id AS id_umat
  FROM docs d
  JOIN umat u ON u.kub = d.kub
   AND left(d.filename, length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(d.filename FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]*(SURAT[ _-]*(BAPTIS|PERMANDIAN|KOMUNI|KRISMA))[.]'
  WHERE upper(d.kategori_folder) IN ('BAPTIS','SURAT BAPTIS','KRISMA','SURAT KRISMA','KOMUNI_PERTAMA','SURAT KOMUNI')
), direct_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM direct_candidates) d
  WHERE candidate_count = 1
), all_targets AS (
  SELECT 'SPOUSE'::text AS link_type, dokumen_id, id_umat, 'SACRAMENT_FAMILY_HEAD_EXACT_UNIQUE_SPOUSE'::text AS basis, 'SUBJEK'::text AS peran
  FROM spouse_targets
  UNION ALL
  SELECT 'MARRIAGE', dokumen_id, id_umat, 'MARRIAGE_FAMILY_HEAD_EXACT_COUPLE', 'PASANGAN'
  FROM marriage_targets
  UNION ALL
  SELECT 'DIRECT', dokumen_id, id_umat, 'SACRAMENT_FILENAME_EXACT_UNIQUE_UMAT_MATCH', 'SUBJEK'
  FROM direct_targets
), unique_targets AS (
  SELECT DISTINCT ON (dokumen_id, id_umat) link_type, dokumen_id, id_umat, basis, peran
  FROM all_targets
  ORDER BY dokumen_id, id_umat, link_type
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
SELECT 1 / CASE WHEN count(DISTINCT dokumen_id) = 189 AND count(*) = 235 THEN 1 ELSE 0 END AS preflight
FROM safe_targets;

WITH docs AS (
  SELECT d.id, d.source_path, d.kub, d.kategori_folder,
         upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
), spouse_families AS (
  SELECT d.*, k.id AS id_kk
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE upper(d.kategori_folder) IN ('BAPTIS','SURAT BAPTIS','KRISMA','SURAT KRISMA','KOMUNI_PERTAMA','SURAT KOMUNI')
), unique_spouse_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_count
  FROM spouse_families
), spouse_candidates AS (
  SELECT f.id AS dokumen_id, u.id AS id_umat
  FROM unique_spouse_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1
    AND f.filename ~ '(BAPTIS|PERMANDIAN|KOMUNI|KRISMA).*(ISTRI|ISTERI|SUAMI)[.]'
    AND ((f.filename ~ '(ISTRI|ISTERI)[.]' AND u.status_hubungan_keluarga = 'ISTRI')
      OR (f.filename ~ 'SUAMI[.]' AND u.status_hubungan_keluarga = 'SUAMI'))
), spouse_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM spouse_candidates) s
  WHERE candidate_count = 1
), marriage_families AS (
  SELECT d.*, k.id AS id_kk
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE upper(d.kategori_folder) IN ('NIKAH_GEREJA','SURAT NIKAH GEREJA','NIKAH_SIPIL','SURAT NIKAH SIPIL')
    AND d.filename ~ 'SURAT NIKAH'
), unique_marriage_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_count
  FROM marriage_families
), couples AS (
  SELECT f.id AS dokumen_id, f.id_kk,
    count(*) FILTER (WHERE u.status_hubungan_keluarga = 'KEPALA KELUARGA') AS head_count,
    count(*) FILTER (WHERE u.status_hubungan_keluarga IN ('ISTRI','SUAMI')) AS spouse_count
  FROM unique_marriage_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1
  GROUP BY f.id, f.id_kk
), marriage_targets AS (
  SELECT c.dokumen_id, u.id AS id_umat
  FROM couples c
  JOIN umat u ON u.id_kk = c.id_kk
  WHERE c.head_count = 1 AND c.spouse_count = 1
    AND u.status_hubungan_keluarga IN ('KEPALA KELUARGA','ISTRI','SUAMI')
), direct_candidates AS (
  SELECT d.id AS dokumen_id, u.id AS id_umat
  FROM docs d
  JOIN umat u ON u.kub = d.kub
   AND left(d.filename, length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(d.filename FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]*(SURAT[ _-]*(BAPTIS|PERMANDIAN|KOMUNI|KRISMA))[.]'
  WHERE upper(d.kategori_folder) IN ('BAPTIS','SURAT BAPTIS','KRISMA','SURAT KRISMA','KOMUNI_PERTAMA','SURAT KOMUNI')
), direct_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM direct_candidates) d
  WHERE candidate_count = 1
), all_targets AS (
  SELECT 'SPOUSE'::text AS link_type, dokumen_id, id_umat, 'SACRAMENT_FAMILY_HEAD_EXACT_UNIQUE_SPOUSE'::text AS basis, 'SUBJEK'::text AS peran
  FROM spouse_targets
  UNION ALL
  SELECT 'MARRIAGE', dokumen_id, id_umat, 'MARRIAGE_FAMILY_HEAD_EXACT_COUPLE', 'PASANGAN'
  FROM marriage_targets
  UNION ALL
  SELECT 'DIRECT', dokumen_id, id_umat, 'SACRAMENT_FILENAME_EXACT_UNIQUE_UMAT_MATCH', 'SUBJEK'
  FROM direct_targets
), unique_targets AS (
  SELECT DISTINCT ON (dokumen_id, id_umat) link_type, dokumen_id, id_umat, basis, peran
  FROM all_targets
  ORDER BY dokumen_id, id_umat, link_type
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
      catatan = concat_ws(' | ', NULLIF(m.catatan, ''), 'Relasi dipasangkan melalui identitas file dan keluarga yang unik; tidak ada nilai canonical yang diubah.'),
      reviewed_by = 'system:verified_sacrament_family_linker',
      reviewed_at = now()
  FROM existing e
  WHERE m.id = e.id
  RETURNING m.id, m.dokumen_id, m.id_umat, m.peran, to_jsonb(m) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.dokumen_id, 'MATCH', u.id, 'APPROVE', 'system:verified_sacrament_family_linker', e.before_state, u.after_state,
       'Relasi dokumen sakramental/perkawinan disahkan dari pemetaan nama, peran keluarga, dan KUB yang unik.',
       'verified-sacrament-match-' || u.id
FROM updated u JOIN existing e ON e.id = u.id;

WITH docs AS (
  SELECT d.id, d.source_path, d.kub, d.kategori_folder,
         upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
), spouse_families AS (
  SELECT d.*, k.id AS id_kk
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE upper(d.kategori_folder) IN ('BAPTIS','SURAT BAPTIS','KRISMA','SURAT KRISMA','KOMUNI_PERTAMA','SURAT KOMUNI')
), unique_spouse_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_count
  FROM spouse_families
), spouse_candidates AS (
  SELECT f.id AS dokumen_id, u.id AS id_umat
  FROM unique_spouse_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1
    AND f.filename ~ '(BAPTIS|PERMANDIAN|KOMUNI|KRISMA).*(ISTRI|ISTERI|SUAMI)[.]'
    AND ((f.filename ~ '(ISTRI|ISTERI)[.]' AND u.status_hubungan_keluarga = 'ISTRI')
      OR (f.filename ~ 'SUAMI[.]' AND u.status_hubungan_keluarga = 'SUAMI'))
), spouse_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM spouse_candidates) s
  WHERE candidate_count = 1
), marriage_families AS (
  SELECT d.*, k.id AS id_kk
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE upper(d.kategori_folder) IN ('NIKAH_GEREJA','SURAT NIKAH GEREJA','NIKAH_SIPIL','SURAT NIKAH SIPIL')
    AND d.filename ~ 'SURAT NIKAH'
), unique_marriage_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_count
  FROM marriage_families
), couples AS (
  SELECT f.id AS dokumen_id, f.id_kk,
    count(*) FILTER (WHERE u.status_hubungan_keluarga = 'KEPALA KELUARGA') AS head_count,
    count(*) FILTER (WHERE u.status_hubungan_keluarga IN ('ISTRI','SUAMI')) AS spouse_count
  FROM unique_marriage_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1
  GROUP BY f.id, f.id_kk
), marriage_targets AS (
  SELECT c.dokumen_id, u.id AS id_umat
  FROM couples c
  JOIN umat u ON u.id_kk = c.id_kk
  WHERE c.head_count = 1 AND c.spouse_count = 1
    AND u.status_hubungan_keluarga IN ('KEPALA KELUARGA','ISTRI','SUAMI')
), direct_candidates AS (
  SELECT d.id AS dokumen_id, u.id AS id_umat
  FROM docs d
  JOIN umat u ON u.kub = d.kub
   AND left(d.filename, length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(d.filename FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]*(SURAT[ _-]*(BAPTIS|PERMANDIAN|KOMUNI|KRISMA))[.]'
  WHERE upper(d.kategori_folder) IN ('BAPTIS','SURAT BAPTIS','KRISMA','SURAT KRISMA','KOMUNI_PERTAMA','SURAT KOMUNI')
), direct_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM direct_candidates) d
  WHERE candidate_count = 1
), all_targets AS (
  SELECT 'SPOUSE'::text AS link_type, dokumen_id, id_umat, 'SACRAMENT_FAMILY_HEAD_EXACT_UNIQUE_SPOUSE'::text AS basis, 'SUBJEK'::text AS peran
  FROM spouse_targets
  UNION ALL
  SELECT 'MARRIAGE', dokumen_id, id_umat, 'MARRIAGE_FAMILY_HEAD_EXACT_COUPLE', 'PASANGAN'
  FROM marriage_targets
  UNION ALL
  SELECT 'DIRECT', dokumen_id, id_umat, 'SACRAMENT_FILENAME_EXACT_UNIQUE_UMAT_MATCH', 'SUBJEK'
  FROM direct_targets
), unique_targets AS (
  SELECT DISTINCT ON (dokumen_id, id_umat) link_type, dokumen_id, id_umat, basis, peran
  FROM all_targets
  ORDER BY dokumen_id, id_umat, link_type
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
         'Relasi dipasangkan melalui identitas file dan keluarga yang unik; tidak ada nilai canonical yang diubah.',
         'system:verified_sacrament_family_linker', now(), now()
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
SELECT i.dokumen_id, 'MATCH', i.id, 'APPROVE', 'system:verified_sacrament_family_linker', NULL, to_jsonb(i),
       'Relasi dokumen dibuat dari pemetaan nama, peran keluarga, dan KUB yang unik.',
       'verified-sacrament-match-' || i.id
FROM inserted i;

WITH docs AS (
  SELECT d.id, d.source_path, d.kub, d.kategori_folder,
         upper(regexp_replace(d.source_path, '^.*/', '')) AS filename
  FROM dokumen_sumber d
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber' AND so.owner_id = d.id AND so.sync_status = 'VERIFIED'
), spouse_families AS (
  SELECT d.*, k.id AS id_kk
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE upper(d.kategori_folder) IN ('BAPTIS','SURAT BAPTIS','KRISMA','SURAT KRISMA','KOMUNI_PERTAMA','SURAT KOMUNI')
), unique_spouse_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_count
  FROM spouse_families
), spouse_candidates AS (
  SELECT f.id AS dokumen_id, u.id AS id_umat
  FROM unique_spouse_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1
    AND f.filename ~ '(BAPTIS|PERMANDIAN|KOMUNI|KRISMA).*(ISTRI|ISTERI|SUAMI)[.]'
    AND ((f.filename ~ '(ISTRI|ISTERI)[.]' AND u.status_hubungan_keluarga = 'ISTRI')
      OR (f.filename ~ 'SUAMI[.]' AND u.status_hubungan_keluarga = 'SUAMI'))
), spouse_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM spouse_candidates) s
  WHERE candidate_count = 1
), marriage_families AS (
  SELECT d.*, k.id AS id_kk
  FROM docs d
  JOIN kk k
    ON k.kub = d.kub
   AND left(d.filename, length(upper(trim(k.nama_kepala_keluarga)))) = upper(trim(k.nama_kepala_keluarga))
   AND substring(d.filename FROM length(upper(trim(k.nama_kepala_keluarga))) + 1) ~ '^[ _.-]'
  WHERE upper(d.kategori_folder) IN ('NIKAH_GEREJA','SURAT NIKAH GEREJA','NIKAH_SIPIL','SURAT NIKAH SIPIL')
    AND d.filename ~ 'SURAT NIKAH'
), unique_marriage_families AS (
  SELECT *, count(*) OVER (PARTITION BY id) AS family_count
  FROM marriage_families
), couples AS (
  SELECT f.id AS dokumen_id, f.id_kk,
    count(*) FILTER (WHERE u.status_hubungan_keluarga = 'KEPALA KELUARGA') AS head_count,
    count(*) FILTER (WHERE u.status_hubungan_keluarga IN ('ISTRI','SUAMI')) AS spouse_count
  FROM unique_marriage_families f
  JOIN umat u ON u.id_kk = f.id_kk AND u.kub = f.kub
  WHERE f.family_count = 1
  GROUP BY f.id, f.id_kk
), marriage_targets AS (
  SELECT c.dokumen_id, u.id AS id_umat
  FROM couples c
  JOIN umat u ON u.id_kk = c.id_kk
  WHERE c.head_count = 1 AND c.spouse_count = 1
    AND u.status_hubungan_keluarga IN ('KEPALA KELUARGA','ISTRI','SUAMI')
), direct_candidates AS (
  SELECT d.id AS dokumen_id, u.id AS id_umat
  FROM docs d
  JOIN umat u ON u.kub = d.kub
   AND left(d.filename, length(upper(trim(u.nama)))) = upper(trim(u.nama))
   AND substring(d.filename FROM length(upper(trim(u.nama))) + 1) ~ '^[ _.-]*(SURAT[ _-]*(BAPTIS|PERMANDIAN|KOMUNI|KRISMA))[.]'
  WHERE upper(d.kategori_folder) IN ('BAPTIS','SURAT BAPTIS','KRISMA','SURAT KRISMA','KOMUNI_PERTAMA','SURAT KOMUNI')
), direct_targets AS (
  SELECT dokumen_id, id_umat
  FROM (SELECT *, count(*) OVER (PARTITION BY dokumen_id) AS candidate_count FROM direct_candidates) d
  WHERE candidate_count = 1
), all_targets AS (
  SELECT 'SPOUSE'::text AS link_type, dokumen_id, id_umat, 'SACRAMENT_FAMILY_HEAD_EXACT_UNIQUE_SPOUSE'::text AS basis, 'SUBJEK'::text AS peran
  FROM spouse_targets
  UNION ALL
  SELECT 'MARRIAGE', dokumen_id, id_umat, 'MARRIAGE_FAMILY_HEAD_EXACT_COUPLE', 'PASANGAN'
  FROM marriage_targets
  UNION ALL
  SELECT 'DIRECT', dokumen_id, id_umat, 'SACRAMENT_FILENAME_EXACT_UNIQUE_UMAT_MATCH', 'SUBJEK'
  FROM direct_targets
), unique_targets AS (
  SELECT DISTINCT ON (dokumen_id, id_umat) link_type, dokumen_id, id_umat, basis, peran
  FROM all_targets
  ORDER BY dokumen_id, id_umat, link_type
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
  FROM dokumen_sumber d
  JOIN safe_targets t ON t.dokumen_id = d.id
  WHERE d.review_status <> 'APPROVED'
),
updated_docs AS (
  UPDATE dokumen_sumber d
  SET review_status = 'APPROVED',
      notes = concat_ws(' | ', NULLIF(d.notes, ''), 'Dokumen sakramental/perkawinan ditautkan ke Umat berdasarkan kecocokan nama/peran keluarga dan KUB yang unik.'),
      updated_at = now()
  FROM doc_targets t
  WHERE d.id = t.id
  RETURNING d.id, to_jsonb(d) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.id, 'DOCUMENT', u.id, 'APPROVE', 'system:verified_sacrament_family_linker', t.before_state, u.after_state,
       'Dokumen telah dipetakan ke Umat terkait melalui aturan identitas unik dan status relasi keluarga.',
       'verified-sacrament-document-' || u.id
FROM updated_docs u JOIN doc_targets t ON t.id = u.id;
