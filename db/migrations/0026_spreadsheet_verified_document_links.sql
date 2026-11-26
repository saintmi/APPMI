-- APPMI migration 0026: import explicitly verified document-to-Umat links from the owner's manually checked workbook.
-- Source: CATATAN SCAN OCR in spreadsheet 1CT6dkwI6XnnQMJOKdSLVvwcpL810WShUgiL7imPcCQo.
-- Only rows with a concrete Umat ID and a completed/partially completed verification status are included.
-- Duplicate copies and unresolved identity rows are intentionally excluded.
-- Canonical Umat values are never modified by this migration.

WITH mapping(file_name,id_umat) AS (VALUES
    ('CHARISTINA SELFANI RUNTU- SURAT PERMANDIAN.jpg', 'UM00001'),
    ('DANANG UMBARAN - SURAT PERMANDIAN.jpg', 'UM00003'),
    ('DANANG UMBARAN-SURAT PEMANDIAN ANAK KEDUA.jpg', 'UM00006'),
    ('DANANG UMBARAN-SURAT PERMANDIAN ANAK PERTAMA.jpg', 'UM00005'),
    ('DANANG UMBARAN-SURAT PERMANDIAN-ISTERI.jpg', 'UM00004'),
    ('DARIANUS EGAR - SURAT BAPTIS ISTRI.jpg', 'UM00008'),
    ('DARIANUS EGAR-SURAT BAPTIS.jpg', 'UM00007'),
    ('DAYAN NAIBAHO-SURAT BAPTIS ANAK KEDUA.jpg', 'UM00012'),
    ('DAYAN NAIBAHO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00011'),
    ('DAYAN NAIBAHO-SURAT PERMANDIAN.jpg', 'UM00009'),
    ('ENDANG YUDHANINGSIH-SURAT PERMANDIAN-ANAK.jpg', 'UM00017'),
    ('ENDANG YUDHANINGSIH-SURAT PERMANDIAN.jpg', 'UM00016'),
    ('IGNASIUS SUYATO-SURAT BAPTIS ANAK.jpg', 'UM00020'),
    ('IGNASIUS SUYATO-SURAT BAPTIS ISTERI.jpg', 'UM00019'),
    ('IGNASIUS SUYATO-SURAT BAPTIS.jpg', 'UM00018'),
    ('IGNATIUS BUDIARIYANTO-SURAT BAPTIS ISTERI.jpg', 'UM00022'),
    ('IGNATIUS BUDIARIYANTO-SURAT BAPTIS.jpg', 'UM00021'),
    ('JULIANA  BR GINTING- SURAT BAPTIS.jpg', 'UM00024'),
    ('LEILIYATI.S -SURAT BAPTIS-ANAK.jpg', 'UM00026'),
    ('MARTINUS APRIADI PUTRA -SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00030'),
    ('MARTINUS PRASETYO ADI NUGROHO- SURAT BAPTIS ISTERI.jpg', 'UM00033'),
    ('MARTINUS PRASETYO ADI NUGROHO-SURAT BAPTIS ANAK KEDUA.jpg', 'UM00035'),
    ('MARTINUS PRASETYO ADI NUGROHO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00034'),
    ('MEIVINASARI-SURAT PERMANDIAN.jpg', 'UM00038'),
    ('PETRUS NAUR-SURAT BAPTIS ISTERI.jpg', 'UM00040'),
    ('PETRUS NAUR-SURAT BAPTIS.jpg', 'UM00039'),
    ('RICKY PAULUS JOANNES- SURAT BAPTIS ANAK KEDUA.jpg', 'UM00050'),
    ('RICKY PAULUS JOHANNES LANGITAN- SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00049'),
    ('RINALDY VIATOR TARIGAN- SURAT BAPTIS ISTERI.jpg', 'UM00052'),
    ('RINALDY VIATOR TARIGAN-SURAT BAPTIS ANAK.jpg', 'UM00053'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT BAPTIS.jpg', 'UM00054'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT PERMANDIAN ANAK KEDUA.jpg', 'UM00057'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT PERMANDIAN-ANAK PERTAMA.jpg', 'UM00056'),
    ('STEFANUS KORO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00060'),
    ('STEFANUS KORO-SURAT PERMANDIAN ANAK KEDUA.jpg', 'UM00061'),
    ('STEFANUS KORO-SURAT PERMANDIAN-ISTERI.jpg', 'UM00059'),
    ('TEDY WIBOWO-SURAT BAPTIS ANAK.jpg', 'UM00064'),
    ('TEDY WIBOWO-SURAT BAPTIS.jpg', 'UM00062'),
    ('TEGUH WARDOYO- SURAT PERMANDIAN.jpg', 'UM00065'),
    ('TEGUH WARDOYO-SURAT PEEMANDIAN ANAK KEDUA.jpg', 'UM00068'),
    ('TEGUH WARDOYO-SURAT PERMANDIAN ANAK PERTAMA.jpg', 'UM00067'),
    ('TEGUH WARDOYO-SURAT PERMANDIAN-ISTERI.jpg', 'UM00066'),
    ('ULFAH- SURAT BAPTIS.jpg', 'UM00072')
),
resolved AS (
  SELECT m.file_name, m.id_umat, d.id AS dokumen_id
  FROM mapping m
  JOIN dokumen_sumber d
    ON lower(regexp_replace(d.source_path, '^.*/', '')) = lower(m.file_name)
   AND d.kub = 'KUB 1'
  JOIN umat u ON u.id = m.id_umat
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber'
   AND so.owner_id = d.id
   AND so.sync_status = 'VERIFIED'
)
SELECT 1 / CASE WHEN count(*) = 43 THEN 1 ELSE 0 END AS preflight
FROM resolved;

WITH mapping(file_name,id_umat) AS (VALUES
    ('CHARISTINA SELFANI RUNTU- SURAT PERMANDIAN.jpg', 'UM00001'),
    ('DANANG UMBARAN - SURAT PERMANDIAN.jpg', 'UM00003'),
    ('DANANG UMBARAN-SURAT PEMANDIAN ANAK KEDUA.jpg', 'UM00006'),
    ('DANANG UMBARAN-SURAT PERMANDIAN ANAK PERTAMA.jpg', 'UM00005'),
    ('DANANG UMBARAN-SURAT PERMANDIAN-ISTERI.jpg', 'UM00004'),
    ('DARIANUS EGAR - SURAT BAPTIS ISTRI.jpg', 'UM00008'),
    ('DARIANUS EGAR-SURAT BAPTIS.jpg', 'UM00007'),
    ('DAYAN NAIBAHO-SURAT BAPTIS ANAK KEDUA.jpg', 'UM00012'),
    ('DAYAN NAIBAHO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00011'),
    ('DAYAN NAIBAHO-SURAT PERMANDIAN.jpg', 'UM00009'),
    ('ENDANG YUDHANINGSIH-SURAT PERMANDIAN-ANAK.jpg', 'UM00017'),
    ('ENDANG YUDHANINGSIH-SURAT PERMANDIAN.jpg', 'UM00016'),
    ('IGNASIUS SUYATO-SURAT BAPTIS ANAK.jpg', 'UM00020'),
    ('IGNASIUS SUYATO-SURAT BAPTIS ISTERI.jpg', 'UM00019'),
    ('IGNASIUS SUYATO-SURAT BAPTIS.jpg', 'UM00018'),
    ('IGNATIUS BUDIARIYANTO-SURAT BAPTIS ISTERI.jpg', 'UM00022'),
    ('IGNATIUS BUDIARIYANTO-SURAT BAPTIS.jpg', 'UM00021'),
    ('JULIANA  BR GINTING- SURAT BAPTIS.jpg', 'UM00024'),
    ('LEILIYATI.S -SURAT BAPTIS-ANAK.jpg', 'UM00026'),
    ('MARTINUS APRIADI PUTRA -SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00030'),
    ('MARTINUS PRASETYO ADI NUGROHO- SURAT BAPTIS ISTERI.jpg', 'UM00033'),
    ('MARTINUS PRASETYO ADI NUGROHO-SURAT BAPTIS ANAK KEDUA.jpg', 'UM00035'),
    ('MARTINUS PRASETYO ADI NUGROHO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00034'),
    ('MEIVINASARI-SURAT PERMANDIAN.jpg', 'UM00038'),
    ('PETRUS NAUR-SURAT BAPTIS ISTERI.jpg', 'UM00040'),
    ('PETRUS NAUR-SURAT BAPTIS.jpg', 'UM00039'),
    ('RICKY PAULUS JOANNES- SURAT BAPTIS ANAK KEDUA.jpg', 'UM00050'),
    ('RICKY PAULUS JOHANNES LANGITAN- SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00049'),
    ('RINALDY VIATOR TARIGAN- SURAT BAPTIS ISTERI.jpg', 'UM00052'),
    ('RINALDY VIATOR TARIGAN-SURAT BAPTIS ANAK.jpg', 'UM00053'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT BAPTIS.jpg', 'UM00054'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT PERMANDIAN ANAK KEDUA.jpg', 'UM00057'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT PERMANDIAN-ANAK PERTAMA.jpg', 'UM00056'),
    ('STEFANUS KORO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00060'),
    ('STEFANUS KORO-SURAT PERMANDIAN ANAK KEDUA.jpg', 'UM00061'),
    ('STEFANUS KORO-SURAT PERMANDIAN-ISTERI.jpg', 'UM00059'),
    ('TEDY WIBOWO-SURAT BAPTIS ANAK.jpg', 'UM00064'),
    ('TEDY WIBOWO-SURAT BAPTIS.jpg', 'UM00062'),
    ('TEGUH WARDOYO- SURAT PERMANDIAN.jpg', 'UM00065'),
    ('TEGUH WARDOYO-SURAT PEEMANDIAN ANAK KEDUA.jpg', 'UM00068'),
    ('TEGUH WARDOYO-SURAT PERMANDIAN ANAK PERTAMA.jpg', 'UM00067'),
    ('TEGUH WARDOYO-SURAT PERMANDIAN-ISTERI.jpg', 'UM00066'),
    ('ULFAH- SURAT BAPTIS.jpg', 'UM00072')
),
resolved AS (
  SELECT m.file_name, m.id_umat, d.id AS dokumen_id
  FROM mapping m
  JOIN dokumen_sumber d
    ON lower(regexp_replace(d.source_path, '^.*/', '')) = lower(m.file_name)
   AND d.kub = 'KUB 1'
  JOIN umat u ON u.id = m.id_umat
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber'
   AND so.owner_id = d.id
   AND so.sync_status = 'VERIFIED'
),
targets AS MATERIALIZED (
  SELECT dm.id, dm.dokumen_id, dm.id_umat, to_jsonb(dm) AS before_state
  FROM dokumen_umat_match dm
  JOIN resolved r ON r.dokumen_id = dm.dokumen_id AND r.id_umat = dm.id_umat
),
updated AS (
  UPDATE dokumen_umat_match dm
  SET status_review = 'APPROVED',
      dasar_pencocokan = 'SPREADSHEET_MANUAL_VERIFIED:1CT6dkwI6XnnQMJOKdSLVvwcpL810WShUgiL7imPcCQo:CATATAN SCAN OCR',
      catatan = concat_ws(' | ', NULLIF(dm.catatan, ''), 'Relasi diverifikasi manual; sumber workbook CATATAN SCAN OCR.'),
      reviewed_by = 'spreadsheet_import:1CT6dkwI6XnnQMJOKdSLVvwcpL810WShUgiL7imPcCQo',
      reviewed_at = now()
  FROM targets t
  WHERE dm.id = t.id
  RETURNING dm.id, dm.dokumen_id, dm.id_umat, dm.peran, to_jsonb(dm) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.dokumen_id, 'MATCH', u.id, 'APPROVE', 'spreadsheet_import:1CT6dkwI6XnnQMJOKdSLVvwcpL810WShUgiL7imPcCQo', t.before_state, u.after_state,
       'Relasi Umat disahkan dari daftar scan yang telah diperiksa manual pemilik aplikasi.',
       'spreadsheet-verified-match-' || u.id
FROM updated u
JOIN targets t ON t.id = u.id;

WITH mapping(file_name,id_umat) AS (VALUES
    ('CHARISTINA SELFANI RUNTU- SURAT PERMANDIAN.jpg', 'UM00001'),
    ('DANANG UMBARAN - SURAT PERMANDIAN.jpg', 'UM00003'),
    ('DANANG UMBARAN-SURAT PEMANDIAN ANAK KEDUA.jpg', 'UM00006'),
    ('DANANG UMBARAN-SURAT PERMANDIAN ANAK PERTAMA.jpg', 'UM00005'),
    ('DANANG UMBARAN-SURAT PERMANDIAN-ISTERI.jpg', 'UM00004'),
    ('DARIANUS EGAR - SURAT BAPTIS ISTRI.jpg', 'UM00008'),
    ('DARIANUS EGAR-SURAT BAPTIS.jpg', 'UM00007'),
    ('DAYAN NAIBAHO-SURAT BAPTIS ANAK KEDUA.jpg', 'UM00012'),
    ('DAYAN NAIBAHO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00011'),
    ('DAYAN NAIBAHO-SURAT PERMANDIAN.jpg', 'UM00009'),
    ('ENDANG YUDHANINGSIH-SURAT PERMANDIAN-ANAK.jpg', 'UM00017'),
    ('ENDANG YUDHANINGSIH-SURAT PERMANDIAN.jpg', 'UM00016'),
    ('IGNASIUS SUYATO-SURAT BAPTIS ANAK.jpg', 'UM00020'),
    ('IGNASIUS SUYATO-SURAT BAPTIS ISTERI.jpg', 'UM00019'),
    ('IGNASIUS SUYATO-SURAT BAPTIS.jpg', 'UM00018'),
    ('IGNATIUS BUDIARIYANTO-SURAT BAPTIS ISTERI.jpg', 'UM00022'),
    ('IGNATIUS BUDIARIYANTO-SURAT BAPTIS.jpg', 'UM00021'),
    ('JULIANA  BR GINTING- SURAT BAPTIS.jpg', 'UM00024'),
    ('LEILIYATI.S -SURAT BAPTIS-ANAK.jpg', 'UM00026'),
    ('MARTINUS APRIADI PUTRA -SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00030'),
    ('MARTINUS PRASETYO ADI NUGROHO- SURAT BAPTIS ISTERI.jpg', 'UM00033'),
    ('MARTINUS PRASETYO ADI NUGROHO-SURAT BAPTIS ANAK KEDUA.jpg', 'UM00035'),
    ('MARTINUS PRASETYO ADI NUGROHO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00034'),
    ('MEIVINASARI-SURAT PERMANDIAN.jpg', 'UM00038'),
    ('PETRUS NAUR-SURAT BAPTIS ISTERI.jpg', 'UM00040'),
    ('PETRUS NAUR-SURAT BAPTIS.jpg', 'UM00039'),
    ('RICKY PAULUS JOANNES- SURAT BAPTIS ANAK KEDUA.jpg', 'UM00050'),
    ('RICKY PAULUS JOHANNES LANGITAN- SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00049'),
    ('RINALDY VIATOR TARIGAN- SURAT BAPTIS ISTERI.jpg', 'UM00052'),
    ('RINALDY VIATOR TARIGAN-SURAT BAPTIS ANAK.jpg', 'UM00053'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT BAPTIS.jpg', 'UM00054'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT PERMANDIAN ANAK KEDUA.jpg', 'UM00057'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT PERMANDIAN-ANAK PERTAMA.jpg', 'UM00056'),
    ('STEFANUS KORO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00060'),
    ('STEFANUS KORO-SURAT PERMANDIAN ANAK KEDUA.jpg', 'UM00061'),
    ('STEFANUS KORO-SURAT PERMANDIAN-ISTERI.jpg', 'UM00059'),
    ('TEDY WIBOWO-SURAT BAPTIS ANAK.jpg', 'UM00064'),
    ('TEDY WIBOWO-SURAT BAPTIS.jpg', 'UM00062'),
    ('TEGUH WARDOYO- SURAT PERMANDIAN.jpg', 'UM00065'),
    ('TEGUH WARDOYO-SURAT PEEMANDIAN ANAK KEDUA.jpg', 'UM00068'),
    ('TEGUH WARDOYO-SURAT PERMANDIAN ANAK PERTAMA.jpg', 'UM00067'),
    ('TEGUH WARDOYO-SURAT PERMANDIAN-ISTERI.jpg', 'UM00066'),
    ('ULFAH- SURAT BAPTIS.jpg', 'UM00072')
),
resolved AS (
  SELECT m.file_name, m.id_umat, d.id AS dokumen_id
  FROM mapping m
  JOIN dokumen_sumber d
    ON lower(regexp_replace(d.source_path, '^.*/', '')) = lower(m.file_name)
   AND d.kub = 'KUB 1'
  JOIN umat u ON u.id = m.id_umat
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber'
   AND so.owner_id = d.id
   AND so.sync_status = 'VERIFIED'
),
inserted AS (
  INSERT INTO dokumen_umat_match
    (id, dokumen_id, id_umat, peran, dasar_pencocokan, status_review, catatan, reviewed_by, reviewed_at, created_at)
  SELECT gen_random_uuid()::text, r.dokumen_id, r.id_umat, 'SUBJEK', 'SPREADSHEET_MANUAL_VERIFIED:1CT6dkwI6XnnQMJOKdSLVvwcpL810WShUgiL7imPcCQo:CATATAN SCAN OCR',
         'APPROVED', 'Relasi diverifikasi manual; sumber workbook CATATAN SCAN OCR.',
         'spreadsheet_import:1CT6dkwI6XnnQMJOKdSLVvwcpL810WShUgiL7imPcCQo', now(), now()
  FROM resolved r
  WHERE NOT EXISTS (
    SELECT 1 FROM dokumen_umat_match dm
    WHERE dm.dokumen_id = r.dokumen_id AND dm.id_umat = r.id_umat
  )
  ON CONFLICT (dokumen_id, id_umat, peran) DO NOTHING
  RETURNING id, dokumen_id, id_umat, peran
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT i.dokumen_id, 'MATCH', i.id, 'APPROVE', 'spreadsheet_import:1CT6dkwI6XnnQMJOKdSLVvwcpL810WShUgiL7imPcCQo', NULL, to_jsonb(i),
       'Relasi Umat baru dibuat dan disahkan dari workbook yang telah diperiksa manual.',
       'spreadsheet-verified-match-' || i.id
FROM inserted i;

WITH mapping(file_name,id_umat) AS (VALUES
    ('CHARISTINA SELFANI RUNTU- SURAT PERMANDIAN.jpg', 'UM00001'),
    ('DANANG UMBARAN - SURAT PERMANDIAN.jpg', 'UM00003'),
    ('DANANG UMBARAN-SURAT PEMANDIAN ANAK KEDUA.jpg', 'UM00006'),
    ('DANANG UMBARAN-SURAT PERMANDIAN ANAK PERTAMA.jpg', 'UM00005'),
    ('DANANG UMBARAN-SURAT PERMANDIAN-ISTERI.jpg', 'UM00004'),
    ('DARIANUS EGAR - SURAT BAPTIS ISTRI.jpg', 'UM00008'),
    ('DARIANUS EGAR-SURAT BAPTIS.jpg', 'UM00007'),
    ('DAYAN NAIBAHO-SURAT BAPTIS ANAK KEDUA.jpg', 'UM00012'),
    ('DAYAN NAIBAHO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00011'),
    ('DAYAN NAIBAHO-SURAT PERMANDIAN.jpg', 'UM00009'),
    ('ENDANG YUDHANINGSIH-SURAT PERMANDIAN-ANAK.jpg', 'UM00017'),
    ('ENDANG YUDHANINGSIH-SURAT PERMANDIAN.jpg', 'UM00016'),
    ('IGNASIUS SUYATO-SURAT BAPTIS ANAK.jpg', 'UM00020'),
    ('IGNASIUS SUYATO-SURAT BAPTIS ISTERI.jpg', 'UM00019'),
    ('IGNASIUS SUYATO-SURAT BAPTIS.jpg', 'UM00018'),
    ('IGNATIUS BUDIARIYANTO-SURAT BAPTIS ISTERI.jpg', 'UM00022'),
    ('IGNATIUS BUDIARIYANTO-SURAT BAPTIS.jpg', 'UM00021'),
    ('JULIANA  BR GINTING- SURAT BAPTIS.jpg', 'UM00024'),
    ('LEILIYATI.S -SURAT BAPTIS-ANAK.jpg', 'UM00026'),
    ('MARTINUS APRIADI PUTRA -SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00030'),
    ('MARTINUS PRASETYO ADI NUGROHO- SURAT BAPTIS ISTERI.jpg', 'UM00033'),
    ('MARTINUS PRASETYO ADI NUGROHO-SURAT BAPTIS ANAK KEDUA.jpg', 'UM00035'),
    ('MARTINUS PRASETYO ADI NUGROHO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00034'),
    ('MEIVINASARI-SURAT PERMANDIAN.jpg', 'UM00038'),
    ('PETRUS NAUR-SURAT BAPTIS ISTERI.jpg', 'UM00040'),
    ('PETRUS NAUR-SURAT BAPTIS.jpg', 'UM00039'),
    ('RICKY PAULUS JOANNES- SURAT BAPTIS ANAK KEDUA.jpg', 'UM00050'),
    ('RICKY PAULUS JOHANNES LANGITAN- SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00049'),
    ('RINALDY VIATOR TARIGAN- SURAT BAPTIS ISTERI.jpg', 'UM00052'),
    ('RINALDY VIATOR TARIGAN-SURAT BAPTIS ANAK.jpg', 'UM00053'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT BAPTIS.jpg', 'UM00054'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT PERMANDIAN ANAK KEDUA.jpg', 'UM00057'),
    ('SAUT PERLINDUNGAN SITANGGANG-SURAT PERMANDIAN-ANAK PERTAMA.jpg', 'UM00056'),
    ('STEFANUS KORO-SURAT BAPTIS ANAK PERTAMA.jpg', 'UM00060'),
    ('STEFANUS KORO-SURAT PERMANDIAN ANAK KEDUA.jpg', 'UM00061'),
    ('STEFANUS KORO-SURAT PERMANDIAN-ISTERI.jpg', 'UM00059'),
    ('TEDY WIBOWO-SURAT BAPTIS ANAK.jpg', 'UM00064'),
    ('TEDY WIBOWO-SURAT BAPTIS.jpg', 'UM00062'),
    ('TEGUH WARDOYO- SURAT PERMANDIAN.jpg', 'UM00065'),
    ('TEGUH WARDOYO-SURAT PEEMANDIAN ANAK KEDUA.jpg', 'UM00068'),
    ('TEGUH WARDOYO-SURAT PERMANDIAN ANAK PERTAMA.jpg', 'UM00067'),
    ('TEGUH WARDOYO-SURAT PERMANDIAN-ISTERI.jpg', 'UM00066'),
    ('ULFAH- SURAT BAPTIS.jpg', 'UM00072')
),
resolved AS (
  SELECT DISTINCT d.id AS dokumen_id
  FROM mapping m
  JOIN dokumen_sumber d
    ON lower(regexp_replace(d.source_path, '^.*/', '')) = lower(m.file_name)
   AND d.kub = 'KUB 1'
  JOIN umat u ON u.id = m.id_umat
  JOIN storage_objects so
    ON so.owner_type = 'dokumen_sumber'
   AND so.owner_id = d.id
   AND so.sync_status = 'VERIFIED'
  JOIN dokumen_umat_match dm
    ON dm.dokumen_id = d.id AND dm.id_umat = m.id_umat AND dm.status_review = 'APPROVED'
),
targets AS MATERIALIZED (
  SELECT d.id, to_jsonb(d) AS before_state
  FROM dokumen_sumber d JOIN resolved r ON r.dokumen_id = d.id
  WHERE d.review_status <> 'APPROVED'
),
updated AS (
  UPDATE dokumen_sumber d
  SET review_status = 'APPROVED',
      notes = concat_ws(' | ', NULLIF(d.notes, ''), 'Pemeriksaan manual dan relasi Umat diimpor dari workbook CATATAN SCAN OCR.'),
      updated_at = now()
  FROM targets t
  WHERE d.id = t.id
  RETURNING d.id, to_jsonb(d) AS after_state
)
INSERT INTO dokumen_review_audit
  (dokumen_id, entity_type, entity_id, action, actor, before_state, after_state, note, request_id)
SELECT u.id, 'DOCUMENT', u.id, 'APPROVE', 'spreadsheet_import:1CT6dkwI6XnnQMJOKdSLVvwcpL810WShUgiL7imPcCQo', t.before_state, u.after_state,
       'Dokumen dinyatakan telah diperiksa manual berdasarkan workbook yang diberikan pemilik aplikasi.',
       'spreadsheet-verified-document-' || u.id
FROM updated u
JOIN targets t ON t.id = u.id;
