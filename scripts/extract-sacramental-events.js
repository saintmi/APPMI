import 'dotenv/config';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import { neon } from '@neondatabase/serverless';

const expectedBranch = 'br-billowing-cherry-a11u5dsk';
const prefix = 'docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB/';
const root = resolve('docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB');
const batchId = 'SACRAMENTAL_EVENT_RECONCILIATION_2026-11-23';
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL wajib diisi.');
if (process.env.MIGRATION_TARGET !== 'development' || process.env.EXPECTED_NEON_BRANCH_ID !== expectedBranch) {
  throw new Error('Ekstraksi proposal sakramen hanya diizinkan pada Neon Development.');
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
const norm = value => String(value || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function normalizeDate(value) {
  const raw = String(value || '').trim();
  let m = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  m = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  return null;
}
function lineValue(text, labels) {
  const re = new RegExp('(?:^|\\n)\\s*(?:' + labels + ')\\s*[:：-]?\\s*([^\\n]+)', 'i');
  const match = String(text || '').match(re);
  return match ? match[1].replace(/\s{2,}/g,' ').trim().slice(0,300) : '';
}
function dateValue(text, labels) {
  const line = lineValue(text, labels);
  const match = line.match(/\b(?:\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}[-/.]\d{1,2}[-/.]\d{1,2})\b/);
  if (!match) return null;
  const iso = normalizeDate(match[0]);
  if (!iso) return null;
  const year = Number(iso.slice(0,4));
  if (year < 1800 || year > 2100) return null;
  return { raw: match[0], iso };
}
function categoryInfo(folder) {
  const cat = String(folder || '').toUpperCase();
  if (cat.includes('BAPTIS')) return { prefix:'baptis', eventType:'BAPTIS', dateLabels:'TANGGAL\\s*(?:PEMBAPTISAN|BAPTIS)|TGL\\.?\\s*(?:PEMBAPTISAN|BAPTIS)|DIBAPTIS(?:KAN)?\\s*(?:PADA|TANGGAL)' };
  if (cat.includes('KOMUNI')) return { prefix:'komuni_pertama', eventType:'KOMUNI PERTAMA', dateLabels:'TANGGAL\\s*(?:KOMUNI(?:\\s*PERTAMA)?|PENERIMAAN\\s*KOMUNI)|TGL\\.?\\s*KOMUNI|KOMUNI\\s*PERTAMA\\s*(?:PADA|TANGGAL)' };
  if (cat.includes('KRISMA')) return { prefix:'krisma', eventType:'KRISMA', dateLabels:'TANGGAL\\s*(?:PENERIMAAN\\s*)?KRISMA|TGL\\.?\\s*KRISMA|DITERIMA\\s*KRISMA\\s*(?:PADA|TANGGAL)' };
  if (cat.includes('NIKAH') && cat.includes('GEREJA')) return { prefix:'perkawinan_gerejani', eventType:'PERKAWINAN GEREJANI', dateLabels:'TANGGAL\\s*(?:PERKAWINAN|PERNIKAHAN|PEMBERKATAN)|TGL\\.?\\s*(?:PERKAWINAN|PERNIKAHAN)|DIBERKATI\\s*(?:PADA|TANGGAL)' };
  if (cat.includes('NIKAH') && cat.includes('SIPIL')) return { prefix:'perkawinan_sipil', eventType:'PERKAWINAN SIPIL', dateLabels:'TANGGAL\\s*(?:PERKAWINAN\\s*SIPIL|PENCATATAN\\s*PERKAWINAN|PERKAWINAN)|TGL\\.?\\s*PERKAWINAN|TANGGAL\\s*AKTA' };
  if (cat.includes('KEMATIAN')) return { prefix:'kematian', eventType:null, dateLabels:'TANGGAL\\s*(?:MENINGGAL|KEMATIAN)|TGL\\.?\\s*(?:MENINGGAL|KEMATIAN)|WAFAT\\s*(?:PADA|TANGGAL)' };
  return null;
}
function makeField(doc, run, key, value, normalizer = null) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const normalized = normalizer ? normalizer(raw) : raw.replace(/\s+/g,' ').trim();
  return {
    id:'field_' + createHash('sha256').update([doc.id,key].join('|')).digest('hex').slice(0,24),
    dokumen_id:doc.id,field_key:key,raw_value:raw.slice(0,1000),
    normalized_value:normalized ? String(normalized).slice(0,1000) : null,
    confidence_percent:Number.isFinite(Number(run.mean_confidence)) ? Math.max(0,Math.min(100,Number(run.mean_confidence))) : null,
    page_number:1,source_region:`sacramental-label-parser v1; OCR ${run.ocr_run_id}`,review_status:'PENDING',
  };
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
  WHERE (d.kategori_folder ILIKE '%BAPTIS%' OR d.kategori_folder ILIKE '%KOMUNI%' OR
         d.kategori_folder ILIKE '%KRISMA%' OR d.kategori_folder ILIKE '%NIKAH%' OR
         d.kategori_folder ILIKE '%KEMATIAN%')
    AND r.ocr_status IN ('OCR_DONE','LOW_QUALITY')
    AND r.raw_text IS NOT NULL AND btrim(r.raw_text) <> ''
  ORDER BY d.kub,d.kategori_folder,d.id
`;
const matchRows = await sql`SELECT dokumen_id,id_umat,peran,status_review FROM dokumen_umat_match`;
const proposalRows = await sql`SELECT dokumen_id,jenis_peristiwa,tanggal FROM dokumen_peristiwa_proposal`;
const matchesByDoc = new Map();
for (const row of matchRows) {
  if (!matchesByDoc.has(row.dokumen_id)) matchesByDoc.set(row.dokumen_id,[]);
  matchesByDoc.get(row.dokumen_id).push(row);
}
const existingProposalKeys = new Set(proposalRows.map(row => `${row.dokumen_id}|${row.jenis_peristiwa}|${String(row.tanggal).slice(0,10)}`));
const fields = [];
const proposals = [];
const report = {
  batch_id:batchId,generated_at:new Date().toISOString(),source_documents:docs.length,
  source_integrity_verified:0,source_integrity_skipped:0,
  field_candidates_prepared:0,field_candidates_saved:0,
  event_proposals_prepared:0,event_proposals_saved:0,
  documents_without_explicit_date:0,documents_without_identity_match:0,
  ambiguous_identity_matches:0,existing_proposals_skipped:0,
  category_event_mismatches:[],approved_proposal_canonical_matches:[],
  canonical_umat_rows_changed:0,canonical_kk_rows_changed:0,canonical_peristiwa_rows_changed:0,
  source_files_modified:false,manual_review_required:true,
};
const notes = [];
for (const doc of docs) {
  try {
    if (typeof doc.source_path !== 'string' || !doc.source_path.startsWith(prefix) ||
        doc.source_path.split('/').some(part => !part || part==='.' || part==='..') || doc.source_path.includes('\\')) {
      throw new Error('source_path tidak aman');
    }
    const filePath=resolve(doc.source_path);
    if (!filePath.startsWith(root+sep) || !existsSync(filePath)) throw new Error('file sumber tidak ditemukan');
    const size=statSync(filePath).size;
    const [gitSha,sha256]=await Promise.all([gitBlobSha1(filePath,size),sha256File(filePath)]);
    if(size!==Number(doc.file_size_bytes)||gitSha!==String(doc.source_file_sha).toLowerCase()||sha256!==String(doc.source_sha256).toLowerCase()){
      report.source_integrity_skipped++;notes.push({document_id:doc.id,outcome:'SOURCE_INTEGRITY_SKIPPED'});continue;
    }
    report.source_integrity_verified++;
    const info=categoryInfo(doc.kategori_folder);
    if(!info) continue;
    const text=String(doc.raw_text||'');
    const prefixKey=info.prefix;
    let name='',nameSuami='',nameIstri='',nameAyah='',nameIbu='',location='',register='';
    if(info.eventType==='BAPTIS'){
      name=lineValue(text,'NAMA\\s*(?:ANAK|YANG\\s*DIBAPTIS|BAPTISAN|PENERIMA)');
      nameAyah=lineValue(text,'NAMA\\s*AYAH|AYAH');
      nameIbu=lineValue(text,'NAMA\\s*IBU|IBU');
      location=lineValue(text,'TEMPAT\\s*(?:BAPTIS|PEMBAPTISAN)|GEREJA|PAROKI');
      register=lineValue(text,'NOMOR\\s*(?:REGISTER|REGISTRASI)|NO\\.?\\s*(?:REGISTER|REG)');
    } else if(info.eventType==='KOMUNI PERTAMA'){
      name=lineValue(text,'NAMA\\s*(?:PENERIMA|ANAK|YANG\\s*MENERIMA\\s*KOMUNI)');
      location=lineValue(text,'TEMPAT\\s*KOMUNI|GEREJA|PAROKI');
      register=lineValue(text,'NOMOR\\s*(?:REGISTER|REGISTRASI)|NO\\.?\\s*(?:REGISTER|REG)');
    } else if(info.eventType==='KRISMA'){
      name=lineValue(text,'NAMA\\s*(?:KRISMA|PENERIMA|YANG\\s*MENERIMA\\s*KRISMA)');
      location=lineValue(text,'TEMPAT\\s*KRISMA|GEREJA|PAROKI');
      register=lineValue(text,'NOMOR\\s*(?:REGISTER|REGISTRASI)|NO\\.?\\s*(?:REGISTER|REG)');
    } else if(info.eventType==='PERKAWINAN GEREJANI'||info.eventType==='PERKAWINAN SIPIL'){
      nameSuami=lineValue(text,'NAMA\\s*SUAMI|NAMA\\s*MEMPELAI\\s*PRIA|MEMPELAI\\s*PRIA');
      nameIstri=lineValue(text,'NAMA\\s*ISTRI|NAMA\\s*MEMPELAI\\s*WANITA|MEMPELAI\\s*WANITA');
      location=lineValue(text,'TEMPAT\\s*(?:PERKAWINAN|PEMBERKATAN|PENCATATAN)|GEREJA|PAROKI|KANTOR\\s*CATATAN\\s*SIPIL');
      register=lineValue(text,'NOMOR\\s*(?:REGISTER|REGISTRASI|AKTA)|NO\\.?\\s*(?:REGISTER|REG|AKTA)');
    } else if(info.prefix==='kematian'){
      name=lineValue(text,'NAMA\\s*(?:JENAZAH|ALMARHUM|YANG\\s*MENINGGAL)');
      location=lineValue(text,'TEMPAT\\s*(?:MENINGGAL|KEMATIAN)');
      register=lineValue(text,'NOMOR\\s*(?:AKTA\\s*)?KEMATIAN|NO\\.?\\s*AKTA');
    }
    const date=dateValue(text,info.dateLabels);
    const fieldValues=[
      [`${prefixKey}.nama`,name,norm],
      [`${prefixKey}.nama_suami`,nameSuami,norm],
      [`${prefixKey}.nama_istri`,nameIstri,norm],
      [`${prefixKey}.nama_ayah`,nameAyah,norm],
      [`${prefixKey}.nama_ibu`,nameIbu,norm],
      [`${prefixKey}.tanggal`,date?.raw,date?normalizeDate:null],
      [`${prefixKey}.tempat`,location,norm],
      [`${prefixKey}.nomor_register`,register,value=>value.replace(/\s+/g,' ').trim()],
    ];
    for(const [key,value,normalizer] of fieldValues){
      const item=makeField(doc,doc,key,value,normalizer);
      if(item) fields.push(item);
    }
    if(!date){report.documents_without_explicit_date++;continue;}
    if(!info.eventType) continue;
    const matches=(matchesByDoc.get(doc.id)||[]);
    const uniqueIds=[...new Set(matches.map(m=>m.id_umat))];
    let idUmat=null,idPartner=null;
    if(uniqueIds.length===1) idUmat=uniqueIds[0];
    else if(uniqueIds.length===2 && (info.eventType==='PERKAWINAN GEREJANI'||info.eventType==='PERKAWINAN SIPIL')){
      idUmat=uniqueIds[0];idPartner=uniqueIds[1];
    } else if(uniqueIds.length>2) report.ambiguous_identity_matches++;
    if(!idUmat){report.documents_without_identity_match++;continue;}
    const key=`${doc.id}|${info.eventType}|${date.iso}`;
    if(existingProposalKeys.has(key)){report.existing_proposals_skipped++;continue;}
    const allApproved=matches.length>0 && matches.every(m=>m.status_review==='APPROVED');
    const id='event_'+createHash('sha256').update([doc.id,info.eventType,date.iso,idUmat,idPartner||''].join('|')).digest('hex').slice(0,24);
    proposals.push({
      id,dokumen_id:doc.id,id_umat:idUmat,id_umat_pasangan:idPartner,
      jenis_peristiwa:info.eventType,tanggal:date.iso,lokasi:location||null,
      nomor_register:register||null,status_review:allApproved?'PENDING':'NEEDS_CONFIRMATION',
      catatan:`Kandidat otomatis dari OCR ${doc.ocr_run_id}; confidence ${Number(doc.mean_confidence||0).toFixed(2)}; tanggal berasal dari label eksplisit. Wajib verifikasi petugas; tidak membuat/mengubah peristiwa kanonik.`,
    });
    existingProposalKeys.add(key);
  } catch(error) {
    report.source_integrity_skipped++;
    notes.push({document_id:doc.id,outcome:'PROCESS_ERROR',detail:error instanceof Error?error.message:String(error)});
  }
}

async function insertFields(batch){
  const payload=JSON.stringify(batch);
  const rows=await sql`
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
  `;
  report.field_candidates_saved+=rows.length;
}
async function insertProposals(batch){
  const payload=JSON.stringify(batch);
  const rows=await sql`
    INSERT INTO dokumen_peristiwa_proposal
      (id,dokumen_id,id_umat,id_umat_pasangan,jenis_peristiwa,tanggal,lokasi,nomor_register,status_review,catatan)
    SELECT x.id,x.dokumen_id,x.id_umat,x.id_umat_pasangan,x.jenis_peristiwa,x.tanggal,x.lokasi,x.nomor_register,x.status_review,x.catatan
    FROM jsonb_to_recordset(${payload}::jsonb) AS x(
      id text,dokumen_id text,id_umat text,id_umat_pasangan text,jenis_peristiwa text,
      tanggal date,lokasi text,nomor_register text,status_review text,catatan text
    )
    ON CONFLICT (id) DO NOTHING
    RETURNING id
  `;
  report.event_proposals_saved+=rows.length;
}
for(let i=0;i<fields.length;i+=100) await insertFields(fields.slice(i,i+100));
for(let i=0;i<proposals.length;i+=100) await insertProposals(proposals.slice(i,i+100));
report.field_candidates_prepared=fields.length;
report.event_proposals_prepared=proposals.length;
const mismatches=await sql`
  SELECT p.id,p.jenis_peristiwa,p.status_review,d.kategori_folder
  FROM dokumen_peristiwa_proposal p JOIN dokumen_sumber d ON d.id=p.dokumen_id
  WHERE NOT (
    (p.jenis_peristiwa='BAPTIS' AND d.kategori_folder ILIKE '%BAPTIS%') OR
    (p.jenis_peristiwa='KOMUNI PERTAMA' AND d.kategori_folder ILIKE '%KOMUNI%') OR
    (p.jenis_peristiwa='KRISMA' AND d.kategori_folder ILIKE '%KRISMA%') OR
    (p.jenis_peristiwa='PERKAWINAN GEREJANI' AND d.kategori_folder ILIKE '%NIKAH%GEREJA%') OR
    (p.jenis_peristiwa='PERKAWINAN SIPIL' AND d.kategori_folder ILIKE '%NIKAH%SIPIL%')
  )
  ORDER BY p.status_review,p.id
`;
report.category_event_mismatches=mismatches.map(x=>({id:x.id,event_type:x.jenis_peristiwa,source_category:x.kategori_folder,status:x.status_review}));
const approved=await sql`
  SELECT p.id,EXISTS(
    SELECT 1 FROM peristiwa e
    WHERE e.id_umat=p.id_umat AND upper(trim(e.jenis))=upper(trim(p.jenis_peristiwa))
      AND CASE
        WHEN e.tanggal ~ '^\\d{2}/\\d{2}/\\d{4}$' THEN to_date(e.tanggal,'DD/MM/YYYY')
        WHEN e.tanggal ~ '^\\d{4}-\\d{2}-\\d{2}$' THEN to_date(e.tanggal,'YYYY-MM-DD')
        ELSE NULL END=p.tanggal
  ) AS canonical_event_match
  FROM dokumen_peristiwa_proposal p WHERE p.status_review='APPROVED'
`;
report.approved_proposals_canonical_matches=approved.filter(x=>x.canonical_event_match).length;
report.approved_proposals_without_canonical_match=approved.filter(x=>!x.canonical_event_match).map(x=>x.id);
const [fieldQueue]=await sql`SELECT count(*)::int AS count FROM dokumen_ocr_field WHERE review_status IN ('PENDING','NEEDS_CONFIRMATION')`;
const [matchQueue]=await sql`SELECT count(*)::int AS count FROM dokumen_umat_match WHERE status_review IN ('PENDING','NEEDS_CONFIRMATION')`;
const [eventQueue]=await sql`SELECT count(*)::int AS count FROM dokumen_peristiwa_proposal WHERE status_review IN ('PENDING','NEEDS_CONFIRMATION')`;
report.manual_queue={ocr_fields_pending:Number(fieldQueue?.count||0),umat_matches_pending:Number(matchQueue?.count||0),event_proposals_pending:Number(eventQueue?.count||0)};
report.notes=notes.slice(0,100);
report.status=report.source_integrity_skipped?'PARTIAL_REVIEW_REQUIRED':'SACRAMENTAL_CANDIDATES_CREATED_MANUAL_REVIEW_REQUIRED';
await (await import('node:fs/promises')).writeFile(resolve('sacramental-event-reconciliation-report.json'),JSON.stringify(report,null,2)+'\n');
process.stdout.write(`SACRAMENTAL_RECONCILIATION|${JSON.stringify(report)}\n`);
if(report.source_integrity_skipped) process.exitCode=1;
