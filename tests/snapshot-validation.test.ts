import { describe, expect, it } from 'vitest';
import { validateSnapshot } from '../src/state/snapshot-validation.js';

function validSnapshot() {
  return {
    settings: null,
    kk: [{ id: 'KK-1', lampiran: [] }],
    umat: [{ id: 'U-1', idKK: 'KK-1', lampiran: [] }],
    peristiwa: [{ id: 'E-1', idUmat: 'U-1' }],
    riwayat: [],
    audit: [],
    penanda: [],
    keputusanDuplikat: [],
    indeksUndo: -1,
  };
}

describe('shared snapshot restore validation', () => {
  it('accepts a complete snapshot and rejects malformed top-level input', () => {
    expect(validateSnapshot(validSnapshot())).toBeNull();
    expect(validateSnapshot(null)).toMatch(/Format snapshot/);
    expect(validateSnapshot({ umat: [] })).toMatch(/snapshot parsial ditolak/);
  });

  it('rejects duplicate IDs and dangling relations before restore', () => {
    const duplicate = validSnapshot();
    duplicate.kk.push({ id: 'KK-1', lampiran: [] });
    expect(validateSnapshot(duplicate)).toMatch(/ID duplikat/);

    const orphan = validSnapshot();
    orphan.umat[0].idKK = 'KK-MISSING';
    expect(validateSnapshot(orphan)).toMatch(/Umat→KK/);
  });

  it('rejects local attachment metadata when binary payload is missing', () => {
    const invalid = validSnapshot();
    invalid.umat[0].lampiran = [{ id: 'L-1', nama: 'scan.pdf', tipe: 'application/pdf', sumber: 'lokal', ukuran: 10 }];
    expect(validateSnapshot(invalid)).toMatch(/Data biner lampiran/);
  });

  it('rejects attachment metadata whose declared size differs from the binary payload', () => {
    const invalid = validSnapshot();
    invalid.umat[0].lampiran = [{
      id: 'L-1', nama: 'scan.pdf', tipe: 'application/pdf',
      sumber: 'lokal', ukuran: 20, data: new ArrayBuffer(10),
    }];
    expect(validateSnapshot(invalid)).toMatch(/tidak cocok/);
  });

  it('allows multi-file local batches above the retired 2.5 MB snapshot cap', () => {
    const value = validSnapshot();
    value.umat[0].lampiran = [
      { id: 'L-1', nama: 'a.jpg', tipe: 'image/jpeg', sumber: 'lokal', ukuran: 2 * 1024 * 1024, data: new ArrayBuffer(2 * 1024 * 1024) },
      { id: 'L-2', nama: 'b.jpg', tipe: 'image/jpeg', sumber: 'lokal', ukuran: 2 * 1024 * 1024, data: new ArrayBuffer(2 * 1024 * 1024) },
    ];
    expect(validateSnapshot(value)).toBeNull();
  });

  it('accepts metadata-only and private-storage attachment provenance without local binary', () => {
    const value = validSnapshot();
    value.umat[0].lampiran = [
      { id: 'L-META', nama: 'a.jpg', tipe: 'image/jpeg', sumber: 'metadata-only', ukuran: 20 * 1024 * 1024 },
      { id: 'L-PRIVATE', nama: 'b.jpg', tipe: 'image/jpeg', sumber: 'private-storage', ukuran: 20 * 1024 * 1024, storageStatus: 'VERIFIED' },
    ];
    expect(validateSnapshot(value)).toBeNull();
  });

  it('rejects invalid document provenance, verification status and OCR confidence', () => {
    const invalid = validSnapshot();
    invalid.umat[0].lampiran = [{
      id: 'L-1', nama: 'scan.pdf', tipe: 'application/pdf', sumber: 'lokal', ukuran: 10,
      data: new ArrayBuffer(10), kategoriDokumen: 'DOKUMEN_TIDAK_DIKENAL',
    }];
    expect(validateSnapshot(invalid)).toMatch(/Kategori dokumen/);

    const confidence = validSnapshot();
    confidence.umat[0].lampiran = [{
      id: 'L-2', nama: 'scan.pdf', tipe: 'application/pdf', sumber: 'lokal', ukuran: 10,
      data: new ArrayBuffer(10), confidenceOcr: 150,
    }];
    expect(validateSnapshot(confidence)).toMatch(/Confidence OCR/);
  });

  it('rejects malformed attachment metadata and duplicate attachment IDs', () => {
    const malformed = validSnapshot();
    malformed.umat[0].lampiran = [{ id: 'L-1', nama: 'file.pdf' }];
    expect(validateSnapshot(malformed)).toMatch(/Metadata lampiran/);

    const duplicate = validSnapshot();
    duplicate.kk[0].lampiran = [{ id: 'L-1', nama: 'a.pdf', tipe: 'application/pdf', sumber: 'lokal', ukuran: 10, data: new ArrayBuffer(10) }];
    duplicate.umat[0].lampiran = [{ id: 'L-1', nama: 'b.pdf', tipe: 'application/pdf', sumber: 'lokal', ukuran: 10, data: new ArrayBuffer(10) }];
    expect(validateSnapshot(duplicate)).toMatch(/ID lampiran duplikat/);
  });
});
