import { describe, expect, it, vi } from 'vitest';
import { klasifikasiSheet, deteksiKolom, deteksiKolomDenganLLM, konversiBarisKeKk } from '../src/import/detector.ts';
import type { LLMRouter } from '../src/llm/router.ts';

describe('import sheet classification safety', () => {
  it('recognizes only supported Umat, KK and event sheets', () => {
    expect(klasifikasiSheet('DATA UMAT')).toBe('umat');
    expect(klasifikasiSheet('DATA KK')).toBe('kk');
    expect(klasifikasiSheet('BAPTIS')).toBe('peristiwa');
    expect(klasifikasiSheet('LAMPIRAN')).toBe('unknown');
    expect(klasifikasiSheet('CATATAN INTERNAL')).toBe('unknown');
  });

  it('maps source identifiers to the correct foreign-key fields', () => {
    const umat = deteksiKolom({
      nama: 'DATA UMAT',
      baris: [
        { nomor: 1, sel: { A: 'ID', B: 'Nama', C: 'ID KK' } },
        { nomor: 2, sel: { A: 'UM00001', B: 'Orang Uji', C: 'KK00001' } },
      ],
    }, 'umat');
    expect(umat.pemetaan.find((p) => p.header === 'ID')?.target).toBe('id');
    expect(umat.pemetaan.find((p) => p.header === 'ID KK')?.target).toBe('idKK');

    const kkSheet = {
      nama: 'DATA KK',
      baris: [
        { nomor: 1, sel: { A: 'ID KK', B: 'Nomor KK', C: 'Nama Kepala Keluarga' } },
        { nomor: 2, sel: { A: 'KK00001', B: '1234567890123456', C: 'Kepala Uji' } },
      ],
    };
    const kk = deteksiKolom(kkSheet, 'kk');
    expect(kk.pemetaan.find((p) => p.header === 'ID KK')?.target).toBe('idKK');
    expect(kk.pemetaan.find((p) => p.header === 'Nomor KK')?.target).toBe('nomorKK');
    const converted = konversiBarisKeKk(kkSheet.baris.slice(1), kk.pemetaan, {
      namaLingkungan: 'Uji', daftarKUB: [], tanggalAcuan: '31/12/2026',
    }, 1);
    expect(converted.kk[0].id).toBe('KK00001');

    const event = deteksiKolom({
      nama: 'BAPTIS',
      baris: [
        { nomor: 1, sel: { A: 'ID Umat', B: 'Tanggal Baptis', C: 'Keterangan' } },
        { nomor: 2, sel: { A: 'UM00001', B: '01/01/2020', C: 'Catatan' } },
      ],
    }, 'peristiwa');
    expect(event.pemetaan.find((p) => p.header === 'ID Umat')?.target).toBe('idUmat');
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
