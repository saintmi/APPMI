// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import DocumentCenter from '../src/ui/screens/DocumentCenter.tsx';
import type { AplikasiState } from '../src/state/store.ts';

describe('Document Center linkage summary', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows unresolved document and relationship counts for the single staff workflow', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({
        items: [],
        summary: {
          total: 784,
          open: 271,
          approved: 513,
          rejected: 0,
          unlinked: 247,
          link_pending: 24,
          storage_unverified: 0,
        },
        hasMore: false,
      }),
    } as Response)));

    render(<DocumentCenter st={{} as AplikasiState} />);
    expect(await screen.findByText('Belum terhubung')).toBeInTheDocument();
    expect(screen.getByText('247')).toBeInTheDocument();
    expect(screen.getByText('Relasi menunggu')).toBeInTheDocument();
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.getByText(/Prioritaskan dokumen yang belum terhubung/)).toBeInTheDocument();
  });
});
