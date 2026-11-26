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
          statusReview: 'APPROVED',
          peran: 'SUBJEK',
          dasarPencocokan: 'SPREADSHEET_MANUAL_VERIFIED',
          reviewedBy: 'spreadsheet-import',
          reviewedAt: '2026-11-26T10:00:00.000Z',
          url: '/api/source-documents?umatId=UM-001&fileId=DOC-1',
          workspaceUrl: '#/document-center/DOC-1',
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
    expect(await screen.findByText(/Belum ada scan yang terhubung ke Umat ini/)).toBeInTheDocument();
  });
  it('shows pending links without exposing a scan preview before the relationship is approved', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({
        items: [{
          dokumenId: 'DOC-PENDING',
          namaFile: 'KK-UMAT.jpg',
          kub: 'KUB 1',
          kategori: 'KK',
          mimeType: 'image/jpeg',
          ukuran: 4096,
          statusReview: 'NEEDS_CONFIRMATION',
          peran: 'ANGGOTA_KELUARGA',
          dasarPencocokan: 'OCR_NAME_KUB_EXACT',
          reviewedBy: null,
          reviewedAt: null,
          url: null,
          workspaceUrl: '#/document-center/DOC-PENDING',
        }],
      }),
    } as Response)));

    render(<UmatScanEvidence idUmat="UM-003" />);
    expect(await screen.findByText('KK-UMAT.jpg')).toBeInTheDocument();
    expect(screen.getByText('Perlu konfirmasi')).toBeInTheDocument();
    expect(screen.getByText(/File scan tersimpan dan checksum terverifikasi/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Buka ruang kerja dokumen/ })).toHaveAttribute(
      'href', '#/document-center/DOC-PENDING',
    );
    expect(screen.queryByRole('img', { name: 'Pratinjau scan KK-UMAT.jpg' })).not.toBeInTheDocument();
  });

});
