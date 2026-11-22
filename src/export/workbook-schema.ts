import type { JenisPeristiwa } from '../engine/types.ts';

/** Exact column order audited from public/template/Form_Statistik_Umat.xlsx. */
export const WORKBOOK_SHEET_NAMES = [
  'PETUNJUK', 'LIST', 'DATA KK', 'DATA UMAT', 'BAPTIS', 'DITERIMA MASUK',
  'MUTASI', 'PINDAH AGAMA', 'KOMUNI PERTAMA', 'PERKAWINAN GEREJANI',
  'PEMBUBARAN', 'PERMINYAKAN SUCI', 'KEMATIAN', 'SEMINARI BIARA',
  'REKAP LINGKUNGAN', 'REKAP DETAIL', 'DASHBOARD',
] as const;

export const WORKBOOK_TABLE_HEADERS: Record<string, readonly string[]> = {
  'DATA KK': ['ID KK', 'Nama KK', 'Alamat', 'Kelurahan', 'Lingkungan', 'Basis/Stasi', 'Telp/HP', 'Email', 'Status Perkawinan', 'Tanggal Input', 'Keterangan'],
  'DATA UMAT': ['ID Umat', 'ID KK', 'Nama Lengkap', 'Jenis Kelamin', 'Tanggal Lahir', 'Umur 31/12/2026', 'Agama', 'Lingkungan', 'Basis/Stasi', 'Daerah/Desa', 'Status Umat', 'Tanggal Baptis', 'Paroki/Gereja Baptis', 'No Buku Baptis', 'Tanggal Komuni I', 'Paroki/Gereja Komuni I', 'Tanggal Krisma', 'Paroki/Gereja Krisma', 'Pendidikan Terakhir', 'Profesi', 'Golongan Darah', 'NIK (opsional)', 'No KK (opsional)', 'Telp/HP', 'Email', 'Keterangan'],
  BAPTIS: ['ID Umat', 'Nama', 'Lingkungan', 'Jenis Kelamin', 'Tanggal Lahir', 'Tanggal Baptis', 'Umur Saat Baptis', 'Keterangan'],
  'DITERIMA MASUK': ['ID Umat', 'Nama', 'Lingkungan', 'Tanggal Masuk', 'Asal Gereja Kristen', 'Tanpa Baptis', 'Keterangan'],
  MUTASI: ['ID Umat', 'Nama', 'Lingkungan', 'Jenis Mutasi', 'Tanggal Mutasi', 'Rute', 'Asal/Tujuan', 'Paroki/Keuskupan', 'Keterangan'],
  'PINDAH AGAMA': ['ID Umat', 'Nama', 'Lingkungan', 'Tanggal Pindah Agama', 'Agama Baru', 'Keterangan'],
  'KOMUNI PERTAMA': ['ID Umat', 'Nama', 'Lingkungan', 'Jenis Kelamin', 'Tanggal Komuni I', 'Paroki/Gereja', 'Keterangan'],
  'PERKAWINAN GEREJANI': ['ID KK', 'Nama Pasangan', 'Lingkungan', 'Tanggal Perkawinan', 'Agama Pasangan', 'Keterangan'],
  PEMBUBARAN: ['ID KK', 'Nama Pasangan', 'Lingkungan', 'Tanggal Pembubaran', 'Pelaksanaan Lewat', 'Keterangan'],
  'PERMINYAKAN SUCI': ['ID Umat', 'Nama', 'Lingkungan', 'Jenis Kelamin', 'Tanggal Sakramen', 'Keterangan'],
  KEMATIAN: ['ID Umat', 'Nama', 'Lingkungan', 'Jenis Kelamin', 'Tanggal Lahir', 'Tanggal Meninggal', 'Umur Saat Meninggal', 'Keterangan'],
  'SEMINARI BIARA': ['ID Umat', 'Nama', 'Lingkungan', 'Jenis Kelamin', 'Jalur Seminari/Biara', 'Status', 'Tanggal Mulai/Status', 'Keterangan'],
  'REKAP LINGKUNGAN': ['Nama Lingkungan', 'KK', 'Jiwa', 'Baptis 2026', 'Diterima dari Kristen Lain', 'Pindah Masuk dari Paroki Lain', 'Pindah Masuk dari Keuskupan Lain', 'Meninggal', 'Pindah Keluar ke Paroki Lain', 'Pindah Keluar ke Keuskupan Lain', 'Pindah Agama', 'Saldo Perubahan', 'Komuni I', 'Perkawinan Gerejani', 'Pembubaran', 'Perminyakan Suci', 'Kematian', 'Mulai Seminari/Biara', 'Sedang Belajar Seminari'],
};

export const EVENT_SHEET_TYPES: Record<string, readonly JenisPeristiwa[]> = {
  BAPTIS: ['BAPTIS'],
  'DITERIMA MASUK': ['DITERIMA MASUK'],
  MUTASI: ['MUTASI', 'MUTASI_KELUAR', 'MUTASI_MASUK', 'PINDAH ALAMAT'],
  'PINDAH AGAMA': ['PINDAH AGAMA'],
  'KOMUNI PERTAMA': ['KOMUNI PERTAMA'],
  'PERKAWINAN GEREJANI': ['PERKAWINAN GEREJANI'],
  PEMBUBARAN: ['PEMBUBARAN'],
  'PERMINYAKAN SUCI': ['PERMINYAKAN SUCI'],
  KEMATIAN: ['KEMATIAN'],
  'SEMINARI BIARA': ['SEMINARI BIARA'],
};

// KRISMA has no dedicated event sheet: its single canonical entry is stored
// in DATA UMAT columns Q:R. PINDAH ALAMAT is represented in MUTASI.
export const SUMMARY_ONLY_EVENT_TYPES: readonly JenisPeristiwa[] = ['KRISMA'];
