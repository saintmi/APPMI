// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import OcrNeedsReview from '../src/ui/screens/OcrNeedsReview.tsx';
import type { AplikasiState } from '../src/state/store.ts';

describe('manual document review without OCR', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it('shows raw OCR text separately from structured fields and marks it unverified', async () => {
    const document = {
      dokumen_id: 'DOC-OCR-RAW-1',
      source_path: 'docs/KUB1/surat-uji.jpg',
      mime_type: 'image/jpeg',
      file_size_bytes: 123,
      kub: 'KUB 1',
      kategori_folder: 'Surat Baptis',
      kategori_terbaca: null,
      status_pipeline: 'OCR_DONE',
      document_status: 'PENDING',
      storage_verified: true,
      notes: null,
      fields: [],
      matches: [],
      proposals: [],
      ocr_run: {
        ocr_status: 'OCR_DONE',
        mean_confidence: 91.5,
        char_count: 15,
        raw_text: 'Nama: Maria Uji',
        engine: 'Tesseract 5.5.0',
        processed_at: '2026-11-22T00:00:00.000Z',
      },
    };
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({ items: [document], nextCursor: null }),
    })) as unknown as typeof fetch);

    render(<OcrNeedsReview st={{ umat: [] } as unknown as AplikasiState} />);
    fireEvent.click(await screen.findByText('Lihat hasil OCR mentah (Tesseract)'));
    expect(screen.getByText('Nama: Maria Uji')).toBeInTheDocument();
    expect(screen.getByText(/belum diverifikasi/i)).toBeInTheDocument();
  });

  it('blocks approval when the source scan has not been verified in private storage', async () => {
    const document = {
      dokumen_id: 'DOC-UNVERIFIED-1',
      source_path: 'docs/KUB1/scan-belum-tersimpan.jpg',
      mime_type: 'image/jpeg',
      file_size_bytes: 123,
      kub: 'KUB 1',
      kategori_folder: 'KK',
      kategori_terbaca: null,
      status_pipeline: 'OCR_DONE',
      document_status: 'PENDING',
      storage_verified: false,
      notes: null,
      fields: [],
      matches: [],
      proposals: [],
      ocr_run: null,
    };
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({ items: [document], nextCursor: null }),
    })) as unknown as typeof fetch);
    render(<OcrNeedsReview st={{ umat: [] } as unknown as AplikasiState} />);
    expect(await screen.findByText(/Scan asli belum terverifikasi di penyimpanan private/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Setujui pemeriksaan manual' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Tolak dokumen' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Perlu konfirmasi' })).toBeEnabled();
  });

  it('lets an admin approve a source document with zero OCR fields without changing canonical data', async () => {
    let approved = false;
    const document = {
      dokumen_id: 'DOC-NO-OCR-001',
      source_path: 'docs/KUB1/dokumen-uji.pdf',
      mime_type: 'application/pdf',
      file_size_bytes: 123,
      kub: 'KUB 1',
      kategori_folder: 'SURAT',
      kategori_terbaca: null,
      status_pipeline: 'NEEDS_REVIEW',
      document_status: 'PENDING',
      storage_verified: true,
      notes: null,
      fields: [],
      matches: [],
      proposals: [],
    };
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, options?: RequestInit) => {
      if (options?.method === 'PATCH') {
        const body = JSON.parse(String(options.body));
        expect(body).toEqual(expect.objectContaining({
          type: 'DOCUMENT',
          id: 'DOC-NO-OCR-001',
          action: 'APPROVE',
        }));
        approved = true;
        return {
          ok: true,
          json: async () => ({
            item: { id: 'DOC-NO-OCR-001', review_status: 'APPROVED' },
            canonicalChanged: false,
            conflict: false,
            action: 'APPROVE',
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          items: [{ ...document, document_status: approved ? 'APPROVED' : 'PENDING' }],
          nextCursor: null,
        }),
      } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('crypto', { randomUUID: () => 'manual-review-request-001' });

    render(<OcrNeedsReview st={{ umat: [] } as unknown as AplikasiState} />);
    expect(await screen.findByText('Field OCR (0)')).toBeInTheDocument();
    expect(screen.getByText(/Antrean ini hanya memuat dokumen yang belum disahkan atau masih memiliki relasi yang belum pasti/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Setujui pemeriksaan manual' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/ocr-review', expect.objectContaining({ method: 'PATCH' })));
    await waitFor(() => expect(screen.getByText('Status pemeriksaan dokumen: APPROVED')).toBeInTheDocument());
    expect(screen.getByText('Review tersimpan.')).toBeInTheDocument();
  });
});
