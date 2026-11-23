export function rowToSettings(r) {
  return r ? {
    namaLingkungan: r.nama_lingkungan,
    daftarKUB: r.daftar_kub ?? [],
    tahunStatistik: r.tahun_statistik,
    tanggalAcuan: r.tanggal_acuan,
    tema: r.tema ?? 'sistem',
    bahasa: r.bahasa ?? 'id',
    formatTanggal: r.format_tanggal ?? 'DD/MM/YYYY',
    cadanganOtomatis: r.cadangan_otomatis ?? true,
    intervalCadanganMenit: r.interval_cadangan_menit ?? 5,
    retensiAuditHari: r.retensi_audit_hari ?? 365,
    pengaturanLain: r.pengaturan_lain ?? {},
  } : null;
}

export function rowToKk(r) {
  return {
    id: r.id,
    nomorKK: r.nomor_kk,
    namaKepalaKeluarga: r.nama_kepala_keluarga,
    alamat: r.alamat,
    KUB: r.kub,
    rtRw: r.rt_rw ?? undefined,
    kodePos: r.kode_pos ?? undefined,
    desaKelurahan: r.desa_kelurahan ?? undefined,
    kecamatan: r.kecamatan ?? undefined,
    kabupatenKota: r.kabupaten_kota ?? undefined,
    provinsi: r.provinsi ?? undefined,
    tanggalDikeluarkan: r.tanggal_dikeluarkan ?? undefined,
    fileSumber: r.file_sumber ?? undefined,
    namaFileScan: r.nama_file_scan ?? undefined,
    confidenceOcr: r.confidence_ocr ?? undefined,
    catatanVerifikasi: r.catatan_verifikasi ?? undefined,
    lampiran: [],
  };
}

export function rowToUmat(r) {
  return {
    id: r.id,
    idKK: r.id_kk ?? '',
    nama: r.nama,
    jenisKelamin: r.jenis_kelamin,
    tanggalLahir: r.tanggal_lahir,
    agama: r.agama,
    status: r.status,
    statusAdministratif: r.status_administratif ? {
      status: r.status_administratif,
      kategoriAlasan: r.status_administratif_kategori_alasan,
      alasan: r.status_administratif_alasan,
      tanggalEfektif: r.status_administratif_tanggal_efektif,
      updatedBy: r.status_administratif_updated_by,
      updatedAt: r.status_administratif_updated_at,
    } : null,
    KUB: r.kub,
    alamat: r.alamat,
    nik: r.nik ?? undefined,
    tempatLahir: r.tempat_lahir ?? undefined,
    pendidikan: r.pendidikan ?? undefined,
    pekerjaan: r.pekerjaan ?? undefined,
    golonganDarah: r.golongan_darah ?? undefined,
    statusPerkawinan: r.status_perkawinan ?? undefined,
    tanggalPerkawinan: r.tanggal_perkawinan ?? undefined,
    statusHubunganKeluarga: r.status_hubungan_keluarga ?? undefined,
    kewarganegaraan: r.kewarganegaraan ?? undefined,
    namaAyah: r.nama_ayah ?? undefined,
    namaIbu: r.nama_ibu ?? undefined,
    lampiran: [],
  };
}

export function rowToPeristiwa(r) {
  return {
    id: r.id,
    jenis: r.jenis,
    idUmat: r.id_umat ?? '',
    idUmatPasangan: r.id_umat_pasangan ?? undefined,
    nama: r.nama,
    lingkungan: r.lingkungan,
    jenisKelamin: r.jenis_kelamin,
    tanggalLahir: r.tanggal_lahir,
    tanggal: r.tanggal ?? null,
    keterangan: r.keterangan,
  };
}

export function rowToRiwayat(r) {
  return {
    id: r.id,
    idUmat: r.id_umat ?? '',
    tanggal: r.tanggal,
    alamatLama: r.alamat_lama,
    KUBLama: r.kub_lama,
    alamatBaru: r.alamat_baru,
    KUBBaru: r.kub_baru,
  };
}

export function rowToAudit(r) {
  return {
    id: r.id == null ? 0 : Number(r.id),
    waktu: r.waktu,
    aksi: r.aksi,
    entitas: r.entitas,
    idEntitas: r.id_entitas,
    sebelum: r.sebelum ?? null,
    sesudah: r.sesudah ?? null,
  };
}

export function rowToPenanda(r) {
  return {
    id: r.id,
    jenis: r.jenis,
    pesan: r.pesan,
    entitas: r.entitas,
    idEntitas: r.id_entitas,
    aktif: r.aktif,
  };
}

export function rowToKeputusan(r) {
  return {
    idPasangan: r.id_pasangan,
    idA: r.id_a,
    idB: r.id_b,
    keputusan: r.keputusan,
  };
}

export function rowToLampiran(r) {
  return {
    id: r.id,
    nama: r.nama,
    tipe: r.tipe,
    ukuran: Number(r.ukuran),
    sumber: r.sumber,
    storageStatus: r.sumber === 'private-storage' ? 'VERIFIED' : undefined,
    idDrive: r.id_drive ?? undefined,
    diunggahPada: r.diunggah_pada,
    data: r.data_base64 ? { __type: 'ArrayBuffer', data: r.data_base64 } : undefined,
    kategoriDokumen: r.kategori_dokumen ?? 'LAINNYA',
    statusVerifikasi: r.status_verifikasi ?? 'MENUNGGU',
    confidenceOcr: r.confidence_ocr == null ? undefined : Number(r.confidence_ocr),
    sumberData: r.sumber_data ?? 'UNGGAH',
    sha256: r.sha256 ?? undefined,
    namaAsli: r.nama_asli ?? undefined,
    tipeAsli: r.tipe_asli ?? undefined,
    ukuranAsli: r.ukuran_asli == null ? undefined : Number(r.ukuran_asli),
    sha256Asli: r.sha256_asli ?? undefined,
    profilKompresi: r.profil_kompresi ?? undefined,
    dikompresiPada: r.dikompresi_pada ?? undefined,
    catatanVerifikasi: r.catatan_verifikasi ?? undefined,
    diverifikasiOleh: r.diverifikasi_oleh ?? undefined,
    diverifikasiPada: r.diverifikasi_pada ?? undefined,
  };
}
