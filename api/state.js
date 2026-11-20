import { sql, assertSchemaReady } from './_lib/db.js';
import { verifyToken, getBearerToken } from './_lib/auth.js';
import { setCors, handleOptions } from './_lib/cors.js';
import * as M from './_lib/mappers.js';


const MAX_RECORDS_PER_COLLECTION = 10000;

export function validateSnapshot(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return 'Format snapshot tidak valid.';
  }
  const requiredCollections = ['kk', 'umat', 'peristiwa', 'riwayat', 'audit', 'penanda', 'keputusanDuplikat'];
  for (const key of requiredCollections) {
    if (!Array.isArray(value[key])) return `Field ${key} wajib berupa array; snapshot parsial ditolak.`;
  }
  const collections = ['kk', 'umat', 'peristiwa', 'riwayat', 'riwayatPindahAlamat', 'audit', 'auditLog', 'penanda', 'keputusanDuplikat'];
  for (const key of collections) {
    if (value[key] !== undefined && !Array.isArray(value[key])) {
      return `Field ${key} harus berupa array.`;
    }
    if ((value[key]?.length ?? 0) > MAX_RECORDS_PER_COLLECTION) {
      return `Jumlah record ${key} melebihi batas.`;
    }
  }
  // Validate rows before dereferencing fields or constructing SQL.
  // Malformed payloads must be rejected before any destructive transaction.
  for (const key of collections) {
    for (const [index, row] of (value[key] ?? []).entries()) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        return 'Record ' + key + '[' + index + '] harus berupa objek.';
      }
    }
  }
  const lampiranIds = new Set();
  for (const [entity, rows] of [['KK', value.kk], ['Umat', value.umat]]) {
    for (const owner of rows) {
      if (owner.lampiran !== undefined && !Array.isArray(owner.lampiran)) {
        return 'Lampiran pada ' + entity + ' ' + owner.id + ' harus berupa array.';
      }
      for (const [index, attachment] of (owner.lampiran ?? []).entries()) {
        if (!attachment || typeof attachment !== 'object' || Array.isArray(attachment)) {
          return 'Lampiran ' + entity + '[' + owner.id + '][' + index + '] tidak valid.';
        }
        if (typeof attachment.id !== 'string' || !attachment.id.trim()) {
          return 'ID lampiran wajib berupa teks dan tidak boleh kosong.';
        }
        if (lampiranIds.has(attachment.id)) return 'ID lampiran duplikat: ' + attachment.id + '.';
        lampiranIds.add(attachment.id);
        if (typeof attachment.nama !== 'string' || typeof attachment.tipe !== 'string') {
          return 'Metadata lampiran ' + attachment.id + ' tidak lengkap.';
        }
      }
    }
  }
  const uniqueIds = (rows, key, label) => {
    const seen = new Set();
    for (const row of rows ?? []) {
      const id = row?.[key];
      if (typeof id !== 'string' || !id.trim()) return `ID ${label} wajib berupa teks dan tidak boleh kosong.`;
      if (seen.has(id)) return `ID duplikat pada ${label}: ${id}.`;
      seen.add(id);
    }
    return null;
  };
  for (const [rows, key, label] of [
    [value.kk, 'id', 'KK'], [value.umat, 'id', 'Umat'],
    [value.peristiwa, 'id', 'Peristiwa'], [value.riwayat ?? value.riwayatPindahAlamat, 'id', 'Riwayat'],
    [value.penanda, 'id', 'Penanda'], [value.keputusanDuplikat, 'idPasangan', 'Keputusan duplikat'],
  ]) {
    const error = uniqueIds(rows, key, label);
    if (error) return error;
  }
  const kkIds = new Set((value.kk ?? []).map(row => row.id));
  const umatIds = new Set((value.umat ?? []).map(row => row.id));
  for (const row of value.umat ?? []) {
    if (row.idKK && !kkIds.has(row.idKK)) return `Relasi Umat→KK tidak ditemukan untuk Umat ${row.id}.`;
  }
  for (const row of [...(value.peristiwa ?? []), ...(value.riwayat ?? value.riwayatPindahAlamat ?? [])]) {
    if (row.idUmat && !umatIds.has(row.idUmat)) return `Relasi record→Umat tidak ditemukan untuk record ${row.id}.`;
  }
  if (value.settings !== undefined && value.settings !== null && (typeof value.settings !== 'object' || Array.isArray(value.settings))) {
    return 'Field settings harus berupa objek.';
  }
  return null;
}

