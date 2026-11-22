import { describe, expect, it, vi } from 'vitest';
import { buatLampiranDariFile } from '../src/utils/attachment-compression.ts';

describe('attachment compression and source provenance', () => {
  it('preserves original and derivative metadata for a small PDF', async () => {
    const source = new File([new Uint8Array([37,80,68,70,45,49,46,55])], 'identitas.pdf', { type:'application/pdf' });
    const result = await buatLampiranDariFile(source, { kategoriDokumen:'KTP', sumberData:'UNGGAH' });
    expect(result.namaAsli).toBe('identitas.pdf');
    expect(result.tipeAsli).toBe('application/pdf');
    expect(result.ukuranAsli).toBe(source.size);
    expect(result.sha256Asli).toMatch(/^[a-f0-9]{64}$/);
    expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(result.profilKompresi).toBe('ORIGINAL_UNDER_2MB');
    expect(result.statusVerifikasi).toBe('MENUNGGU');
    expect(result.ukuran).toBe(source.size);
  });

  it('compresses large images to the 2 MB derivative limit and keeps the original hash', async () => {
    const close = vi.fn();
    const canvas = {
      width: 0, height: 0,
      getContext: vi.fn(() => ({ fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() })),
      toBlob: (callback: BlobCallback) => callback(new Blob([new Uint8Array(1_500_000)], { type:'image/jpeg' })),
    };
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width:3000, height:2000, close })));
    vi.stubGlobal('document', { createElement: vi.fn(() => canvas) });
    try {
      const source = new File([new Uint8Array(3 * 1024 * 1024)], 'ktp.jpg', { type:'image/jpeg' });
      const result = await buatLampiranDariFile(source, { kategoriDokumen:'KTP' });
      expect(result.ukuran).toBeLessThanOrEqual(2 * 1024 * 1024);
      expect(result.ukuranAsli).toBe(source.size);
      expect(result.sha256Asli).toMatch(/^[a-f0-9]{64}$/);
      expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(result.sha256).not.toBe(result.sha256Asli);
      expect(result.profilKompresi).toMatch(/^JPEG_/);
      expect(close).toHaveBeenCalledOnce();
    } finally { vi.unstubAllGlobals(); }
  });

  it('does not rewrite or disguise oversized PDF files', async () => {
    const source = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'scan.pdf', { type:'application/pdf' });
    await expect(buatLampiranDariFile(source)).rejects.toThrow(/PDF lebih dari 2 MB/);
  });

  it('rejects unsupported attachment types', async () => {
    const source = new File(['hello'], 'note.txt', { type:'text/plain' });
    await expect(buatLampiranDariFile(source)).rejects.toThrow(/Format lampiran/);
  });
});
