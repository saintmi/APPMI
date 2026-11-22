import 'dotenv/config';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import { neon } from '@neondatabase/serverless';
import { parseKkFields, parseMembers } from './kk-parser.mjs';

const expectedBranch = 'br-billowing-cherry-a11u5dsk';
const prefix = 'docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB/';
const root = resolve('docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB');
const batchId = 'IDENTITY_FIELD_RECONCILIATION_2026-11-23';
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL wajib diisi.');
if (process.env.MIGRATION_TARGET !== 'development' || process.env.EXPECTED_NEON_BRANCH_ID !== expectedBranch) {
  throw new Error('Ekstraksi field identitas hanya diizinkan pada Neon Development.');
}
const sql = neon(process.env.DATABASE_URL);
const [identity] = await sql`SELECT current_setting('neon.branch_id', true) AS branch_id, current_database() AS database_name`;
if (identity?.branch_id !== expectedBranch || identity.database_name !== 'neondb') {
  throw new Error('Target database mismatch; tidak ada data yang diubah.');
}

async function gitBlobSha1(filePath, size) {
  const hash = createHash('sha1');
  hash.update(Buffer.from('blob ' + size + '\0'));
  await new Promise((resolveHash, rejectHash) => {
    const stream = createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', rejectHash);
    stream.on('end', resolveHash);
  });
  return hash.digest('hex');
}
async function sha256File(filePath) {
  const hash = createHash('sha256');
  await new Promise((resolveHash, rejectHash) => {
    const stream = createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', rejectHash);
    stream.on('end', resolveHash);
  });
  return hash.digest('hex');
}
const digits = value => String(value || '').replace(/\D/g, '');
const norm = value => String(value || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const normKub = value => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function normalizeDate(value) {
  const text = String(value || '').trim();
  const match = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (!match) return text || null;
  return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
}
function field(doc, key, value, confidence, region, normalizeValue = null) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const normalized = normalizeValue ? normalizeValue(raw) : raw.replace(/\s+/g, ' ').trim();
  const id = 'field_' + createHash('sha256').update([doc.id, key].join('|')).digest('hex').slice(0, 24);
  return {
    id, dokumen_id: doc.id, field_key: key, raw_value: raw.slice(0, 1000),
    normalized_value: normalized ? String(normalized).slice(0, 1000) : null,
    confidence_percent: Number.isFinite(Number(confidence)) ? Math.max(0, Math.min(100, Number(confidence))) : null,
    page_number: 1, source_region: region, review_status: 'PENDING',
  };
}
function lineValue(text, labels) {
  const re = new RegExp('(?:^|\\n)\\s*(?:' + labels + ')\\s*[:：]?\\s*([^\\n]+)', 'i');
  const match = String(text || '').match(re);
  return match ? match[1].replace(/\s{2,}/g, ' ').trim() : '';
}
function parseKtp(text) {
  const raw = String(text || '');
  const nik = (raw.match(/\b\d{16}\b/) || [])[0] || '';
  const name = lineValue(raw, 'NAMA(?: LENGKAP)?');
  const birthLine = lineValue(raw, 'TEMPAT\\s*[/ ]?\\s*TGL\\s*LAHIR|TEMPAT TANGGAL LAHIR|TTL');
  let tempatLahir = '', tanggalLahir = '';
  const birthDate = birthLine.match(/\b\d{1,2}[-/]\d{1,2}[-/]\d{4}\b/);
  if (birthDate) {
    tanggalLahir = birthDate[0];
    tempatLahir = birthLine.slice(0, birthDate.index).replace(/[,;]+$/, '').trim();
  }
  const jenisKelamin = lineValue(raw, 'JENIS KELAMIN');
  const alamat = lineValue(raw, 'ALAMAT');
  const rtRw = lineValue(raw, 'RT\\s*[/ ]?\\s*RW');
  const kelurahan = lineValue(raw, 'KEL\\.?/DESA|KELURAHAN|DESA');
  const kecamatan = lineValue(raw, 'KECAMATAN');
  const agama = lineValue(raw, 'AGAMA');
  const statusPerkawinan = lineValue(raw, 'STATUS PERKAWINAN');
  const pekerjaan = lineValue(raw, 'PEKERJAAN');
  const kewarganegaraan = lineValue(raw, 'KEWARGANEGARAAN');
  return { nik, nama: name, tempatLahir, tanggalLahir, jenisKelamin, alamat, rtRw, kelurahan, kecamatan, agama, statusPerkawinan, pekerjaan, kewarganegaraan };
}
function addKkFields(doc, run, text, output) {
  const values = parseKkFields(text);
  const region = `kk-parser.mjs v2; OCR ${run.id}`;
  const mappings = [
    ['kk.nomor_kk', values.nomorKK, digits],
    ['kk.nama_kepala_keluarga', values.namaKepalaKeluarga, norm],
    ['kk.alamat', values.alamat, value => value.replace(/\s+/g, ' ').trim()],
    ['kk.rt_rw', values.rtRw, value => value.replace(/\s+/g, '').toUpperCase()],
    ['kk.kelurahan', values.kelurahan, norm],
    ['kk.kecamatan', values.kecamatan, norm],
    ['kk.kabupaten_kota', values.kabupaten, norm],
    ['kk.kode_pos', values.kodePos, digits],
    ['kk.provinsi', values.provinsi, norm],
    ['kk.tanggal_dikeluarkan', values.tglDikeluarkan, normalizeDate],
  ];
  for (const [key, value, normalizer] of mappings) {
    const item = field(doc, key, value, run.mean_confidence, region, normalizer);
    if (item) output.push(item);
  }
  const members = parseMembers(text);
  for (const member of members) {
    const index = String(member.index || members.indexOf(member) + 1).padStart(2, '0');
    const memberRegion = `${region}; anggota ${index}`;
    const entries = [
      ['nama', member.nama, norm],
      ['nik', member.nik, digits],
      ['jenis_kelamin', member.jenisKelamin, norm],
      ['tempat_lahir', member.tempatLahir, norm],
      ['tanggal_lahir', member.tanggalLahir, normalizeDate],
      ['agama', member.agama, norm],
      ['pendidikan', member.pendidikan, norm],
      ['pekerjaan', member.pekerjaan, norm],
      ['status_hubungan', member.statusHubungan, norm],
      ['status_perkawinan', member.statusPerkawinan, norm],
      ['golongan_darah', member.golonganDarah, norm],
    ];
    for (const [key, value, normalizer] of entries) {
      const item = field(doc, `kk.anggota_${index}.${key}`, value, run.mean_confidence, memberRegion, normalizer);
      if (item) output.push(item);
    }
  }
  return { fields: values, members };
}
function addKtpFields(doc, run, text, output) {
  const values = parseKtp(text);
  const region = `ktp-parser v1; OCR ${run.id}`;
  const mappings = [
    ['ktp.nik', values.nik, digits],
    ['ktp.nama', values.nama, norm],
    ['ktp.tempat_lahir', values.tempatLahir, norm],
    ['ktp.tanggal_lahir', values.tanggalLahir, normalizeDate],
    ['ktp.jenis_kelamin', values.jenisKelamin, norm],
    ['ktp.alamat', values.alamat, value => value.replace(/\s+/g, ' ').trim()],
    ['ktp.rt_rw', values.rtRw, value => value.replace(/\s+/g, '').toUpperCase()],
    ['ktp.kelurahan', values.kelurahan, norm],
    ['ktp.kecamatan', values.kecamatan, norm],
    ['ktp.agama', values.agama, norm],
    ['ktp.status_perkawinan', values.statusPerkawinan, norm],
    ['ktp.pekerjaan', values.pekerjaan, norm],
    ['ktp.kewarganegaraan', values.kewarganegaraan, norm],
  ];
  for (const [key, value, normalizer] of mappings) {
    const item = field(doc, key, value, run.mean_confidence, region, normalizer);
    if (item) output.push(item);
  }
  return values;
}
const docs = await sql`
  SELECT d.id,d.source_path,d.source_file_sha,d.file_size_bytes,d.kub,d.kategori_folder,
         r.id AS ocr_run_id,r.source_sha256,r.raw_text,r.char_count,r.mean_confidence,r.ocr_status
  FROM dokumen_sumber d
  JOIN LATERAL (
    SELECT id,source_sha256,raw_text,char_count,mean_confidence,ocr_status
    FROM dokumen_ocr_runs WHERE dokumen_id=d.id
    ORDER BY processed_at DESC LIMIT 1
  ) r ON true
  WHERE d.kategori_folder IN ('KK','KTP')
    AND r.ocr_status IN ('OCR_DONE','LOW_QUALITY')
    AND r.raw_text IS NOT NULL AND btrim(r.raw_text) <> ''
  ORDER BY d.kub,d.kategori_folder,d.id
`;
const umat = await sql`SELECT id,nama,kub,nik,id_kk FROM umat`;
const kk = await sql`SELECT id,nomor_kk,nama_kepala_keluarga,kub FROM kk`;
const existingMatches = await sql`SELECT DISTINCT dokumen_id FROM dokumen_umat_match`;
const existingMatchIds = new Set(existingMatches.map(row => row.dokumen_id));
const umatByNik = new Map();
const umatByNameKub = new Map();
for (const person of umat) {
  const n = digits(person.nik);
  if (n) { if (!umatByNik.has(n)) umatByNik.set(n, []); umatByNik.get(n).push(person); }
  const key = norm(person.nama) + '|' + normKub(person.kub);
  if (!umatByNameKub.has(key)) umatByNameKub.set(key, []);
  umatByNameKub.get(key).push(person);
}
const kkByNumberKub = new Map();
for (const family of kk) {
  const key = digits(family.nomor_kk) + '|' + normKub(family.kub);
  if (!kkByNumberKub.has(key)) kkByNumberKub.set(key, []);
  kkByNumberKub.get(key).push(family);
}
const report = {
  batch_id: batchId,
  generated_at: new Date().toISOString(),
  source_documents: docs.length,
  source_integrity_verified: 0,
  source_integrity_skipped: 0,
  field_candidates_prepared: 0,
  field_candidates_inserted: 0,
  match_candidates_prepared: 0,
  match_candidates_inserted: 0,
  matches_exact_nik: 0,
  matches_exact_kk_and_head: 0,
  matches_name_kub_confirmation: 0,
  matches_ambiguous: 0,
  documents_already_matched: 0,
  documents_without_match: 0,
  documents_without_parseable_fields: 0,
  canonical_umat_rows_changed: 0,
  canonical_kk_rows_changed: 0,
  canonical_peristiwa_rows_changed: 0,
  manual_review_required: true,
  source_files_modified: false,
};
const fieldsToInsert = [];
const matchesToInsert = [];
const notes = [];

