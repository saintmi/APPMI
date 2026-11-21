import { sql, assertSchemaReady } from './_lib/db.js';
import { verifyToken, getBearerToken } from './_lib/auth.js';
import { setCors, handleOptions } from './_lib/cors.js';

const FIELD_COLUMNS = Object.freeze({
  nama: 'nama', jenis_kelamin: 'jenis_kelamin', tanggal_lahir: 'tanggal_lahir',
  agama: 'agama', alamat: 'alamat', nik: 'nik', tempat_lahir: 'tempat_lahir',
  pendidikan: 'pendidikan', pekerjaan: 'pekerjaan', golongan_darah: 'golongan_darah',
  status_perkawinan: 'status_perkawinan', tanggal_perkawinan: 'tanggal_perkawinan',
  status_hubungan_keluarga: 'status_hubungan_keluarga', kewarganegaraan: 'kewarganegaraan',
  nama_ayah: 'nama_ayah', nama_ibu: 'nama_ibu'
});
const STATUSES = new Set(['PENDING', 'NEEDS_CONFIRMATION', 'APPROVED', 'REJECTED']);

function json(res, status, body) { res.status(status).json(body); }
function validText(value, max = 2000) { return typeof value === 'string' && value.trim().length > 0 && value.length <= max; }

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;
  if (!['GET', 'PATCH'].includes(req.method)) return json(res, 405, { error: 'Method not allowed' });
  const token = getBearerToken(req);
  if (!token) return json(res, 401, { error: 'Belum login.' });
  let actor;
  try { actor = await verifyToken(token); } catch { return json(res, 401, { error: 'Token tidak valid.' }); }
  if (actor.role !== 'admin') return json(res, 403, { error: 'Hanya admin yang dapat meninjau dokumen OCR.' });
  try { await assertSchemaReady(); } catch { return json(res, 503, { error: 'Skema inti belum siap.' }); }

  try {
    if (req.method === 'GET') {
      const status = String(req.query?.status || 'OPEN').toUpperCase();
      if (!['OPEN', 'ALL', ...STATUSES].includes(status)) return json(res, 400, { error: 'Filter status tidak valid.' });
      const rows = await sql`SELECT d.id AS dokumen_id, d.source_path, d.kub, d.kategori_folder,
          d.kategori_terbaca, d.status_pipeline, d.review_status AS document_status,
          d.notes, d.updated_at,
          COALESCE((SELECT json_agg(f ORDER BY f.created_at) FROM dokumen_ocr_field f WHERE f.dokumen_id=d.id), '[]'::json) AS fields,
          COALESCE((SELECT json_agg(m ORDER BY m.created_at) FROM dokumen_umat_match m WHERE m.dokumen_id=d.id), '[]'::json) AS matches,
          COALESCE((SELECT json_agg(p ORDER BY p.created_at) FROM dokumen_peristiwa_proposal p WHERE p.dokumen_id=d.id), '[]'::json) AS proposals
        FROM dokumen_sumber d
        WHERE ${status === 'OPEN' ? sql`d.review_status IN ('PENDING','NEEDS_CONFIRMATION')` : status === 'ALL' ? sql`TRUE` : sql`d.review_status = ${status}`}
        ORDER BY d.updated_at DESC LIMIT 250`;
      return json(res, 200, { items: rows });
    }

    const body = req.body || {};
    const { type, id, action, value, note, idUmat, idUmatPasangan } = body;
    if (!['FIELD', 'MATCH', 'EVENT_PROPOSAL', 'DOCUMENT'].includes(type) || !validText(id, 160)) {
      return json(res, 400, { error: 'Jenis dan ID objek review wajib valid.' });
    }
    if (!['CORRECT', 'APPROVE', 'REJECT', 'NEEDS_CONFIRMATION', 'LINK'].includes(action)) {
      return json(res, 400, { error: 'Aksi review tidak valid.' });
    }
    const requestId = typeof req.headers?.['x-request-id'] === 'string' ? req.headers['x-request-id'].slice(0, 128) : null;

    if (type === 'FIELD') {
      const rows = await sql`SELECT f.*, d.id AS source_id FROM dokumen_ocr_field f
        JOIN dokumen_sumber d ON d.id=f.dokumen_id WHERE f.id=${id} FOR UPDATE`;
      if (!rows.length) return json(res, 404, { error: 'Field OCR tidak ditemukan.' });
      const f = rows[0];
      if (['APPROVED','REJECTED'].includes(f.review_status)) return json(res, 409, { error: 'Field sudah final; buat proposal koreksi baru.' });
      if (action === 'CORRECT') {
        if (typeof value !== 'string' || value.length > 2000) return json(res, 400, { error: 'Nilai koreksi tidak valid.' });
        const updated = await sql`UPDATE dokumen_ocr_field SET normalized_value=${value}, review_status='PENDING'
          WHERE id=${id} RETURNING *`;
        await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
          VALUES (${f.dokumen_id},'FIELD',${id},'CORRECT',${actor.username},${sql.json(f)},${sql.json(updated[0])},${note || null},${requestId})`;
        return json(res, 200, { item: updated[0] });
      }
      if (action === 'APPROVE') {
        const column = FIELD_COLUMNS[f.field_key];
        if (!column) return json(res, 422, { error: 'Field belum dipetakan ke kolom canonical yang aman.' });
        if (!validText(f.normalized_value, 2000)) return json(res, 422, { error: 'Nilai kosong tidak dapat disetujui.' });
        const matches = await sql`SELECT id_umat FROM dokumen_umat_match WHERE dokumen_id=${f.dokumen_id} AND status_review='APPROVED' ORDER BY reviewed_at DESC LIMIT 2`;
        if (matches.length !== 1) return json(res, 409, { error: 'Harus ada tepat satu pengaitan Umat yang disetujui sebelum field dipromosikan.' });
        const umatId = matches[0].id_umat;
        const beforeRows = await sql`SELECT * FROM umat WHERE id=${umatId} FOR UPDATE`;
        if (!beforeRows.length) return json(res, 404, { error: 'Umat canonical tidak ditemukan.' });
        const before = beforeRows[0];
        const current = before[column];
        if (current !== null && String(current).trim() !== '') {
          if (String(current).trim() === String(f.normalized_value).trim()) {
            const updated = await sql`UPDATE dokumen_ocr_field SET review_status='APPROVED', reviewed_by=${actor.username}, reviewed_at=now() WHERE id=${id} RETURNING *`;
            await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
              VALUES (${f.dokumen_id},'FIELD',${id},'APPROVE',${actor.username},${sql.json(f)},${sql.json(updated[0])},'Nilai identik; canonical tidak diubah',${requestId})`;
            return json(res, 200, { item: updated[0], canonicalChanged: false });
          }
          const updated = await sql`UPDATE dokumen_ocr_field SET review_status='NEEDS_CONFIRMATION', reviewed_by=${actor.username}, reviewed_at=now() WHERE id=${id} RETURNING *`;
          await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
            VALUES (${f.dokumen_id},'FIELD',${id},'CONFLICT',${actor.username},${sql.json({canonical:current,proposal:f.normalized_value})},${sql.json(updated[0])},${note || 'Canonical berisi nilai berbeda'},${requestId})`;
          return json(res, 200, { item: updated[0], conflict: true, canonicalChanged: false });
        }
        let updatedUmat;
        switch (column) {
          case 'nama': updatedUmat = await sql`UPDATE umat SET nama=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (nama IS NULL OR BTRIM(nama)='') RETURNING *`; break;
          case 'jenis_kelamin': updatedUmat = await sql`UPDATE umat SET jenis_kelamin=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (jenis_kelamin IS NULL OR BTRIM(jenis_kelamin)='') RETURNING *`; break;
          case 'tanggal_lahir': updatedUmat = await sql`UPDATE umat SET tanggal_lahir=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (tanggal_lahir IS NULL OR BTRIM(tanggal_lahir)='') RETURNING *`; break;
          case 'agama': updatedUmat = await sql`UPDATE umat SET agama=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (agama IS NULL OR BTRIM(agama)='') RETURNING *`; break;
          case 'alamat': updatedUmat = await sql`UPDATE umat SET alamat=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (alamat IS NULL OR BTRIM(alamat)='') RETURNING *`; break;
          case 'nik': updatedUmat = await sql`UPDATE umat SET nik=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (nik IS NULL OR BTRIM(nik)='') RETURNING *`; break;
          case 'tempat_lahir': updatedUmat = await sql`UPDATE umat SET tempat_lahir=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (tempat_lahir IS NULL OR BTRIM(tempat_lahir)='') RETURNING *`; break;
          case 'pendidikan': updatedUmat = await sql`UPDATE umat SET pendidikan=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (pendidikan IS NULL OR BTRIM(pendidikan)='') RETURNING *`; break;
          case 'pekerjaan': updatedUmat = await sql`UPDATE umat SET pekerjaan=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (pekerjaan IS NULL OR BTRIM(pekerjaan)='') RETURNING *`; break;
          case 'golongan_darah': updatedUmat = await sql`UPDATE umat SET golongan_darah=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (golongan_darah IS NULL OR BTRIM(golongan_darah)='') RETURNING *`; break;
          case 'status_perkawinan': updatedUmat = await sql`UPDATE umat SET status_perkawinan=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (status_perkawinan IS NULL OR BTRIM(status_perkawinan)='') RETURNING *`; break;
          case 'tanggal_perkawinan': updatedUmat = await sql`UPDATE umat SET tanggal_perkawinan=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (tanggal_perkawinan IS NULL OR BTRIM(tanggal_perkawinan)='') RETURNING *`; break;
          case 'status_hubungan_keluarga': updatedUmat = await sql`UPDATE umat SET status_hubungan_keluarga=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (status_hubungan_keluarga IS NULL OR BTRIM(status_hubungan_keluarga)='') RETURNING *`; break;
          case 'kewarganegaraan': updatedUmat = await sql`UPDATE umat SET kewarganegaraan=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (kewarganegaraan IS NULL OR BTRIM(kewarganegaraan)='') RETURNING *`; break;
          case 'nama_ayah': updatedUmat = await sql`UPDATE umat SET nama_ayah=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (nama_ayah IS NULL OR BTRIM(nama_ayah)='') RETURNING *`; break;
          case 'nama_ibu': updatedUmat = await sql`UPDATE umat SET nama_ibu=${f.normalized_value}, updated_at=now() WHERE id=${umatId} AND (nama_ibu IS NULL OR BTRIM(nama_ibu)='') RETURNING *`; break;
          default: return json(res, 422, { error: 'Kolom canonical tidak didukung.' });
        }
        if (!updatedUmat.length) return json(res, 409, { error: 'Canonical berubah saat persetujuan; ulangi review.' });
        const updated = await sql`UPDATE dokumen_ocr_field SET review_status='APPROVED', reviewed_by=${actor.username}, reviewed_at=now() WHERE id=${id} RETURNING *`;
        await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
          VALUES (${f.dokumen_id},'FIELD',${id},'CANONICAL_INSERT',${actor.username},${sql.json({umat_id:umatId,column,value:current})},${sql.json({umat_id:umatId,column,value:f.normalized_value})},${note || null},${requestId})`;
        return json(res, 200, { item: updated[0], canonicalChanged: true });
      }
      if (action === 'REJECT' || action === 'NEEDS_CONFIRMATION') {
        const next = action === 'REJECT' ? 'REJECTED' : 'NEEDS_CONFIRMATION';
        const updated = await sql`UPDATE dokumen_ocr_field SET review_status=${next}, reviewed_by=${actor.username}, reviewed_at=now() WHERE id=${id} RETURNING *`;
        await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
          VALUES (${f.dokumen_id},'FIELD',${id},${action},${actor.username},${sql.json(f)},${sql.json(updated[0])},${note || null},${requestId})`;
        return json(res, 200, { item: updated[0] });
      }
    }

    if (type === 'MATCH') {
      const rows = await sql`SELECT * FROM dokumen_umat_match WHERE id=${id} FOR UPDATE`;
      if (!rows.length) return json(res, 404, { error: 'Kandidat Umat tidak ditemukan.' });
      const before = rows[0];
      if (['APPROVED','REJECTED'].includes(before.status_review)) return json(res, 409, { error: 'Relasi sudah final.' });
      if (action === 'LINK' || action === 'APPROVE') {
        if (!validText(idUmat, 160)) return json(res, 400, { error: 'ID Umat wajib dipilih secara eksplisit.' });
        const exists = await sql`SELECT id FROM umat WHERE id=${idUmat}`;
        if (!exists.length) return json(res, 404, { error: 'Umat tujuan tidak ditemukan.' });
        const updated = await sql`UPDATE dokumen_umat_match SET id_umat=${idUmat}, status_review='APPROVED', reviewed_by=${actor.username}, reviewed_at=now() WHERE id=${id} RETURNING *`;
        await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
          VALUES (${before.dokumen_id},'MATCH',${id},'LINK',${actor.username},${sql.json(before)},${sql.json(updated[0])},${note || null},${requestId})`;
        return json(res, 200, { item: updated[0] });
      }
      if (action === 'REJECT' || action === 'NEEDS_CONFIRMATION') {
        const next = action === 'REJECT' ? 'REJECTED' : 'NEEDS_CONFIRMATION';
        const updated = await sql`UPDATE dokumen_umat_match SET status_review=${next}, reviewed_by=${actor.username}, reviewed_at=now() WHERE id=${id} RETURNING *`;
        await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
          VALUES (${before.dokumen_id},'MATCH',${id},${action},${actor.username},${sql.json(before)},${sql.json(updated[0])},${note || null},${requestId})`;
        return json(res, 200, { item: updated[0] });
      }
    }

    if (type === 'EVENT_PROPOSAL') {
      const rows = await sql`SELECT * FROM dokumen_peristiwa_proposal WHERE id=${id} FOR UPDATE`;
      if (!rows.length) return json(res, 404, { error: 'Proposal peristiwa tidak ditemukan.' });
      const before = rows[0];
      if (['APPROVED','REJECTED'].includes(before.status_review)) return json(res, 409, { error: 'Proposal peristiwa sudah final.' });
      if (action === 'APPROVE') {
        const a = idUmat || before.id_umat;
        const b = idUmatPasangan ?? before.id_umat_pasangan;
        const people = await sql`SELECT id,nama,jenis_kelamin,tanggal_lahir,kub FROM umat WHERE id=ANY(${[a,b].filter(Boolean)}::text[]) ORDER BY id FOR UPDATE`;
        if (!a || people.length !== (b ? 2 : 1) || (b && a === b)) return json(res, 422, { error: 'Subjek dan pasangan harus merupakan Umat canonical yang berbeda.' });
        if (!before.tanggal) {
          const updated = await sql`UPDATE dokumen_peristiwa_proposal SET status_review='NEEDS_CONFIRMATION', reviewed_by=${actor.username}, reviewed_at=now(), catatan=COALESCE(catatan,'') || ' | Tanggal wajib diverifikasi' WHERE id=${id} RETURNING *`;
          await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
            VALUES (${before.dokumen_id},'EVENT_PROPOSAL',${id},'NEEDS_CONFIRMATION',${actor.username},${sql.json(before)},${sql.json(updated[0])},'Tanggal peristiwa belum tersedia',${requestId})`;
          return json(res, 200, { item: updated[0], conflict: true });
        }
        const person = people.find(p=>p.id===a);
        const duplicate = await sql`SELECT id FROM peristiwa WHERE id_umat=${a} AND jenis=${before.jenis_peristiwa} AND tanggal IN (${before.tanggal}::text, to_char(${before.tanggal}::date,'DD/MM/YYYY')) LIMIT 1`;
        if (duplicate.length) {
          const updated = await sql`UPDATE dokumen_peristiwa_proposal SET status_review='APPROVED', reviewed_by=${actor.username}, reviewed_at=now(), id_umat=${a}, id_umat_pasangan=${b || null} WHERE id=${id} RETURNING *`;
          await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
            VALUES (${before.dokumen_id},'EVENT_PROPOSAL',${id},'APPROVE',${actor.username},${sql.json(before)},${sql.json(updated[0])},'Event canonical sudah ada; tidak dibuat duplikat',${requestId})`;
          return json(res, 200, { item: updated[0], canonicalChanged: false });
        }
        const created = await sql`INSERT INTO peristiwa (id,jenis,id_umat,id_umat_pasangan,nama,lingkungan,jenis_kelamin,tanggal_lahir,tanggal,keterangan,updated_at)
          VALUES (${'OCR-' + id},${before.jenis_peristiwa},${a},${b || null},${person.nama},${person.kub || ''},${person.jenis_kelamin || ''},${person.tanggal_lahir || ''},${String(before.tanggal)},${[before.lokasi,before.nomor_register].filter(Boolean).join(' · ')},now()) RETURNING *`;
        const updated = await sql`UPDATE dokumen_peristiwa_proposal SET status_review='APPROVED', reviewed_by=${actor.username}, reviewed_at=now(), id_umat=${a}, id_umat_pasangan=${b || null} WHERE id=${id} RETURNING *`;
        await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
          VALUES (${before.dokumen_id},'EVENT_PROPOSAL',${id},'CANONICAL_INSERT',${actor.username},${sql.json(before)},${sql.json({proposal:updated[0],event:created[0]})},${note || null},${requestId})`;
        return json(res, 200, { item: updated[0], canonicalChanged: true });
      }
      if (action === 'LINK') {
        if (!validText(idUmat,160)) return json(res,400,{error:'ID Umat wajib dipilih.'});
        const updated = await sql`UPDATE dokumen_peristiwa_proposal SET id_umat=${idUmat}, id_umat_pasangan=${idUmatPasangan || null}, status_review='NEEDS_CONFIRMATION', reviewed_by=${actor.username}, reviewed_at=now() WHERE id=${id} RETURNING *`;
        await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
          VALUES (${before.dokumen_id},'EVENT_PROPOSAL',${id},'LINK',${actor.username},${sql.json(before)},${sql.json(updated[0])},${note || null},${requestId})`;
        return json(res,200,{item:updated[0]});
      }
      if (action === 'REJECT' || action === 'NEEDS_CONFIRMATION') {
        const next = action === 'REJECT' ? 'REJECTED' : 'NEEDS_CONFIRMATION';
        const updated = await sql`UPDATE dokumen_peristiwa_proposal SET status_review=${next}, reviewed_by=${actor.username}, reviewed_at=now() WHERE id=${id} RETURNING *`;
        await sql`INSERT INTO dokumen_review_audit(dokumen_id,entity_type,entity_id,action,actor,before_state,after_state,note,request_id)
          VALUES (${before.dokumen_id},'EVENT_PROPOSAL',${id},${action},${actor.username},${sql.json(before)},${sql.json(updated[0])},${note || null},${requestId})`;
        return json(res,200,{item:updated[0]});
      }
    }

    return json(res, 400, { error: 'Aksi tidak didukung untuk objek ini.' });
  } catch (error) {
    if (error?.code === '23505') return json(res, 409, { error: 'Perubahan duplikat; muat ulang antrean.' });
    if (error?.code === '23503') return json(res, 409, { error: 'Relasi tidak valid atau objek canonical sudah berubah.' });
    return json(res, 500, { error: 'Gagal memproses review OCR.' });
  }
}