export default async function handler(req, res) {
  setCors(res, req);
  if (handleOptions(req, res)) return;

  const token = getBearerToken(req);
  if (!token) { res.status(401).json({ error: 'Belum login.' }); return; }
  try { await verifyToken(token); } catch { res.status(401).json({ error: 'Token tidak valid.' }); return; }

  if (req.method !== 'GET' && req.method !== 'PUT') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    await assertSchemaReady();
  } catch {
    res.status(503).json({ error: 'Skema database belum siap. Migrasi terkontrol diperlukan sebelum layanan digunakan.' });
    return;
  }

  if (req.method === 'GET') {
    try {
      const revisionRows = await sql`SELECT value FROM app_meta WHERE key = 'state_revision'`;
      const settingsRows = await sql`SELECT * FROM settings WHERE id = 1`;
      const kkRows = await sql`SELECT * FROM kk ORDER BY id`;
      const umatRows = await sql`SELECT * FROM umat ORDER BY id`;
      const peristiwaRows = await sql`SELECT * FROM peristiwa ORDER BY id`;
      const riwayatRows = await sql`SELECT * FROM riwayat_pindah_alamat ORDER BY id`;
      const auditRows = await sql`SELECT * FROM audit_log ORDER BY id`;
      const penandaRows = await sql`SELECT * FROM penanda ORDER BY id`;
      const keputusanRows = await sql`SELECT * FROM keputusan_duplikat ORDER BY id_pasangan`;
      const lampiranRows = await sql`SELECT * FROM lampiran ORDER BY id`;

      const settings = settingsRows.length ? M.rowToSettings(settingsRows[0]) : null;
      const kk = kkRows.map(M.rowToKk);
      const umat = umatRows.map(M.rowToUmat);

      const lampiranByEntitas = new Map();
      for (const r of lampiranRows) {
        const L = M.rowToLampiran(r);
        const key = `${r.entitas}:${r.id_entitas}`;
        if (!lampiranByEntitas.has(key)) lampiranByEntitas.set(key, []);
        lampiranByEntitas.get(key).push(L);
      }
      for (const k of kk) { k.lampiran = lampiranByEntitas.get(`kk:${k.id}`) || []; }
      for (const u of umat) { u.lampiran = lampiranByEntitas.get(`umat:${u.id}`) || []; }

      const data = {
        settings: settings || undefined,
        kk, umat,
        peristiwa: peristiwaRows.map(M.rowToPeristiwa),
        riwayat: riwayatRows.map(M.rowToRiwayat),
        audit: auditRows.map(M.rowToAudit),
        penanda: penandaRows.map(M.rowToPenanda),
        keputusanDuplikat: keputusanRows.map(M.rowToKeputusan),
        indeksUndo: 0,
      };

      const revisionCheckRows = await sql`SELECT value FROM app_meta WHERE key = 'state_revision'`;
      const revision = revisionRows.length ? Number(revisionRows[0].value) : 0;
      const revisionCheck = revisionCheckRows.length ? Number(revisionCheckRows[0].value) : 0;
      if (revision !== revisionCheck) {
        res.status(503).json({ error: 'Data sedang diperbarui. Silakan muat ulang.' });
        return;
      }
      res.setHeader('ETag', String(revision));
      if (!settingsRows.length && kkRows.length === 0 && umatRows.length === 0) {
        res.status(204).end(); return;
      }
      res.status(200).json({ data, revision, updatedAt: new Date().toISOString() }); return;
    } catch (err) {
      res.status(500).json({ error: err?.message || 'Gagal memuat data.' }); return;
    }
  }

  if (req.method === 'PUT') {
    const body = req.body || {};
    const value = body.data ?? body;
    const rawRevision = req.headers?.['if-match'] ?? req.headers?.['If-Match'];
    const expectedRevision = typeof rawRevision === 'string' ? Number(rawRevision.replace(/^"|"$/g, '')) : Number.NaN;
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
      res.status(428).json({ error: 'Versi data wajib disertakan. Muat ulang data sebelum menyimpan.' });
      return;
    }
    const validationError = validateSnapshot(value);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }
    try {
      const queries = [];
      // app_meta row locking + compare-and-swap prevents a stale tab/device
      // from replacing a newer complete snapshot.
      queries.push(sql`INSERT INTO app_meta (key, value, updated_at)
        VALUES ('state_revision', '0'::jsonb, now())
        ON CONFLICT (key) DO NOTHING`);
      queries.push(sql`WITH current AS (
          SELECT COALESCE((value #>> '{}')::bigint, 0) AS revision
          FROM app_meta WHERE key = 'state_revision' FOR UPDATE
        ), updated AS (
          UPDATE app_meta
          SET value = to_jsonb(current.revision + 1), updated_at = now()
          FROM current
          WHERE app_meta.key = 'state_revision' AND current.revision = ${expectedRevision}
          RETURNING app_meta.value
        )
        SELECT 1 / CASE WHEN EXISTS (SELECT 1 FROM updated) THEN 1 ELSE 0 END`);
      queries.push(sql`DELETE FROM lampiran`);
      queries.push(sql`DELETE FROM keputusan_duplikat`);
      queries.push(sql`DELETE FROM penanda`);
      queries.push(sql`DELETE FROM riwayat_pindah_alamat`);
      queries.push(sql`DELETE FROM peristiwa`);
      queries.push(sql`DELETE FROM umat`);
      queries.push(sql`DELETE FROM kk`);
      queries.push(sql`DELETE FROM settings`);

      if (value?.settings) {
        const s = value.settings;
        queries.push(sql`INSERT INTO settings (id, nama_lingkungan, daftar_kub, tahun_statistik, tanggal_acuan, tema, bahasa, format_tanggal, cadangan_otomatis, interval_cadangan_menit, retensi_audit_hari, pengaturan_lain, updated_by, updated_at) VALUES (1, ${s.namaLingkungan ?? ''}, ${JSON.stringify(s.daftarKUB ?? [])}::jsonb, ${s.tahunStatistik ?? 2026}, ${s.tanggalAcuan ?? '31/12/2026'}, ${s.tema ?? 'sistem'}, ${s.bahasa ?? 'id'}, ${s.formatTanggal ?? 'DD/MM/YYYY'}, ${s.cadanganOtomatis ?? true}, ${s.intervalCadanganMenit ?? 5}, ${s.retensiAuditHari ?? 365}, ${JSON.stringify(s.pengaturanLain ?? {})}::jsonb, ${s.updatedBy ?? null}, now())`);
      }
      for (const k of value?.kk ?? []) {
        queries.push(sql`INSERT INTO kk (id, nomor_kk, nama_kepala_keluarga, alamat, kub, rt_rw, kode_pos, desa_kelurahan, kecamatan, kabupaten_kota, provinsi, tanggal_dikeluarkan, file_sumber, nama_file_scan, confidence_ocr, catatan_verifikasi, updated_at) VALUES (${k.id}, ${k.nomorKK ?? ''}, ${k.namaKepalaKeluarga ?? ''}, ${k.alamat ?? ''}, ${k.KUB ?? ''}, ${k.rtRw ?? null}, ${k.kodePos ?? null}, ${k.desaKelurahan ?? null}, ${k.kecamatan ?? null}, ${k.kabupatenKota ?? null}, ${k.provinsi ?? null}, ${k.tanggalDikeluarkan ?? null}, ${k.fileSumber ?? null}, ${k.namaFileScan ?? null}, ${k.confidenceOcr ?? null}, ${k.catatanVerifikasi ?? null}, now())`);
      }
      for (const u of value?.umat ?? []) {
        queries.push(sql`INSERT INTO umat (id, id_kk, nama, jenis_kelamin, tanggal_lahir, agama, status, kub, alamat, nik, tempat_lahir, pendidikan, pekerjaan, golongan_darah, status_perkawinan, tanggal_perkawinan, status_hubungan_keluarga, kewarganegaraan, nama_ayah, nama_ibu, updated_at) VALUES (${u.id}, ${u.idKK ? u.idKK : null}, ${u.nama ?? ''}, ${u.jenisKelamin ?? ''}, ${u.tanggalLahir ?? ''}, ${u.agama ?? ''}, ${u.status ?? ''}, ${u.KUB ?? ''}, ${u.alamat ?? ''}, ${u.nik ?? null}, ${u.tempatLahir ?? null}, ${u.pendidikan ?? null}, ${u.pekerjaan ?? null}, ${u.golonganDarah ?? null}, ${u.statusPerkawinan ?? null}, ${u.tanggalPerkawinan ?? null}, ${u.statusHubunganKeluarga ?? null}, ${u.kewarganegaraan ?? null}, ${u.namaAyah ?? null}, ${u.namaIbu ?? null}, now())`);
      }
      for (const p of value?.peristiwa ?? []) {
        queries.push(sql`INSERT INTO peristiwa (id, jenis, id_umat, nama, lingkungan, jenis_kelamin, tanggal_lahir, tanggal, keterangan, updated_at) VALUES (${p.id}, ${p.jenis}, ${p.idUmat ? p.idUmat : null}, ${p.nama ?? ''}, ${p.lingkungan ?? ''}, ${p.jenisKelamin ?? ''}, ${p.tanggalLahir ?? ''}, ${p.tanggal ?? null}, ${p.keterangan ?? ''}, now())`);
      }
      for (const r of value?.riwayat ?? value?.riwayatPindahAlamat ?? []) {
        queries.push(sql`INSERT INTO riwayat_pindah_alamat (id, id_umat, tanggal, alamat_lama, kub_lama, alamat_baru, kub_baru, updated_at) VALUES (${r.id}, ${r.idUmat ? r.idUmat : null}, ${r.tanggal ?? ''}, ${r.alamatLama ?? ''}, ${r.KUBLama ?? ''}, ${r.alamatBaru ?? ''}, ${r.KUBBaru ?? ''}, now())`);
      }
      for (const a of value?.audit ?? value?.auditLog ?? []) {
        // Append-only and idempotent for repeated autosave snapshots. Never delete
        // existing audit history when the client sends a partial/stale snapshot.
        queries.push(sql`INSERT INTO audit_log (waktu, aksi, entitas, id_entitas, sebelum, sesudah)
          SELECT ${a.waktu ?? ''}, ${a.aksi ?? ''}, ${a.entitas ?? ''}, ${a.idEntitas ?? ''},
            ${a.sebelum == null ? null : JSON.stringify(a.sebelum)}::jsonb,
            ${a.sesudah == null ? null : JSON.stringify(a.sesudah)}::jsonb
          WHERE NOT EXISTS (
            SELECT 1 FROM audit_log existing
            WHERE existing.waktu = ${a.waktu ?? ''}
              AND existing.aksi = ${a.aksi ?? ''}
              AND existing.entitas = ${a.entitas ?? ''}
              AND existing.id_entitas = ${a.idEntitas ?? ''}
              AND existing.sebelum IS NOT DISTINCT FROM ${a.sebelum == null ? null : JSON.stringify(a.sebelum)}::jsonb
              AND existing.sesudah IS NOT DISTINCT FROM ${a.sesudah == null ? null : JSON.stringify(a.sesudah)}::jsonb
          )`);
      }
      for (const p of value?.penanda ?? []) {
        queries.push(sql`INSERT INTO penanda (id, jenis, pesan, entitas, id_entitas, aktif, updated_at) VALUES (${p.id}, ${p.jenis}, ${p.pesan ?? ''}, ${p.entitas ?? ''}, ${p.idEntitas ?? ''}, ${p.aktif ?? true}, now())`);
      }
      for (const k of value?.keputusanDuplikat ?? []) {
        queries.push(sql`INSERT INTO keputusan_duplikat (id_pasangan, id_a, id_b, keputusan, updated_at) VALUES (${k.idPasangan}, ${k.idA}, ${k.idB}, ${k.keputusan}, now())`);
      }
      for (const k of value?.kk ?? []) {
        for (const l of k.lampiran ?? []) {
          queries.push(sql`INSERT INTO lampiran (id, entitas, id_entitas, nama, tipe, ukuran, sumber, id_drive, diunggah_pada, data_base64) VALUES (${l.id}, 'kk', ${k.id}, ${l.nama}, ${l.tipe}, ${l.ukuran ?? 0}, ${l.sumber ?? 'lokal'}, ${l.idDrive ?? null}, ${l.diunggahPada}, ${l.data?.data ?? null})`);
        }
      }
      for (const u of value?.umat ?? []) {
        for (const l of u.lampiran ?? []) {
          queries.push(sql`INSERT INTO lampiran (id, entitas, id_entitas, nama, tipe, ukuran, sumber, id_drive, diunggah_pada, data_base64) VALUES (${l.id}, 'umat', ${u.id}, ${l.nama}, ${l.tipe}, ${l.ukuran ?? 0}, ${l.sumber ?? 'lokal'}, ${l.idDrive ?? null}, ${l.diunggahPada}, ${l.data?.data ?? null})`);
        }
      }
      await sql.transaction(queries);
      res.setHeader('ETag', String(expectedRevision + 1));
      res.status(200).json({ ok: true, revision: expectedRevision + 1 }); return;
    } catch (err) {
      if (err?.code === '22012' || /division by zero/i.test(err?.message || '')) {
        res.status(409).json({ error: 'Data berubah sejak terakhir dimuat. Muat ulang sebelum menyimpan agar perubahan terbaru tidak tertimpa.' });
        return;
      }
      res.status(500).json({ error: err?.message || 'Gagal menyimpan data.' }); return;
    }
  }

}
