import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  sql: vi.fn(async () => []),
  assertSchemaReady: vi.fn(async () => true),
  verifyToken: vi.fn(async () => ({ username: 'petugas', role: 'admin' })),
  getBearerToken: vi.fn(() => 'session-token'),
  signedUrl: vi.fn(async () => 'https://storage.example.test/signed-document'),
}));
vi.mock('../api/_lib/db.js', () => ({ sql: state.sql, assertSchemaReady: state.assertSchemaReady }));
vi.mock('../api/_lib/auth.js', () => ({ verifyToken: state.verifyToken, getBearerToken: state.getBearerToken }));
vi.mock('../api/_lib/cors.js', () => ({ setCors: vi.fn(), handleOptions: vi.fn(() => false) }));
vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class { send = vi.fn(); },
  GetObjectCommand: class { constructor(public input: unknown) {} },
}));
vi.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: state.signedUrl }));

import handler from '../api/source-documents.js';

function response() {
  const res: Record<string, unknown> = { headers: {} };
  res.status = vi.fn((code: number) => { res.statusCode = code; return res; });
  res.json = vi.fn((body: unknown) => { res.body = body; return res; });
  res.setHeader = vi.fn((key: string, value: string) => { (res.headers as Record<string,string>)[key] = value; });
  res.end = vi.fn(() => res);
  return res as {
    status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn>;
    setHeader: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn>;
    statusCode?: number; body?: unknown; headers: Record<string,string>;
  };
}