for (const doc of docs) {
  try {
    const sourcePath = doc.source_path;
    if (typeof sourcePath !== 'string' || !sourcePath.startsWith(prefix) ||
        sourcePath.split('/').some(part => !part || part === '.' || part === '..') || sourcePath.includes('\\')) {
      throw new Error('source_path tidak aman');
    }
    const filePath = resolve(sourcePath);
    if (!filePath.startsWith(root + sep) || !existsSync(filePath)) throw new Error('file sumber tidak ditemukan');
    const size = statSync(filePath).size;
    const [gitSha, sha256] = await Promise.all([gitBlobSha1(filePath, size), sha256File(filePath)]);
    if (size !== Number(doc.file_size_bytes) || gitSha !== String(doc.source_file_sha).toLowerCase() ||
        sha256 !== String(doc.source_sha256).toLowerCase()) {
      report.source_integrity_skipped++;
      notes.push({ document_id: doc.id, outcome: 'SOURCE_INTEGRITY_SKIPPED' });
      continue;
    }
    report.source_integrity_verified++;
    const text = String(doc.raw_text || '');
    let parsed = null;
    if (doc.kategori_folder === 'KK') parsed = addKkFields(doc, doc, text, fieldsToInsert);
    if (doc.kategori_folder === 'KTP') parsed = addKtpFields(doc, doc, text, fieldsToInsert);
    if (!parsed || !fieldsToInsert.some(item => item.dokumen_id === doc.id)) {
      report.documents_without_parseable_fields++;
    }

    if (existingMatchIds.has(doc.id)) {
      report.documents_already_matched++;
      continue;
    }
    let candidate = null;
    let matchStatus = 'PENDING';
    let basis = '';
    let role = doc.kategori_folder === 'KK' ? 'KEPALA_KELUARGA' : 'SUBJEK';
    if (doc.kategori_folder === 'KTP') {
      const nik = digits(parsed?.nik);
      if (nik) {
        const matches = (umatByNik.get(nik) || []).filter(person => normKub(person.kub) === normKub(doc.kub));
        if (matches.length === 1) { candidate = matches[0]; basis = 'KTP_NIK_EXACT'; report.matches_exact_nik++; }
        else if (matches.length > 1) report.matches_ambiguous++;
      }
      if (!candidate && parsed?.nama) {
        const matches = umatByNameKub.get(norm(parsed.nama) + '|' + normKub(doc.kub)) || [];
        if (matches.length === 1) { candidate = matches[0]; basis = 'KTP_NAME_KUB_EXACT'; matchStatus = 'NEEDS_CONFIRMATION'; report.matches_name_kub_confirmation++; }
        else if (matches.length > 1) report.matches_ambiguous++;
      }
    } else if (doc.kategori_folder === 'KK') {
      const kkFields = parsed?.fields || {};
      const members = parsed?.members || [];
      const head = members.find(member => /KEPALA KELUARGA/i.test(member.statusHubungan || ''));
      const headName = kkFields.namaKepalaKeluarga || head?.nama || '';
      const headNik = digits(head?.nik);
      const familyRows = kkByNumberKub.get(digits(kkFields.nomorKK) + '|' + normKub(doc.kub)) || [];
      if (familyRows.length === 1 && norm(familyRows[0].nama_kepala_keluarga) === norm(headName)) {
        const persons = umat.filter(person => person.id_kk === familyRows[0].id && norm(person.nama) === norm(headName));
        if (persons.length === 1) { candidate = persons[0]; basis = 'KK_NUMBER_AND_HEAD_EXACT'; report.matches_exact_kk_and_head++; }
      }
      if (!candidate && headNik) {
        const matches = (umatByNik.get(headNik) || []).filter(person => normKub(person.kub) === normKub(doc.kub));
        if (matches.length === 1) { candidate = matches[0]; basis = 'KK_HEAD_NIK_EXACT'; report.matches_exact_nik++; }
        else if (matches.length > 1) report.matches_ambiguous++;
      }
      if (!candidate && headName) {
        const matches = umatByNameKub.get(norm(headName) + '|' + normKub(doc.kub)) || [];
        if (matches.length === 1) { candidate = matches[0]; basis = 'KK_HEAD_NAME_KUB_EXACT'; matchStatus = 'NEEDS_CONFIRMATION'; report.matches_name_kub_confirmation++; }
        else if (matches.length > 1) report.matches_ambiguous++;
      }
    }
    if (candidate) {
      const id = 'match_' + createHash('sha256').update([doc.id,candidate.id,role].join('|')).digest('hex').slice(0,24);
      matchesToInsert.push({
        id, dokumen_id: doc.id, id_umat: candidate.id, peran: role, dasar_pencocokan: basis,
        status_review: matchStatus,
        catatan: `Kandidat otomatis dari OCR ${doc.kategori_folder}; basis ${basis}; OCR confidence ${Number(doc.mean_confidence || 0).toFixed(2)}. Wajib verifikasi petugas; data canonical tidak diubah.`,
      });
    } else {
      report.documents_without_match++;
    }
  } catch (error) {
    report.source_integrity_skipped++;
    notes.push({ document_id: doc.id, outcome: 'PROCESS_ERROR', detail: error instanceof Error ? error.message : String(error) });
  }
}

