// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import OcrNeedsReview from '../src/ui/screens/OcrNeedsReview.tsx';
import type { AplikasiState } from '../src/state/store.ts';

describe('manual document review without OCR', () => {
  afterEach(() => vi.unstubAllGlobals());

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
    expect(screen.getByText(/Persetujuan dokumen hanya menandai pemeriksaan dokumen/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Setujui pemeriksaan manual' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/ocr-review', expect.objectContaining({ method: 'PATCH' })));
    await waitFor(() => expect(screen.getByText('Status pemeriksaan dokumen: APPROVED')).toBeInTheDocument());
    expect(screen.getByText('Review tersimpan.')).toBeInTheDocument();
  });
});
