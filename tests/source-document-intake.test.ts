import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Lampiran } from '../src/engine/types.ts';
import { uploadSourceDocumentForUmat } from '../src/utils/source-document-intake.ts';

const attachment: Lampiran = {
  id: 'Lscan-1',
  nama: 'ktp.compressed.jpg',
  tipe: 'image/jpeg',
  ukuran: 3,
  sumber: 'lokal',
  diunggahPada: '2026-11-23T00:00:00.000Z',
  data: new Uint8Array([1, 2, 3]).buffer,
  sha256: 'a'.repeat(64),
  kategoriDokumen: 'KTP',
  statusVerifikasi: 'MENUNGGU',
};

describe('new Umat audited source scan intake', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('prepares, uploads and completes a scan without requiring OCR', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          docId: 'doc_123e4567-e89b-12d3-a456-426614174000',
          uploadUrl: 'https://storage.example.test/put',
          headers: { 'Content-Type': 'image/jpeg' },
        }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ storageVerified: true, status: 'READY_FOR_OCR', linkStatus: 'PENDING' }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const result = await uploadSourceDocumentForUmat('UM-1', attachment, 'KTP');

    expect(result).toEqual({ docId: 'doc_123e4567-e89b-12d3-a456-426614174000', alreadyCompleted: false });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/source-documents-intake');
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual(expect.objectContaining({
      action: 'prepare', umatId: 'UM-1', sha256: 'a'.repeat(64), category: 'KTP',
    }));
    expect(fetchMock.mock.calls[1][1]).toEqual(expect.objectContaining({ method: 'PUT' }));
    expect(JSON.parse(String(fetchMock.mock.calls[2][1]?.body))).toEqual(expect.objectContaining({
      action: 'complete', umatId: 'UM-1', ocr: null,
    }));
  });

  it('forwards optional OCR evidence without making OCR a prerequisite', async () => {
    const ocr = { rawText: 'NIK 1234567890123456', confidence: 91.25 };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          docId: 'doc_123e4567-e89b-12d3-a456-426614174000',
          uploadUrl: 'https://storage.example.test/put',
          headers: { 'Content-Type': 'image/jpeg' },
        }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ storageVerified: true, status: 'OCR_DONE', linkStatus: 'PENDING' }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await uploadSourceDocumentForUmat('UM-1', attachment, 'KTP', ocr);

    expect(JSON.parse(String(fetchMock.mock.calls[2][1]?.body))).toEqual(expect.objectContaining({ ocr }));
  });

  it('does not upload again when the server confirms a completed idempotent retry', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ docId: 'doc_123e4567-e89b-12d3-a456-426614174000', alreadyCompleted: true, status: 'VERIFIED' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await uploadSourceDocumentForUmat('UM-1', attachment);

    expect(result.alreadyCompleted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('keeps the upload unaccepted when private storage rejects the PUT', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          docId: 'doc_123e4567-e89b-12d3-a456-426614174000',
          uploadUrl: 'https://storage.example.test/put',
          headers: { 'Content-Type': 'image/jpeg' },
        }),
      })
      .mockResolvedValueOnce({ ok: false, status: 503 });
    vi.stubGlobal('fetch', fetchMock);

    await expect(uploadSourceDocumentForUmat('UM-1', attachment)).rejects.toThrow('Object storage menolak scan (503).');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
