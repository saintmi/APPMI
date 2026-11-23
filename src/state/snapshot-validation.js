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
  let totalLampiranBytes = 0;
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
        const ukuranLampiran = Number(attachment.ukuran ?? 0);
        if (!Number.isSafeInteger(ukuranLampiran) || ukuranLampiran <= 0 || ukuranLampiran > 2 * 1024 * 1024) return 'Ukuran setiap lampiran harus lebih dari 0 dan tidak boleh melebihi 2 MB.';
        if ((attachment.sumber ?? 'lokal') === 'lokal') {
          totalLampiranBytes += ukuranLampiran;
          if (totalLampiranBytes > 225 * 1024 * 1024) return 'Total lampiran lokal snapshot melebihi batas aman 225 MB.';
        }
        if (attachment.kategoriDokumen != null && !['KTP', 'KK', 'KARTU_BAPTIS', 'KOMUNI_PERTAMA', 'KRISMA', 'PERKAWINAN', 'LAINNYA'].includes(attachment.kategoriDokumen)) return 'Kategori dokumen lampiran tidak valid.';
        if (attachment.statusVerifikasi != null && !['MENUNGGU', 'TERVERIFIKASI', 'PERLU_REVISI'].includes(attachment.statusVerifikasi)) return 'Status verifikasi dokumen tidak valid.';
        if (attachment.statusVerifikasi === 'TERVERIFIKASI' && (!attachment.diverifikasiOleh || !attachment.diverifikasiPada)) return 'Dokumen terverifikasi harus mencatat pemeriksa dan waktu verifikasi.';
        if (attachment.sumberData != null && !['UNGGAH', 'SCAN_OCR', 'IMPOR'].includes(attachment.sumberData)) return 'Provenance dokumen tidak valid.';
        if (attachment.confidenceOcr != null && (!Number.isFinite(attachment.confidenceOcr) || attachment.confidenceOcr < 0 || attachment.confidenceOcr > 100)) return 'Confidence OCR harus berada pada rentang 0 sampai 100.';
        if (attachment.sha256 != null && !/^[a-f0-9]{64}$/i.test(attachment.sha256)) return 'Hash SHA-256 lampiran tidak valid.';
        if (attachment.sumber != null && !['lokal', 'metadata-only', 'private-storage'].includes(attachment.sumber)) return 'Sumber penyimpanan lampiran tidak valid.';
        if ((attachment.sumber ?? 'lokal') === 'lokal') {
          const serializedData = attachment.data && typeof attachment.data === 'object' ? attachment.data : null;
          const dataValid = attachment.data instanceof ArrayBuffer ||
            (serializedData && serializedData.__type === 'ArrayBuffer' && typeof serializedData.data === 'string');
          if (!dataValid) return 'Data biner lampiran lokal tidak lengkap atau rusak.';
          let panjangData = -1;
          if (attachment.data instanceof ArrayBuffer) {
            panjangData = attachment.data.byteLength;
          } else if (serializedData && typeof serializedData.data === 'string') {
            const base64 = serializedData.data;
            if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)) return 'Encoding Base64 lampiran tidak valid.';
            const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
            panjangData = (base64.length * 3) / 4 - padding;
          }
          if (panjangData !== ukuranLampiran) return 'Ukuran payload biner lampiran tidak cocok dengan metadata.';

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
