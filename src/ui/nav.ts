// ============================================================================
// Navigasi APPMI — dikelompokkan menurut pekerjaan petugas, bukan modul teknis.
// Semua rute yang tersedia tetap dipertahankan; tidak ada item navigasi fiktif.
// ============================================================================
import type { Rute } from './router.ts';
import type { Penanda } from '../engine/types.ts';

export interface MenuItem { label: string; rute: Rute; }
export interface MenuGrup { label: string; items: MenuItem[]; }

export const MENU: MenuGrup[] = [
  { label: 'Pusat Kendali', items: [{ label: 'Ringkasan pekerjaan', rute: { layar: 'beranda' } }] },
  { label: 'Data Umat', items: [
    { label: 'Data Umat', rute: { layar: 'umat' } },
    { label: 'Mode Tabel', rute: { layar: 'modetabel' } },
  ] },
  { label: 'Data Keluarga', items: [{ label: 'Data Keluarga', rute: { layar: 'kk' } }] },
  { label: 'Peristiwa & Sakramen', items: [{ label: 'Catat / lihat peristiwa', rute: { layar: 'peristiwa' } }] },
  { label: 'Dokumen & Bukti', items: [
    { label: 'Document Center', rute: { layar: 'document-center' } },
    { label: 'Impor dokumen / data', rute: { layar: 'impor' } },
  ] },
  { label: 'Pemeriksaan & Rekonsiliasi', items: [
    { label: 'Pemeriksaan Dokumen (OCR)', rute: { layar: 'ocr-review' } },
    { label: 'Perlu dilengkapi', rute: { layar: 'penanda', jenis: 'Perlu dilengkapi' } },
    { label: 'Perlu konfirmasi', rute: { layar: 'penanda', jenis: 'Perlu konfirmasi' } },
    { label: 'Duplikat', rute: { layar: 'duplikat' } },
    { label: 'Konflik Data', rute: { layar: 'rekonsiliasi' } },
    { label: 'Riwayat perubahan', rute: { layar: 'perubahan' } },
  ] },
  { label: 'Laporan', items: [
    { label: 'Rekap statistik', rute: { layar: 'rekap' } },
    { label: 'Ekspor Excel', rute: { layar: 'ekspor' } },
  ] },
  { label: 'Administrasi', items: [
    { label: 'Pengaturan', rute: { layar: 'pengaturan' } },
    { label: 'Cadangan & pemulihan', rute: { layar: 'cadangan' } },
  ] },
];

export function itemAktif(item: MenuItem, sekarang: Rute): boolean {
  return itemAktifRute(item.rute, sekarang);
}
export function itemAktifRute(r: Rute, sekarang: Rute): boolean {
  if (r.layar !== sekarang.layar) return false;
  if ('id' in r && 'id' in sekarang) return r.id === sekarang.id;
  if ('jenis' in r && 'jenis' in sekarang) return r.jenis === sekarang.jenis;
  return true;
}
export function grupAktif(grup: MenuGrup, sekarang: Rute): boolean {
  return grup.items.some(item => itemAktif(item, sekarang));
}
export function penandaBadge(penanda: Penanda[]): { [jenis: string]: number } {
  const hitung: { [jenis: string]: number } = {};
  for (const item of penanda) {
    if (!item.aktif) continue;
    hitung[item.jenis] = (hitung[item.jenis] ?? 0) + 1;
  }
  return hitung;
}
