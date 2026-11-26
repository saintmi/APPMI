// ============================================================================
// Routing berbasis hash: '#/umat/UM00001', '#/penanda/Perlu%20dilengkapi', dst.
// Tanpa dependensi eksternal, aman untuk hosting statis & PWA.
// ============================================================================

export type RuteLayar =
  | 'beranda'
  | 'pengaturan'
  | 'cadangan'
  | 'modetabel'
  | 'umat'
  | 'kk'
  | 'peristiwa'
  | 'rekap'
  | 'ekspor'
  | 'impor'
  | 'penanda'
  | 'duplikat'
  | 'perubahan'
  | 'document-center'
  | 'ocr-review'
  | 'rekonsiliasi';

export interface Rute {
  layar: RuteLayar;
  id?: string;
  jenis?: string;
  tab?: string;
}

function decodeSegment(value: string): string {
  try { return decodeURIComponent(value); } catch { return value; }
}

export function parseRute(hash: string): Rute {
  const s = hash.replace(/^#/, '');
  const segs = s.split('/').filter(Boolean);
  const [layar] = segs;

  const layarValid: RuteLayar[] = ['beranda', 'pengaturan', 'cadangan', 'modetabel', 'umat', 'kk', 'peristiwa', 'rekap', 'ekspor', 'impor', 'penanda', 'duplikat', 'perubahan', 'document-center', 'ocr-review', 'rekonsiliasi'];
  const rute: Rute = { layar: layarValid.includes(layar as RuteLayar) ? (layar as RuteLayar) : 'beranda' };
  if (rute.layar === 'umat' || rute.layar === 'kk') {
    rute.id = segs[1];
    if (segs[2]) rute.tab = decodeSegment(segs[2]);
  } else if (rute.layar === 'document-center') {
    rute.id = segs[1] ? decodeSegment(segs[1]) : undefined;
  } else if (rute.layar === 'peristiwa' || rute.layar === 'penanda') {
    rute.jenis = segs[1] ? decodeSegment(segs[1]) : undefined;
  }
  return rute;
}

export function formatRute(r: Rute): string {
  switch (r.layar) {
    case 'beranda': return '#';
    case 'pengaturan': return '#/pengaturan';
    case 'cadangan': return '#/cadangan';
    case 'modetabel': return '#/modetabel';
    case 'umat': return r.id ? (r.tab ? `#/umat/${r.id}/${encodeURIComponent(r.tab)}` : `#/umat/${r.id}`) : '#/umat';
    case 'kk': return r.id ? (r.tab ? `#/kk/${r.id}/${encodeURIComponent(r.tab)}` : `#/kk/${r.id}`) : '#/kk';
    case 'peristiwa': return r.jenis ? `#/peristiwa/${encodeURIComponent(r.jenis)}` : '#/peristiwa';
    case 'rekap': return '#/rekap';
    case 'ekspor': return '#/ekspor';
    case 'impor': return '#/impor';
    case 'penanda': return r.jenis ? `#/penanda/${encodeURIComponent(r.jenis)}` : '#/penanda';
    case 'duplikat': return '#/duplikat';
    case 'perubahan': return '#/perubahan';
    case 'document-center': return r.id ? `#/document-center/${encodeURIComponent(r.id)}` : '#/document-center';
    case 'ocr-review': return '#/ocr-review';
    case 'rekonsiliasi': return '#/rekonsiliasi';
    default: return '#';
  }
}

export function gotoRute(r: Rute): void {
  window.location.hash = formatRute(r);
}

export function ruteAktif(r: Rute, sekarang: Rute): boolean {
  return (
    r.layar === sekarang.layar &&
    r.id === sekarang.id &&
    r.jenis === sekarang.jenis &&
    r.tab === sekarang.tab
  );
}

export function judulRute(r: Rute): string {
  switch (r.layar) {
    case 'beranda': return 'Beranda';
    case 'pengaturan': return 'Pengaturan Lingkungan';
    case 'cadangan': return 'Cadangan & Pulihkan';
    case 'modetabel': return 'Mode Tabel';
    case 'umat': return r.id ? `Umat ${r.id}` : 'Umat';
    case 'kk': return r.id ? `Keluarga ${r.id}` : 'Keluarga (KK)';
    case 'peristiwa': return r.jenis ? `Peristiwa ${r.jenis}` : 'Peristiwa';
    case 'rekap': return 'Rekap';
    case 'ekspor': return 'Ekspor Excel';
    case 'impor': return 'Impor Data';
    case 'penanda': return r.jenis ? `${r.jenis}` : 'Perlu Ditindaklanjuti';
    case 'duplikat': return 'Duplikat';
    case 'perubahan': return 'Perubahan Otomatis';
    case 'document-center': return 'Document Center';
    case 'ocr-review': return 'OCR — Needs Review';
    case 'rekonsiliasi': return 'Rekonsiliasi Konflik';
    default: return 'APPMI';
  }
}
