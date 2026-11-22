// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import UmatScanEvidence from '../src/ui/components/UmatScanEvidence.tsx';

describe('Umat scan evidence preview', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('renders a verified image scan and a full-size private preview link', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({
        items: [{
          dokumenId: 'DOC-1',
          namaFile: 'KTP-UMAT.jpg',
          kub: 'KUB 1',
          kategori: 'KTP',
          mimeType: 'image/jpeg',
          ukuran: 2048,
          url: '/api/source-documents?umatId=UM-001&fileId=DOC-1',
        }],
      }),
    } as Response)));

    render(<UmatScanEvidence idUmat="UM-001" />);
    expect(await screen.findByRole('img', { name: 'Pratinjau scan KTP-UMAT.jpg' })).toHaveAttribute(
      'src', '/api/source-documents?umatId=UM-001&fileId=DOC-1',
    );
    expect(screen.getByRole('link', { name: 'Buka ukuran penuh' })).toHaveAttribute(
      'href', '/api/source-documents?umatId=UM-001&fileId=DOC-1',
    );
    expect(screen.getByText(/Akses dicatat untuk audit/)).toBeInTheDocument();
  });

  it('explains when no verified scan is linked to the Umat', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ items: [] }) } as Response)));
    render(<UmatScanEvidence idUmat="UM-002" />);
    expect(await screen.findByText(/Belum ada scan terverifikasi yang dikaitkan/)).toBeInTheDocument();
  });
});
