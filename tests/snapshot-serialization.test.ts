import { describe, expect, it } from 'vitest';
import type { Snapshot } from '../src/state/store.ts';
import { deserializeSnapshot, serializeSnapshot, toRemoteSerializable } from '../src/state/snapshot-serialization.ts';

function snapshotWithBinary(size: number): Snapshot {
  const bytes = new Uint8Array(size);
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = index % 256;
  return {
    settings: null,
    umat: [{
      id: 'U-1', nama: 'Uji', jenisKelamin: 'Laki-laki', tanggalLahir: '01/01/1980',
      agama: 'Katolik', status: 'Aktif', KUB: 'KUB 1', idKK: '',
      lampiran: [{
        id: 'L-1', nama: 'scan.pdf', tipe: 'application/pdf', ukuran: size,
        sumber: 'lokal', diunggahPada: '2026-11-20T00:00:00.000Z',
        data: bytes.buffer,
        kategoriDokumen: 'KARTU_BAPTIS', statusVerifikasi: 'MENUNGGU',
        sumberData: 'SCAN_OCR', sha256: 'a'.repeat(64),
      }],
    }],
    kk: [{
      id: 'KK-1', nomorKK: '1', namaKepalaKeluarga: 'Uji', alamat: '', KUB: 'KUB 1',
      lampiran: [{
        id: 'L-KK-1', nama: 'kk-scan.pdf', tipe: 'application/pdf', ukuran: size,
        sumber: 'lokal', diunggahPada: '2026-11-20T00:00:00.000Z', data: bytes.buffer,
      }],
    }],
    peristiwa: [], riwayat: [], audit: [], penanda: [], keputusanDuplikat: [], indeksUndo: -1,
  } as unknown as Snapshot;
}

describe('lossless snapshot serialization', () => {
  it('preserves binary attachment bytes and document metadata', () => {
    const original = snapshotWithBinary(3);
    const restored = deserializeSnapshot(serializeSnapshot(original));
    const attachment = restored.umat[0].lampiran[0];
    expect(Array.from(new Uint8Array(attachment.data))).toEqual([0, 1, 2]);
    expect(attachment.kategoriDokumen).toBe('KARTU_BAPTIS');
    expect(attachment.sumberData).toBe('SCAN_OCR');
  });

  it('omits binary attachment payloads from cloud serialization while retaining metadata', () => {
    const original = snapshotWithBinary(64);
    const remote = toRemoteSerializable(original) as { umat: Array<{ lampiran: Array<Record<string, unknown>> }>; kk: Array<{ lampiran: Array<Record<string, unknown>> }> };
    const attachment = remote.umat[0].lampiran[0];
    expect(attachment.nama).toBe('scan.pdf');
    expect(attachment.ukuran).toBe(64);
    expect(attachment.sha256).toBe('a'.repeat(64));
    expect(attachment.sumber).toBe('metadata-only');
    expect(attachment).not.toHaveProperty('data');
    const kkAttachment = remote.kk[0].lampiran[0];
    expect(kkAttachment.nama).toBe('kk-scan.pdf');
    expect(kkAttachment.sumber).toBe('metadata-only');
    expect(kkAttachment).not.toHaveProperty('data');
    expect(JSON.stringify(remote)).not.toContain('ArrayBuffer');
  });


  it('retains a verified private-storage marker in cloud metadata', () => {
    const original = snapshotWithBinary(12);
    original.umat[0].lampiran[0].storageStatus = 'VERIFIED';
    const remote = toRemoteSerializable(original) as { umat: Array<{ lampiran: Array<Record<string, unknown>> }> };
    const attachment = remote.umat[0].lampiran[0];
    expect(attachment.sumber).toBe('private-storage');
    expect(attachment.storageStatus).toBe('VERIFIED');
    expect(attachment).not.toHaveProperty('data');
  });

  it('serializes large attachments in bounded chunks without losing bytes', () => {
    const original = snapshotWithBinary(200_000);
    const restored = deserializeSnapshot(serializeSnapshot(original));
    const bytes = new Uint8Array(restored.umat[0].lampiran[0].data);
    expect(bytes).toHaveLength(200_000);
    expect(bytes[0]).toBe(0);
    expect(bytes[32_768]).toBe(0);
    expect(bytes[199_999]).toBe(199_999 % 256);
  });
});
