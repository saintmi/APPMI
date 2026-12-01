// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import DocumentImageViewer from '../src/ui/components/DocumentImageViewer.tsx';

describe('DocumentImageViewer', () => {
  afterEach(cleanup);
  it('opens the local reader, magnifies, adjusts legibility, and preserves the source URL', () => {
    render(<DocumentImageViewer src="/api/source-documents?fileId=DOC-1" documentId="DOC-1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Buka pembaca detail' }));
    expect(screen.getByRole('dialog', { name: 'Pembaca detail dokumen' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }));
    expect(screen.getByText('125%')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Perjelas tulisan' }));
    expect(screen.getByLabelText('Kontras')).toBeInTheDocument();
    expect(screen.getByLabelText('Kecerahan')).toBeInTheDocument();
    expect(screen.getByAltText('Detail scan dokumen')).toHaveAttribute('src', '/api/source-documents?fileId=DOC-1');
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
