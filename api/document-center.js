import { sql, assertSchemaReady } from './_lib/db.js';
import { verifyToken, getBearerToken } from './_lib/auth.js';
import { setCors, handleOptions } from './_lib/cors.js';
function json(res, status, body) { res.status(status).json(body); }
function safeLimit(value) { if (value === undefined) return 50; if (typeof value !== 'string' || !/^\d+$/.test(value)) return null; const n=Number(value); return Number.isInteger(n)&&n>=1&&n<=100?n:null; }
export default async function handler(req,res) {
 setCors(res,req); if(handleOptions(req,res)) return;
 if(req.method!=='GET') return json(res,405,{error:'Method not allowed'});
 const token=getBearerToken(req); if(!token) return json(res,401,{error:'Belum login.'});
 let actor; try { actor=await verifyToken(token); } catch { return json(res,401,{error:'Token tidak valid.'}); }
 if(actor.role!=='admin') return json(res,403,{error:'Hanya admin yang dapat mengakses Document Center.'});
 try {
  await assertSchemaReady(); const limit=safeLimit(req.query?.limit); if(!limit) return json(res,400,{error:'Batas halaman harus 1–100.'});
  const q=typeof req.query?.q==='string'?req.query.q.trim().slice(0,160):'';
  const offsetRaw=req.query?.offset===undefined?'0':req.query.offset;
  if(typeof offsetRaw!=='string'||!/^\d+$/.test(offsetRaw)||Number(offsetRaw)>1000000) return json(res,400,{error:'Posisi halaman tidak valid.'});
  const offset=Number(offsetRaw);
  const status=typeof req.query?.status==='string'?req.query.status.toUpperCase():'ALL';
  if(!new Set(['ALL','PENDING','NEEDS_CONFIRMATION','APPROVED','REJECTED']).has(status)) return json(res,400,{error:'Filter status tidak valid.'});
  const rows=await sql`SELECT d.id AS dokumen_id,d.source_path,d.mime_type,d.file_size_bytes,d.kub,d.kategori_folder,d.kategori_terbaca,d.status_pipeline,d.review_status AS document_status,d.created_at,d.updated_at,
   EXISTS(SELECT 1 FROM storage_objects so WHERE so.owner_type='dokumen_sumber' AND so.owner_id=d.id AND so.sync_status='VERIFIED') AS storage_verified,
   (SELECT count(*)::int FROM dokumen_umat_match m WHERE m.dokumen_id=d.id) AS match_count,
   (SELECT count(*)::int FROM dokumen_peristiwa_proposal p WHERE p.dokumen_id=d.id) AS event_proposal_count,
   (SELECT count(*)::int FROM dokumen_ocr_field f WHERE f.dokumen_id=d.id) AS field_count
   FROM dokumen_sumber d WHERE (${status==='ALL'}::boolean OR d.review_status=${status})
   AND (${q}='' OR d.source_path ILIKE '%'||${q}||'%' OR COALESCE(d.kub,'') ILIKE '%'||${q}||'%' OR COALESCE(d.kategori_folder,'') ILIKE '%'||${q}||'%' OR COALESCE(d.kategori_terbaca,'') ILIKE '%'||${q}||'%' OR d.id::text ILIKE '%'||${q}||'%')
   ORDER BY d.created_at DESC,d.id DESC LIMIT ${limit+1} OFFSET ${offset}`;
  const hasMore=rows.length>limit; const items=hasMore?rows.slice(0,limit):rows;
  const [summary]=await sql`SELECT count(*)::int AS total,count(*) FILTER(WHERE review_status IN ('PENDING','NEEDS_CONFIRMATION'))::int AS open,count(*) FILTER(WHERE review_status='APPROVED')::int AS approved,count(*) FILTER(WHERE review_status='REJECTED')::int AS rejected FROM dokumen_sumber`;
  return json(res,200,{items,hasMore,summary,limit,offset});
 } catch(error) { if(['42P01','42703'].includes(error?.code)) return json(res,503,{error:'Skema Document Center belum lengkap. Tidak ada data yang diubah.'}); return json(res,500,{error:'Gagal memuat Document Center.'}); }
}