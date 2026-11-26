// ============================================================================
// Navigasi APPMI — berorientasi alur kerja petugas dan dokumen sebagai bukti.
// Hanya rute yang benar-benar tersedia yang boleh ditampilkan sebagai menu.
// ============================================================================

import type { Rute } from './router.ts';
import type { Penanda } from '../engine/types.ts';

export interface MenuItem {
  label: string;
  rute: Rute;
}

export interface MenuGrup {
  label: string;
  items: MenuItem[];
}

export const MENU: MenuGrup[] = [
  { label: 'Dashboard', items: [{ label: 'Pusat Kendali', rute: { layar: 'beranda' } }] },
  {
    label: 'Master Data',
    items: [
      { label: 'Data Umat', rute: { layar: 'umat' } },
      { label: 'Data Keluarga', rute: { layar: 'kk' } },
      { label: 'Peristiwa & Sakramen', rute: { layar: 'peristiwa' } },
      { label: 'Mode Tabel', rute: { layar: 'modetabel' } },
    ],
  },
  {
    label: 'Dokumen & Bukti',
    items: [
      { label: 'Document Center', rute: { layar: 'document-center' } },
      { label: 'Pemeriksaan Dokumen (OCR)', rute: { layar: 'ocr-review' } },
      { label: 'Impor Dokumen/Data', rute: { layar: 'impor' } },
    ],
  },
  {
    label: 'Kualitas & Rekonsiliasi',
    items: [
      { label: 'Perlu dilengkapi', rute: { layar: 'penanda', jenis: 'Perlu dilengkapi' } },
      { label: 'Perlu konfirmasi', rute: { layar: 'penanda', jenis: 'Perlu konfirmasi' } },
      { label: 'Duplikat', rute: { layar: 'duplikat' } },
      { label: 'Konflik Data', rute: { layar: 'rekonsiliasi' } },
      { label: 'Riwayat Perubahan', rute: { layar: 'perubahan' } },
    ],
  },
  {
    label: 'Laporan',
    items: [
      { label: 'Rekap Statistik', rute: { layar: 'rekap' } },
      { label: 'Ekspor Excel', rute: { layar: 'ekspor' } },
    ],
  },
  {
    label: 'Administrasi',
    items: [
      { label: 'Pengaturan', rute: { layar: 'pengaturan' } },
      { label: 'Cadangan & Pemulihan', rute: { layar: 'cadangan' } },
    ],
  },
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
  return grup.items.some((i) => itemAktif(i, sekarang));
}

export function penandaBadge(penanda: Penanda[]): { [jenis: string]: number } {
  const hitung: { [jenis: string]: number } = {};
  for (const p of penanda) {
    if (!p.aktif) continue;
    hitung[p.jenis] = (hitung[p.jenis] ?? 0) + 1;
  }
  return hitung;
}
