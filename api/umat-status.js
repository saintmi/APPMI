import { sql, assertSchemaReady } from './_lib/db.js';
import { verifyToken, getBearerToken } from './_lib/auth.js';
import { setCors, handleOptions } from './_lib/cors.js';

const CATEGORIES = new Set([
  'KEPUTUSAN ADMINISTRATIF','PINDAH LINGKUNGAN','KOREKSI DATA','LAINNYA',
]);
const validText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const validIsoDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0,10) === value;
};
const json = (res, status, body) => res.status(status).json(body);

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;
  if (!['GET','PATCH'].includes(req.method)) return json(res,405,{error:'Method not allowed'});
  const token=getBearerToken(req);
  if(!token) return json(res,401,{error:'Belum login.'});
  let actor;
  try { actor=await verifyToken(token); } catch { return json(res,401,{error:'Token tidak valid.'}); }
  if(req.method==='PATCH' && actor.role!=='admin') return json(res,403,{error:'Hanya admin yang dapat mengubah status administratif.'});
  try { await assertSchemaReady(); } catch { return json(res,503,{error:'Skema status administratif belum siap.'}); }

  try {
    if(req.method==='GET') {
      const id=req.query?.idUmat;
      if(id===undefined) {
        const items=await sql`SELECT id_umat,status,tanggal_efektif FROM umat_status_administratif ORDER BY id_umat`;
        return json(res,200,{items});
      }
      if(!validText(id,160)) return json(res,400,{error:'ID Umat tidak valid.'});
      const [current]=await sql`SELECT id_umat,status,kategori_alasan,alasan,tanggal_efektif,updated_by,updated_at
        FROM umat_status_administratif WHERE id_umat=${id}`;
      if(actor.role!=='admin') return json(res,200,{current:current?{id_umat:current.id_umat,status:current.status,tanggal_efektif:current.tanggal_efektif}:null,history:[]});
      const history=await sql`SELECT id,request_id,actor,aksi,sebelum,sesudah,created_at
        FROM umat_status_administratif_history WHERE id_umat=${id} ORDER BY created_at DESC,id DESC LIMIT 100`;
      return json(res,200,{current:current||null,history});
    }
    const body=req.body||{};
    const {idUmat,status,kategoriAlasan,alasan,tanggalEfektif}=body;
    const requestId=req.headers?.['x-request-id'];
    if(!validText(idUmat,160)||!['AKTIF','NONAKTIF'].includes(status)||
      !CATEGORIES.has(kategoriAlasan)||!validText(alasan,1000)||
      !validIsoDate(tanggalEfektif)||!validText(requestId,128))
      return json(res,400,{error:'Data status administratif atau kunci idempotensi tidak valid.'});
    const [result]=await sql`SELECT apply_umat_admin_status(
      ${idUmat},${status},${kategoriAlasan},${alasan},${tanggalEfektif}::date,
      ${actor.username},${requestId}
    ) AS result`;
    return json(res,200,result.result);
  } catch(error) {
    if(error?.code==='P0002') return json(res,404,{error:'Umat tidak ditemukan.'});
    if(error?.code==='22023') return json(res,422,{error:'Data status administratif tidak valid.'});
    if(error?.code==='55000') return json(res,409,{error:'Riwayat status bersifat permanen dan tidak dapat diubah.'});
    if(error?.code==='23505') return json(res,409,{error:'Kunci idempotensi sudah digunakan untuk permintaan berbeda.'});
    return json(res,500,{error:'Gagal menyimpan status administratif.'});
  }
}
