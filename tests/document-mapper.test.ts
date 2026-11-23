import { describe, expect, it } from 'vitest';
import { rowToLampiran } from '../api/_lib/mappers.js';

describe('document provenance database mapping', () => {
  it('maps category, OCR, checksum and reviewer metadata without losing binary payload', () => {
    const mapped = rowToLampiran({
      id: 'L-1',
      nama: 'kartu-baptis.pdf',
      tipe: 'application/pdf',
      ukuran: '1024',
      sumber: 'lokal',
      id_drive: null,
      diunggah_pada: '2026-11-20T10:00:00.000Z',
      data_base64: 'AQID',
      kategori_dokumen: 'KARTU_BAPTIS',
      status_verifikasi: 'TERVERIFIKASI',
      confidence_ocr: '96.5',
      sumber_data: 'SCAN_OCR',
      sha256: 'a'.repeat(64),
      catatan_verifikasi: 'Nama dan tanggal diverifikasi.',
      diverifikasi_oleh: 'admin',
      diverifikasi_pada: '2026-11-20T11:00:00.000Z',
    });
    expect(mapped.kategoriDokumen).toBe('KARTU_BAPTIS');
    expect(mapped.statusVerifikasi).toBe('TERVERIFIKASI');
    expect(mapped.confidenceOcr).toBe(96.5);
    expect(mapped.sumberData).toBe('SCAN_OCR');
    expect(mapped.sha256).toBe('a'.repeat(64));
    expect(mapped.diverifikasiOleh).toBe('admin');
    expect(mapped.data).toEqual({ __type: 'ArrayBuffer', data: 'AQID' });
  });

  it('restores VERIFIED storage status from the private-storage provenance marker', () => {
    const mapped = rowToLampiran({
      id: 'L-private', nama: 'scan.jpg', tipe: 'image/jpeg', ukuran: 2048,
      sumber: 'private-storage', diunggah_pada: '2026-11-23T00:00:00.000Z',
      sha256: 'b'.repeat(64),
    });
    expect(mapped.sumber).toBe('private-storage');
    expect(mapped.storageStatus).toBe('VERIFIED');
  });

  it('uses safe defaults for legacy attachment rows', () => {
    const mapped = rowToLampiran({
      id: 'L-legacy', nama: 'scan.png', tipe: 'image/png', ukuran: 100,
      sumber: 'lokal', diunggah_pada: '2026-11-01T00:00:00.000Z',
    });
    expect(mapped.kategoriDokumen).toBe('LAINNYA');
    expect(mapped.statusVerifikasi).toBe('MENUNGGU');
    expect(mapped.sumberData).toBe('UNGGAH');
  });
});
