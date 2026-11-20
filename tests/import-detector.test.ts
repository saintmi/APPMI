import { describe, expect, it, vi } from 'vitest';
import { klasifikasiSheet, deteksiKolom, deteksiKolomDenganLLM } from '../src/import/detector.ts';
import type { LLMRouter } from '../src/llm/router.ts';

describe('import sheet classification safety', () => {
  it('recognizes only supported Umat, KK and event sheets', () => {
    expect(klasifikasiSheet('DATA UMAT')).toBe('umat');
    expect(klasifikasiSheet('DATA KK')).toBe('kk');
    expect(klasifikasiSheet('BAPTIS')).toBe('peristiwa');
    expect(klasifikasiSheet('LAMPIRAN')).toBe('unknown');
    expect(klasifikasiSheet('CATATAN INTERNAL')).toBe('unknown');
  });

  it('does not run heuristic or LLM inference for unknown sheets', async () => {
    const sheet = {
      nama: 'CATATAN INTERNAL',
      baris: [
        { nomor: 1, sel: { A: 'Nama', B: 'Alamat', C: 'Keterangan' } },
        { nomor: 2, sel: { A: 'Orang Uji', B: 'Jalan Uji', C: 'Catatan' } },
      ],
    };
    const detected = deteksiKolom(sheet, 'unknown');
    expect(detected.jenisSheet).toBe('unknown');
    const panggil = vi.fn();
    const router = { konfigurasi: { diaktifkan: true }, panggil } as unknown as LLMRouter;
    const result = await deteksiKolomDenganLLM(sheet, 'unknown', router, {
      namaLingkungan: 'Uji', daftarKUB: [], tanggalAcuan: '31/12/2026',
    });
    expect(panggil).not.toHaveBeenCalled();
    expect(result.jenisSheet).toBe('unknown');
  });
});
