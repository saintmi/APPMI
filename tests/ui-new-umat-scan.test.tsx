// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import type { Lampiran } from '../src/engine/types.ts';
import type { Snapshot } from '../src/state/store.ts';

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  prepare: vi.fn(),
  upload: vi.fn(),
}));

vi.mock('../src/db/database.ts', () => ({
  db: { formDrafts: {
    get: vi.fn(async () => undefined),
    put: vi.fn(async () => undefined),
    delete: vi.fn(async () => undefined),
  } },
}));
vi.mock('../src/state/autoSave.ts', () => ({
  persistensiAktif: () => ({ simpan: mocks.save }),
}));
vi.mock('../src/utils/attachment-compression.ts', () => ({
  buatLampiranDariFile: mocks.prepare,
}));
vi.mock('../src/utils/source-document-intake.ts', () => ({
  uploadSourceDocumentForUmat: mocks.upload,
}));

import { useAplikasi } from '../src/state/store.ts';
import UmatScreen from '../src/ui/screens/Umat.tsx';

function emptySnapshot(): Snapshot {
  return {
    settings: { namaLingkungan: 'Test', daftarKUB: ['KUB 1'], tahunStatistik: 2026, tanggalAcuan: '31/12/2026' },
    umat: [],
    kk: [],
    peristiwa: [],
    riwayat: [],
    audit: [],
    penanda: [],
    keputusanDuplikat: [],
    indeksUndo: 0,
  };
}

function prepared(file: File): Lampiran {
  return {
    id: 'L-' + file.name,
    nama: file.name,
    tipe: file.type,
    ukuran: 3,
    sumber: 'lokal',
    diunggahPada: '2026-11-23T00:00:00.000Z',
    data: new Uint8Array([1, 2, 3]).buffer,
    sha256: 'a'.repeat(64),
    kategoriDokumen: 'KTP',
    statusVerifikasi: 'MENUNGGU',
  };
}

describe('Umat new-member multi-scan intake', () => {
  let previewSequence = 0;
  beforeEach(() => {
    previewSequence = 0;
    useAplikasi.getState().muatDariSnapshot(emptySnapshot());
    mocks.save.mockReset().mockResolvedValue(undefined);
    mocks.prepare.mockReset().mockImplementation(async (file: File) => prepared(file));
    mocks.upload.mockReset().mockResolvedValue({ docId: 'doc_123e4567-e89b-12d3-a456-426614174000', alreadyCompleted: false });
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:scan-preview-' + (++previewSequence)) });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  });

  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  async function openAndFillForm(files: File[]) {
    const user = userEvent.setup();
    render(<UmatScreen />);
    await user.click(screen.getByRole('button', { name: 'Tambah Umat' }));
    fireEvent.change(screen.getByPlaceholderText('Nama lengkap'), { target: { value: 'Umat Test Scan' } });
    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[2], { target: { value: 'KUB 1' } });
    const fileInput = document.querySelector('input[type="file"]');
    if (!(fileInput instanceof HTMLInputElement)) throw new Error('Input scan tidak ditemukan.');
    fireEvent.change(fileInput, { target: { files } });
    await screen.findByText(new RegExp(files.length + ' turunan scan siap'));
    return user;
  }

  it('saves the member before uploading every scan to the audited source registry', async () => {
    const files = [
      new File(['one'], 'ktp.jpg', { type: 'image/jpeg' }),
      new File(['two'], 'baptis.jpg', { type: 'image/jpeg' }),
    ];
    const user = await openAndFillForm(files);
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    await screen.findByText(/dan 2 scan berhasil disimpan ke penyimpanan privat/);
    expect(mocks.save).toHaveBeenCalledTimes(2);
    expect(mocks.prepare).toHaveBeenCalledTimes(2);
    expect(mocks.upload).toHaveBeenCalledTimes(2);
    const state = useAplikasi.getState();
    expect(state.umat).toHaveLength(1);
    expect(state.umat[0].nama).toBe('Umat Test Scan');
    expect(state.umat[0].lampiran).toEqual([]);
    expect(mocks.upload.mock.calls.every(call => call[0] === state.umat[0].id)).toBe(true);
  });

  it('keeps only failed scans locally and gives an explicit retry path', async () => {
    const files = [
      new File(['one'], 'ktp.jpg', { type: 'image/jpeg' }),
      new File(['two'], 'baptis.jpg', { type: 'image/jpeg' }),
    ];
    mocks.upload
      .mockResolvedValueOnce({ docId: 'doc_1', alreadyCompleted: false })
      .mockRejectedValueOnce(new Error('Object storage timeout'));
    const user = await openAndFillForm(files);
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    await screen.findByText(/1\/2 scan berhasil masuk antrean dokumen privat/);
    const umat = useAplikasi.getState().umat[0];
    expect(umat.lampiran).toHaveLength(1);
    expect(umat.lampiran[0].nama).toBe('baptis.jpg');
    expect(umat.lampiran[0].storageStatus).toBe('FAILED');
    expect(mocks.save).toHaveBeenCalledTimes(2);
  });
});