async function insertFields(batch) {
  const payload = JSON.stringify(batch);
  const rows = await sql`
    INSERT INTO dokumen_ocr_field
      (id,dokumen_id,field_key,raw_value,normalized_value,confidence_percent,page_number,source_region,review_status)
    SELECT x.id,x.dokumen_id,x.field_key,x.raw_value,x.normalized_value,x.confidence_percent,x.page_number,x.source_region,x.review_status
    FROM jsonb_to_recordset(${payload}::jsonb) AS x(
      id text,dokumen_id text,field_key text,raw_value text,normalized_value text,
      confidence_percent double precision,page_number integer,source_region text,review_status text
    )
    ON CONFLICT (dokumen_id,field_key) DO UPDATE
      SET raw_value = EXCLUDED.raw_value,
          normalized_value = EXCLUDED.normalized_value,
          confidence_percent = EXCLUDED.confidence_percent,
          source_region = EXCLUDED.source_region
      WHERE dokumen_ocr_field.review_status = 'PENDING'
        AND COALESCE(EXCLUDED.confidence_percent,0) > COALESCE(dokumen_ocr_field.confidence_percent,0) + 1
    RETURNING id
  `;
  report.field_candidates_inserted += rows.length;
}
async function insertMatches(batch) {
  const payload = JSON.stringify(batch);
  const rows = await sql`
    INSERT INTO dokumen_umat_match
      (id,dokumen_id,id_umat,peran,dasar_pencocokan,status_review,catatan)
    SELECT x.id,x.dokumen_id,x.id_umat,x.peran,x.dasar_pencocokan,x.status_review,x.catatan
    FROM jsonb_to_recordset(${payload}::jsonb) AS x(
      id text,dokumen_id text,id_umat text,peran text,dasar_pencocokan text,status_review text,catatan text
    )
    ON CONFLICT (dokumen_id,id_umat,peran) DO NOTHING
    RETURNING id
  `;
  report.match_candidates_inserted += rows.length;
}
for (let i = 0; i < fieldsToInsert.length; i += 100) await insertFields(fieldsToInsert.slice(i, i + 100));
for (let i = 0; i < matchesToInsert.length; i += 100) await insertMatches(matchesToInsert.slice(i, i + 100));
report.field_candidates_prepared = fieldsToInsert.length;
report.match_candidates_prepared = matchesToInsert.length;
const [fieldQueue] = await sql`SELECT count(*)::int AS count FROM dokumen_ocr_field WHERE review_status IN ('PENDING','NEEDS_CONFIRMATION')`;
const [matchQueue] = await sql`SELECT count(*)::int AS count FROM dokumen_umat_match WHERE status_review IN ('PENDING','NEEDS_CONFIRMATION')`;
const [eventQueue] = await sql`SELECT count(*)::int AS count FROM dokumen_peristiwa_proposal WHERE status_review IN ('PENDING','NEEDS_CONFIRMATION')`;
report.manual_queue = {
  ocr_fields_pending: Number(fieldQueue?.count || 0),
  umat_matches_pending: Number(matchQueue?.count || 0),
  event_proposals_pending: Number(eventQueue?.count || 0),
};
report.candidate_notes = notes.slice(0, 100);
report.status = report.source_integrity_skipped ? 'PARTIAL_REVIEW_REQUIRED' : 'CANDIDATES_CREATED_MANUAL_REVIEW_REQUIRED';
await (await import('node:fs/promises')).writeFile(resolve('identity-field-reconciliation-report.json'), JSON.stringify(report, null, 2) + '\n');
process.stdout.write(`IDENTITY_RECONCILIATION|${JSON.stringify(report)}\n`);
if (report.source_integrity_skipped) process.exitCode = 1;
