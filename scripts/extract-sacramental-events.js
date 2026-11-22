import 'dotenv/config';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import { neon } from '@neondatabase/serverless';

const expectedBranch = 'br-billowing-cherry-a11u5dsk';
const sourcePrefix = 'docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB/';
const sourceRoot = resolve('docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB');
const batchId = 'SACRAMENTAL_EVENT_RECONCILIATION_2026-11-23-v2';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL wajib diisi.');
if (process.env.MIGRATION_TARGET !== 'development' || process.env.EXPECTED_NEON_BRANCH_ID !== expectedBranch) {
  throw new Error('Rekonsiliasi sakramen hanya diizinkan pada Neon Development.');
}
const sql = neon(process.env.DATABASE_URL);

const sleep = ms => new Promise(resolveSleep => setTimeout(resolveSleep, ms));
async function dbRetry(label, operation, attempts = 6) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try { return await operation(); }
    catch (error) {
      lastError = error;
      if (attempt === attempts) break;
      const delay = Math.min(30000, 1000 * (2 ** (attempt - 1)));
      process.stderr.write(`DB_RETRY|${label}|${attempt}/${attempts}|${delay}ms|${error instanceof Error ? error.message : String(error)}\n`);
      await sleep(delay);
    }
  }
  throw new Error(`Database operation failed after retries: ${label}: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

const [identity] = await dbRetry('branch identity', () => sql`SELECT current_setting('neon.branch_id', true) AS branch_id, current_database() AS database_name`);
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
const monthMap = {
  januari:1, jan:1, februari:2, feb:2, maret:3, mar:3, april:4, apr:4,
  mei:5, juni:6, jun:6, juli:7, jul:7, agustus:8, agu:8, ags:8,
  september:9, sep:9, oktober:10, okt:10, november:11, nov:11, desember:12, des:12,
};
function parseDateToken(line) {
  let match = String(line || '').match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/);
  if (match) return { raw: match[0], iso: `${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}` };
  match = String(line || '').match(/\b(\d{1,2})\s+(Januari|Jan|Februari|Feb|Maret|Mar|April|Apr|Mei|Juni|Jun|Juli|Jul|Agustus|Agu|Ags|September|Sep|Oktober|Okt|November|Nov|Desember|Des)\s+(\d{4})\b/i);
  if (match) return { raw: match[0], iso: `${match[3]}-${String(monthMap[match[2].toLowerCase()]).padStart(2,'0')}-${match[1].padStart(2,'0')}` };
  match = String(line || '').match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (match) return { raw: match[0], iso: `${match[1]}-${match[2].padStart(2,'0')}-${match[3].padStart(2,'0')}` };
  return null;
}
function findEventDate(text, eventKey) {
  const lines = String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const heading = {
    BAPTIS: /\b(BAPTIS|PERMANDIAN|DIPERMANDIKAN|DIBAPTIS|BAPTIZAT|BAPTIZATAIN)\b/i,
    KOMUNI: /\b(KOMUNI|KOMUNIO)\b/i,
    KRISMA: /\b(KRISMA|PENGUATAN|CONFIRMATA)\b/i,
    GEREJA: /\b(NIKAH|PERNIKAHAN|PERKAWINAN|MATRIMONIO|MENIKAH)\b/i,
    SIPIL: /\b(NIKAH\s*SIPIL|PERKAWINAN\s*SIPIL|AKTA\s*PERKAWINAN|CATATAN\s*SIPIL)\b/i,
    KEMATIAN: /\b(MENINGGAL|WAFAT|KEMATIAN)\b/i,
  };
  const other = {
    BAPTIS: /\b(KOMUNI|KRISMA|PENGUATAN|NIKAH|MATRIMONIO|MENINGGAL|WAFAT)\b/i,
    KOMUNI: /\b(BAPTIS|PERMANDIAN|KRISMA|PENGUATAN|NIKAH|MATRIMONIO|MENINGGAL|WAFAT)\b/i,
    KRISMA: /\b(BAPTIS|PERMANDIAN|KOMUNI|NIKAH|MATRIMONIO|MENINGGAL|WAFAT)\b/i,
    GEREJA: /\b(BAPTIS|PERMANDIAN|KOMUNI|KRISMA|PENGUATAN|MENINGGAL|WAFAT)\b/i,
    SIPIL: /\b(BAPTIS|PERMANDIAN|KOMUNI|KRISMA|PENGUATAN|MENINGGAL|WAFAT)\b/i,
    KEMATIAN: /\b(BAPTIS|PERMANDIAN|KOMUNI|KRISMA|PENGUATAN|NIKAH|MATRIMONIO)\b/i,
  };
  for (let i = 0; i < lines.length; i++) {
    if (!heading[eventKey].test(lines[i])) continue;
    if (/SURAT|KUTIPAN|BUKU|KEUSKUPAN/i.test(lines[i]) && !/TANGGAL|PADA/i.test(lines[i])) continue;
    for (let j = i; j < Math.min(lines.length, i + 10); j++) {
      if (j > i && other[eventKey].test(lines[j])) break;
      if (/LAHIR|KELAHIRAN/i.test(lines[j]) && !/BAPTIS/i.test(lines[j])) continue;
      const date = parseDateToken(lines[j]);
      if (!date) continue;
      const year = Number(date.iso.slice(0,4));
      if (year >= 1800 && year <= 2100) return date;
    }
  }
  return null;
}
function categoryIsCivil(folder, text) {
  return /NIKAH.*SIPIL|SIPIL.*NIKAH/i.test(String(folder || '')) ||
    /NIKAH\s*SIPIL|PERKAWINAN\s*SIPIL|AKTA\s*PERKAWINAN|CATATAN\s*SIPIL/i.test(String(text || ''));
}
function fieldId(docId, key) {
  return 'field_' + createHash('sha256').update([docId,key].join('|')).digest('hex').slice(0,24);
}
function fieldRow(doc, key, date) {
  const confidence = Number(doc.mean_confidence);
  return {
    id: fieldId(doc.id,key), dokumen_id: doc.id, field_key: key,
    raw_value: date.raw, normalized_value: date.iso,
    confidence_percent: Number.isFinite(confidence) ? Math.max(0,Math.min(100,confidence)) : null,
    page_number: 1, source_region: `event-date-context-parser v2; OCR ${doc.ocr_run_id}`,
    review_status: 'PENDING',
  };
}

const docs = await dbRetry('load OCR source docs', () => sql`
  SELECT d.id,d.source_path,d.source_file_sha,d.file_size_bytes,d.kub,d.kategori_folder,
         r.id AS ocr_run_id,r.source_sha256,r.raw_text,r.char_count,r.mean_confidence,r.ocr_status
  FROM dokumen_sumber d
  JOIN LATERAL (
    SELECT id,source_sha256,raw_text,char_count,mean_confidence,ocr_status
    FROM dokumen_ocr_runs WHERE dokumen_id=d.id ORDER BY processed_at DESC LIMIT 1
  ) r ON true
  WHERE (d.kategori_folder ILIKE '%BAPTIS%' OR d.kategori_folder ILIKE '%KOMUNI%' OR
         d.kategori_folder ILIKE '%KRISMA%' OR d.kategori_folder ILIKE '%NIKAH%' OR
         d.kategori_folder ILIKE '%KEMATIAN%')
    AND r.ocr_status IN ('OCR_DONE','LOW_QUALITY')
    AND r.raw_text IS NOT NULL AND btrim(r.raw_text) <> ''
  ORDER BY d.kub,d.kategori_folder,d.id
`);
const matchRows = await dbRetry('load Umat match candidates', () => sql`SELECT dokumen_id,id_umat,peran,status_review FROM dokumen_umat_match`);
const proposalRows = await dbRetry('load existing event proposals', () => sql`SELECT dokumen_id,jenis_peristiwa,tanggal FROM dokumen_peristiwa_proposal`);
const matchesByDoc = new Map();
for (const row of matchRows) {
  if (!matchesByDoc.has(row.dokumen_id)) matchesByDoc.set(row.dokumen_id, []);
  matchesByDoc.get(row.dokumen_id).push(row);
}
const existingKeys = new Set(proposalRows.map(row => `${row.dokumen_id}|${row.jenis_peristiwa}|${String(row.tanggal).slice(0,10)}`));
const eventSpecs = [
  { key:'BAPTIS', prefix:'baptis', type:'BAPTIS' },
  { key:'KOMUNI', prefix:'komuni_pertama', type:'KOMUNI PERTAMA' },
  { key:'KRISMA', prefix:'krisma', type:'KRISMA' },
  { key:'GEREJA', prefix:'perkawinan_gerejani', type:'PERKAWINAN GEREJANI' },
  { key:'SIPIL', prefix:'perkawinan_sipil', type:'PERKAWINAN SIPIL' },
  { key:'KEMATIAN', prefix:'kematian', type:null },
];
const fields = [];
const proposals = [];
const report = {
  batch_id:batchId, generated_at:new Date().toISOString(), source_documents:docs.length,
  source_integrity_verified:0, source_integrity_skipped:0,
  date_candidates_found:0, field_candidates_prepared:0, field_candidates_saved:0,
  event_proposals_prepared:0, event_proposals_saved:0,
  documents_without_identity_match:0, ambiguous_identity_matches:0, existing_proposals_skipped:0,
  category_event_mismatches:[], approved_proposals_canonical_matches:0,
  approved_proposals_without_canonical_match:[],
  canonical_umat_rows_changed:0, canonical_kk_rows_changed:0, canonical_peristiwa_rows_changed:0,
  source_files_modified:false, manual_review_required:true,
};
const notes = [];
const docsWithoutIdentityMatch = new Set();
for (const doc of docs) {
  try {
    if (typeof doc.source_path !== 'string' || !doc.source_path.startsWith(sourcePrefix) ||
        doc.source_path.split('/').some(part => !part || part === '.' || part === '..') || doc.source_path.includes('\\')) {
      throw new Error('source_path tidak aman');
    }
    const filePath = resolve(doc.source_path);
    if (!filePath.startsWith(sourceRoot + sep) || !existsSync(filePath)) throw new Error('file sumber tidak ditemukan');
    const size = statSync(filePath).size;
    const [gitSha, sha256] = await Promise.all([gitBlobSha1(filePath,size),sha256File(filePath)]);
    if (size !== Number(doc.file_size_bytes) || gitSha !== String(doc.source_file_sha).toLowerCase() ||
        sha256 !== String(doc.source_sha256).toLowerCase()) {
      report.source_integrity_skipped++;
      notes.push({document_id:doc.id,outcome:'SOURCE_INTEGRITY_SKIPPED'});
      continue;
    }
    report.source_integrity_verified++;
    const text = String(doc.raw_text || '');
    const civil = categoryIsCivil(doc.kategori_folder,text);
    const specs = eventSpecs.filter(spec => {
      if (spec.key === 'SIPIL') return civil;
      if (spec.key === 'GEREJA') return !civil;
      return true;
    });
    for (const spec of specs) {
      const date = findEventDate(text,spec.key);
      if (!date) continue;
      report.date_candidates_found++;
      const field = fieldRow(doc,`${spec.prefix}.tanggal`,date);
      fields.push(field);
      if (!spec.type) continue;
      const matches = matchesByDoc.get(doc.id) || [];
      const ids = [...new Set(matches.map(row => row.id_umat))];
      let idUmat = null, idPartner = null;
      if (ids.length === 1) idUmat = ids[0];
      else if (ids.length === 2 && (spec.type === 'PERKAWINAN GEREJANI' || spec.type === 'PERKAWINAN SIPIL')) {
        idUmat = ids[0]; idPartner = ids[1];
      } else if (ids.length > 1) report.ambiguous_identity_matches++;
      if (!idUmat) { docsWithoutIdentityMatch.add(doc.id); continue; }
      const key = `${doc.id}|${spec.type}|${date.iso}`;
      if (existingKeys.has(key)) { report.existing_proposals_skipped++; continue; }
      const allApproved = matches.length > 0 && matches.every(row => row.status_review === 'APPROVED');
      const id = 'event_' + createHash('sha256').update([doc.id,spec.type,date.iso,idUmat,idPartner || ''].join('|')).digest('hex').slice(0,24);
      proposals.push({
        id,dokumen_id:doc.id,id_umat:idUmat,id_umat_pasangan:idPartner,
        jenis_peristiwa:spec.type,tanggal:date.iso,lokasi:null,nomor_register:null,
        status_review:allApproved?'PENDING':'NEEDS_CONFIRMATION',
        catatan:`Kandidat OCR ${doc.ocr_run_id}; confidence ${Number(doc.mean_confidence || 0).toFixed(2)}; tanggal dari konteks bagian ${spec.key}; wajib verifikasi petugas; tidak mengubah peristiwa kanonik.`,
      });
      existingKeys.add(key);
    }
  } catch (error) {
    report.source_integrity_skipped++;
    notes.push({document_id:doc.id,outcome:'PROCESS_ERROR',detail:error instanceof Error?error.message:String(error)});
  }
}
async function saveFields(batch) {
  const payload = JSON.stringify(batch);
  const rows = await dbRetry('upsert OCR event date fields', () => sql`
    INSERT INTO dokumen_ocr_field
      (id,dokumen_id,field_key,raw_value,normalized_value,confidence_percent,page_number,source_region,review_status)
    SELECT x.id,x.dokumen_id,x.field_key,x.raw_value,x.normalized_value,x.confidence_percent,x.page_number,x.source_region,x.review_status
    FROM jsonb_to_recordset(${payload}::jsonb) AS x(
      id text,dokumen_id text,field_key text,raw_value text,normalized_value text,
      confidence_percent double precision,page_number integer,source_region text,review_status text
    )
    ON CONFLICT (dokumen_id,field_key) DO UPDATE
      SET raw_value=EXCLUDED.raw_value,normalized_value=EXCLUDED.normalized_value,
          confidence_percent=EXCLUDED.confidence_percent,source_region=EXCLUDED.source_region
      WHERE dokumen_ocr_field.review_status='PENDING'
        AND COALESCE(EXCLUDED.confidence_percent,0)>COALESCE(dokumen_ocr_field.confidence_percent,0)+1
    RETURNING id
  `);
  report.field_candidates_saved += rows.length;
}
async function saveProposals(batch) {
  const payload = JSON.stringify(batch);
  const rows = await dbRetry('insert event proposals', () => sql`
    INSERT INTO dokumen_peristiwa_proposal
      (id,dokumen_id,id_umat,id_umat_pasangan,jenis_peristiwa,tanggal,lokasi,nomor_register,status_review,catatan)
    SELECT x.id,x.dokumen_id,x.id_umat,x.id_umat_pasangan,x.jenis_peristiwa,x.tanggal,x.lokasi,x.nomor_register,x.status_review,x.catatan
    FROM jsonb_to_recordset(${payload}::jsonb) AS x(
      id text,dokumen_id text,id_umat text,id_umat_pasangan text,jenis_peristiwa text,
      tanggal date,lokasi text,nomor_register text,status_review text,catatan text
    )
    ON CONFLICT (id) DO NOTHING
    RETURNING id
  `);
  report.event_proposals_saved += rows.length;
}
for (let i=0;i<fields.length;i+=100) await saveFields(fields.slice(i,i+100));
for (let i=0;i<proposals.length;i+=100) await saveProposals(proposals.slice(i,i+100));
report.field_candidates_prepared = fields.length;
report.event_proposals_prepared = proposals.length;
report.documents_without_identity_match = docsWithoutIdentityMatch.size;
const mismatches = await dbRetry('audit proposal source categories', () => sql`
  SELECT p.id,p.jenis_peristiwa,p.status_review,d.kategori_folder
  FROM dokumen_peristiwa_proposal p JOIN dokumen_sumber d ON d.id=p.dokumen_id
  WHERE NOT (
    (p.jenis_peristiwa='BAPTIS' AND d.kategori_folder ILIKE '%BAPTIS%') OR
    (p.jenis_peristiwa='KOMUNI PERTAMA' AND d.kategori_folder ILIKE '%KOMUNI%') OR
    (p.jenis_peristiwa='KRISMA' AND d.kategori_folder ILIKE '%KRISMA%') OR
    (p.jenis_peristiwa='PERKAWINAN GEREJANI' AND d.kategori_folder ILIKE '%NIKAH%GEREJA%') OR
    (p.jenis_peristiwa='PERKAWINAN SIPIL' AND d.kategori_folder ILIKE '%NIKAH%SIPIL%')
  ) ORDER BY p.status_review,p.id
`);
report.category_event_mismatches = mismatches.map(row=>({id:row.id,event_type:row.jenis_peristiwa,source_category:row.kategori_folder,status:row.status_review}));
const approved = await dbRetry('audit approved proposals against canonical events', () => sql`
  SELECT p.id,EXISTS(
    SELECT 1 FROM peristiwa e
    WHERE e.id_umat=p.id_umat AND upper(trim(e.jenis))=upper(trim(p.jenis_peristiwa))
      AND CASE
        WHEN e.tanggal ~ '^[0-9]{2}/[0-9]{2}/[0-9]{4}$' THEN to_date(e.tanggal,'DD/MM/YYYY')
        WHEN e.tanggal ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN to_date(e.tanggal,'YYYY-MM-DD')
        ELSE NULL END=p.tanggal
  ) AS canonical_event_match
  FROM dokumen_peristiwa_proposal p WHERE p.status_review='APPROVED'
`);
report.approved_proposals_canonical_matches = approved.filter(row=>row.canonical_event_match).length;
report.approved_proposals_without_canonical_match = approved.filter(row=>!row.canonical_event_match).map(row=>row.id);
const [[fieldQueue],[matchQueue],[eventQueue]] = await Promise.all([
  dbRetry('count pending OCR fields',()=>sql`SELECT count(*)::int AS count FROM dokumen_ocr_field WHERE review_status IN ('PENDING','NEEDS_CONFIRMATION')`),
  dbRetry('count pending Umat matches',()=>sql`SELECT count(*)::int AS count FROM dokumen_umat_match WHERE status_review IN ('PENDING','NEEDS_CONFIRMATION')`),
  dbRetry('count pending event proposals',()=>sql`SELECT count(*)::int AS count FROM dokumen_peristiwa_proposal WHERE status_review IN ('PENDING','NEEDS_CONFIRMATION')`),
]);
report.manual_queue = {ocr_fields_pending:Number(fieldQueue?.count||0),umat_matches_pending:Number(matchQueue?.count||0),event_proposals_pending:Number(eventQueue?.count||0)};
report.notes = notes.slice(0,100);
report.status = report.source_integrity_skipped ? 'PARTIAL_REVIEW_REQUIRED' : 'SACRAMENTAL_CANDIDATES_CREATED_MANUAL_REVIEW_REQUIRED';
await (await import('node:fs/promises')).writeFile(resolve('sacramental-event-reconciliation-report.json'),JSON.stringify(report,null,2)+'\n');
process.stdout.write(`SACRAMENTAL_RECONCILIATION|${JSON.stringify(report)}\n`);
if (report.source_integrity_skipped) process.exitCode = 1;