describe('source document access', () => {
  beforeEach(() => {
    state.sql.mockReset();
    state.sql.mockResolvedValue([]);
    state.assertSchemaReady.mockReset();
    state.assertSchemaReady.mockResolvedValue(true);
    state.verifyToken.mockReset();
    state.verifyToken.mockResolvedValue({ username: 'petugas', role: 'admin' });
    state.getBearerToken.mockReset();
    state.getBearerToken.mockReturnValue('session-token');
    state.signedUrl.mockReset();
    state.signedUrl.mockResolvedValue('https://storage.example.test/signed-document');
  });

  it('requires an authenticated session', async () => {
    state.getBearerToken.mockReturnValue(null);
    const res = response();
    await handler({ method: 'GET', headers: {}, query: {} }, res);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(state.sql).not.toHaveBeenCalled();
  });

  it('restricts source scans to admin role', async () => {
    state.verifyToken.mockResolvedValue({ username: 'operator', role: 'editor' });
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { fileId: 'DOC-1' } }, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(state.sql).not.toHaveBeenCalled();
  });

  it('fails closed when storage schema is unavailable', async () => {
    state.assertSchemaReady.mockRejectedValue(new Error('missing schema'));
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { fileId: 'DOC-1' } }, res);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(state.sql).not.toHaveBeenCalled();
  });

  it('allows admin review preview of a verified source document and audits before URL release', async () => {
    state.sql.mockResolvedValueOnce([{
      dokumen_id: 'DOC-1', source_path: 'docs/KUB 1/BAPTIS.jpg', mime_type: 'image/jpeg',
      bucket: 'private', object_key: 'source-documents/DOC-1',
    }]).mockResolvedValueOnce([]);
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { fileId: 'DOC-1' } }, res);
    expect(res.status).toHaveBeenCalledWith(302);
    expect(res.headers.Location).toBe('https://storage.example.test/signed-document');
    expect(state.signedUrl).toHaveBeenCalledTimes(1);
    expect(state.sql).toHaveBeenCalledTimes(2);
    expect(state.sql.mock.calls[1][0].join('')).toContain('REVIEW_PREVIEW');
  });

  it('lists all VERIFIED scans linked to a Umat while exposing preview URLs only for approved links', async () => {
    state.sql.mockResolvedValueOnce([
      {
        dokumen_id: 'DOC-UMAT-1', source_path: 'docs/KUB 1/KTP/IDENTITAS.jpg',
        kub: 'KUB 1', kategori_folder: 'KTP', kategori_terbaca: 'KTP',
        mime_type: 'image/jpeg', file_size_bytes: 4567, link_status: 'APPROVED',
        peran: 'SUBJEK', dasar_pencocokan: 'SPREADSHEET_MANUAL_VERIFIED',
        reviewed_by: 'spreadsheet-import', reviewed_at: '2026-11-26T10:00:00.000Z',
      },
      {
        dokumen_id: 'DOC-UMAT-2', source_path: 'docs/KUB 1/KK/KELUARGA.jpg',
        kub: 'KUB 1', kategori_folder: 'KK', kategori_terbaca: 'KK',
        mime_type: 'image/jpeg', file_size_bytes: 7890, link_status: 'NEEDS_CONFIRMATION',
        peran: 'ANGGOTA_KELUARGA', dasar_pencocokan: 'OCR_NAME_KUB_EXACT',
        reviewed_by: null, reviewed_at: null,
      },
    ]);
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { umatId: 'U-1' } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.body).toEqual(expect.objectContaining({
      items: [
        expect.objectContaining({
          dokumenId: 'DOC-UMAT-1', namaFile: 'IDENTITAS.jpg', statusReview: 'APPROVED',
          url: '/api/source-documents?umatId=U-1&fileId=DOC-UMAT-1',
        }),
        expect.objectContaining({
          dokumenId: 'DOC-UMAT-2', namaFile: 'KELUARGA.jpg', statusReview: 'NEEDS_CONFIRMATION',
          url: null, workspaceUrl: '#/document-center/DOC-UMAT-2',
        }),
      ],
    }));
    expect(res.headers['Cache-Control']).toBe('private, no-store');
    expect(state.sql).toHaveBeenCalledTimes(1);
    const query = state.sql.mock.calls[0][0].join('');
    expect(query).toContain("sync_status='VERIFIED'");
    expect(query).toContain('m.id_umat=');
    expect(query).not.toContain("m.status_review='APPROVED'");
    expect(state.signedUrl).not.toHaveBeenCalled();
  });

  it('mints an audited short-lived URL only when a Umat scan is opened', async () => {
    state.sql.mockResolvedValueOnce([{
      dokumen_id: 'DOC-UMAT-1', source_path: 'docs/KUB 1/KTP/IDENTITAS.jpg',
      mime_type: 'image/jpeg', bucket: 'private', object_key: 'source-documents/DOC-UMAT-1',
    }]).mockResolvedValueOnce([]);
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { umatId: 'U-1', fileId: 'DOC-UMAT-1' } }, res);
    expect(res.status).toHaveBeenCalledWith(302);
    expect(res.headers.Location).toBe('https://storage.example.test/signed-document');
    expect(res.headers['Cache-Control']).toBe('private, no-store');
    expect(state.signedUrl).toHaveBeenCalledTimes(1);
    expect(state.sql).toHaveBeenCalledTimes(2);
    expect(state.sql.mock.calls[1][0].join('')).toContain('REVIEW_PREVIEW');
  });

  it('rejects a Umat scan preview when the document is not linked and verified', async () => {
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { fileId: 'DOC-1', umatId: 'U-1' } }, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(state.signedUrl).not.toHaveBeenCalled();
    expect(state.sql).toHaveBeenCalledTimes(1);
  });

  it('does not expose a document that has not been synchronized to private storage', async () => {
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { umatId: 'U-1', eventId: 'P-1', fileId: 'DOC-1' } }, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(state.signedUrl).not.toHaveBeenCalled();
  });

  it('audits access before returning a signed URL for an approved document', async () => {
    state.sql.mockResolvedValueOnce([{
      dokumen_id: 'DOC-1', source_path: 'docs/KUB 1/BAPTIS.jpg', kub: 'KUB 1',
      kategori_folder: 'BAPTIS', kategori_terbaca: 'BAPTIS', mime_type: 'image/jpeg',
      file_size_bytes: 12345, bucket: 'private', object_key: 'source-documents/DOC-1',
    }]).mockResolvedValueOnce([]);
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { umatId: 'U-1', eventId: 'P-1', fileId: 'DOC-1' } }, res);
    expect(res.status).toHaveBeenCalledWith(302);
    expect(res.headers.Location).toBe('https://storage.example.test/signed-document');
    expect(state.signedUrl).toHaveBeenCalledTimes(1);
    expect(state.sql).toHaveBeenCalledTimes(2);
    const auditQuery = state.sql.mock.calls[1];
    expect(auditQuery[0].join('')).toContain('source_document_access_audit');
    expect(auditQuery[0].join('')).toContain('APPROVED_EVENT');
  });

  it('returns only source scans linked to approved Umat and event reviews', async () => {
    state.sql.mockResolvedValue([{
      dokumen_id: 'DOC-1', source_path: 'docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB/KUB 1/BAPTIS.jpg',
      kub: 'KUB 1', kategori_folder: 'Surat Baptis', kategori_terbaca: 'BAPTIS',
      mime_type: 'image/jpeg', file_size_bytes: 12345,
    }]);
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { umatId: 'U-1', eventId: 'P-1' } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.body).toEqual(expect.objectContaining({
      items: [expect.objectContaining({ dokumenId: 'DOC-1', namaFile: 'BAPTIS.jpg' })],
    }));
  });
  it('returns all person links for a document workspace', async () => {
    state.sql.mockResolvedValueOnce([{ dokumen_id:'DOC-W-1', source_path:'KUB 1/KK.jpg', storage_verified:true }])
      .mockResolvedValueOnce([{ match_id:'M-1', id_umat:'U-1', nama:'Umat Satu', status_review:'APPROVED' }, { match_id:'M-2', id_umat:'U-2', nama:'Umat Dua', status_review:'APPROVED' }]);
    const res = response();
    await handler({ method:'GET', headers:{}, query:{ action:'workspace', fileId:'DOC-W-1' } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.body.matches).toHaveLength(2);
    expect(res.body.previewUrl).toBe('/api/source-documents?fileId=DOC-W-1');
  });

  it('directly approves a manual person link and its document with an audit trail', async () => {
    state.sql.mockResolvedValueOnce([{ id:'DOC-W-1', storage_verified:true }]).mockResolvedValueOnce([{ id:'U-2' }])
      .mockResolvedValueOnce([{ id:'M-2', dokumen_id:'DOC-W-1', id_umat:'U-2', peran:'ANGGOTA_KELUARGA', status_review:'APPROVED', reviewed_by:'petugas', reviewed_at:'2026-12-01' }]);
    const res = response();
    await handler({ method:'POST', headers:{}, query:{ action:'link' }, body:{ dokumenId:'DOC-W-1', idUmat:'U-2', peran:'ANGGOTA_KELUARGA' } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.body.created).toBe(true);
    const writeQuery=state.sql.mock.calls[2][0].join('');
    expect(writeQuery).toContain("status_review='APPROVED'");
    expect(writeQuery).toContain("reviewed_by");
    expect(writeQuery).toContain("UPDATE dokumen_sumber");
    expect(writeQuery).toContain("dokumen_review_audit");
  });

});
