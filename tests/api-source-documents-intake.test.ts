import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';

const state = vi.hoisted(() => ({
  sql: vi.fn(async () => []),
  verifyToken: vi.fn(async () => ({ username: 'petugas', role: 'admin' })),
  getBearerToken: vi.fn(() => 'session-token'),
  signedUrl: vi.fn(async () => 'https://storage.example.test/upload'),
  s3Send: vi.fn(async () => ({})),
}));
vi.mock('../api/_lib/db.js', () => ({ sql: state.sql }));
vi.mock('../api/_lib/auth.js', () => ({ verifyToken: state.verifyToken, getBearerToken: state.getBearerToken }));
vi.mock('../api/_lib/cors.js', () => ({ setCors: vi.fn(), handleOptions: vi.fn(() => false) }));
vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class { send = state.s3Send; },
  PutObjectCommand: class { constructor(public input: unknown) {} },
  HeadObjectCommand: class { constructor(public input: unknown) {} },
  GetObjectCommand: class { constructor(public input: unknown) {} },
}));
vi.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: state.signedUrl }));

import handler from '../api/source-documents-intake.js';

function response() {
  const res: Record<string, unknown> = { headers: {} };
  res.status = vi.fn((code: number) => { res.statusCode = code; return res; });
  res.json = vi.fn((body: unknown) => { res.body = body; return res; });
  res.setHeader = vi.fn((key: string, value: string) => { (res.headers as Record<string,string>)[key] = value; });
  return res as { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn>; setHeader: ReturnType<typeof vi.fn>; statusCode?: number; body?: unknown; headers: Record<string,string> };
}
function bodyFor(action: string, extra: Record<string, unknown> = {}) {
  return {
    action, umatId: 'UM-1', fileName: 'KTP.jpg', contentType: 'image/jpeg',
    size: 1024, sha256: 'a'.repeat(64), category: 'KTP', ...extra,
  };
}

describe('new Umat source document intake', () => {
  beforeEach(() => {
    process.env.AWS_BUCKET = 'appmi-source-documents';
    process.env.AWS_ENDPOINT_URL_S3 = 'https://br-billowing-cherry-a11u5dsk.storage.c-1.ap-southeast-1.aws.neon.tech';
    process.env.DATABASE_URL = 'postgres://test';
    process.env.AWS_ACCESS_KEY_ID = 'test-access-key';
    process.env.AWS_SECRET_ACCESS_KEY = 'test-secret-key';
    state.sql.mockReset();
    state.sql.mockResolvedValue([]);
    state.verifyToken.mockReset();
    state.verifyToken.mockResolvedValue({ username: 'petugas', role: 'admin' });
    state.getBearerToken.mockReset();
    state.getBearerToken.mockReturnValue('session-token');
    state.signedUrl.mockReset();
    state.signedUrl.mockResolvedValue('https://storage.example.test/upload');
    state.s3Send.mockReset();
    state.s3Send.mockResolvedValue({});
  });

  it('rejects unauthenticated requests before touching storage or database', async () => {
    state.getBearerToken.mockReturnValue(null);
    const res = response();
    await handler({ method: 'POST', headers: {}, body: bodyFor('prepare') }, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(state.sql).not.toHaveBeenCalled();
    expect(state.s3Send).not.toHaveBeenCalled();
  });

  it('rejects files over the 2 MB post-compression limit', async () => {
    state.sql.mockResolvedValueOnce([{ branch_id: 'br-billowing-cherry-a11u5dsk', database_name: 'neondb' }]);
    const res = response();
    await handler({ method: 'POST', headers: {}, body: bodyFor('prepare', { size: 2 * 1024 * 1024 + 1 }) }, res);
    expect(res.status).toHaveBeenCalledWith(413);
  });

  it('returns the same completed document on a repeated prepare request', async () => {
    const digest = createHash('sha256').update('UM-1:' + 'a'.repeat(64)).digest('hex');
    const bytes = Buffer.from(digest.slice(0, 32), 'hex');
    bytes[6] = (bytes[6] & 0x0f) | 0x50;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const uuid = bytes.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
    const docId = 'doc_' + uuid;
    state.sql.mockResolvedValueOnce([{ branch_id: 'br-billowing-cherry-a11u5dsk', database_name: 'neondb' }]);
    state.sql.mockResolvedValueOnce([{ id: 'UM-1', kub: 'KUB 1' }]);
    state.sql.mockResolvedValueOnce([{ owner_id: docId }]);
    const res = response();
    await handler({ method: 'POST', headers: {}, body: bodyFor('prepare') }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.body).toEqual({ docId, alreadyCompleted: true, status: 'VERIFIED' });
    expect(state.signedUrl).not.toHaveBeenCalled();
  });

  it('creates a short-lived signed upload for a valid existing Umat', async () => {
    state.sql.mockResolvedValueOnce([{ branch_id: 'br-billowing-cherry-a11u5dsk', database_name: 'neondb' }]);
    state.sql.mockResolvedValueOnce([{ id: 'UM-1', kub: 'KUB 1' }]);
    state.sql.mockResolvedValueOnce([]);
    const res = response();
    await handler({ method: 'POST', headers: {}, body: bodyFor('prepare') }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.body).toEqual(expect.objectContaining({
      uploadUrl: 'https://storage.example.test/upload',
      headers: expect.objectContaining({ 'Content-Type': 'image/jpeg', 'x-amz-meta-umat-id': 'UM-1' }),
    }));
    expect(state.signedUrl).toHaveBeenCalledTimes(1);
  });

  it('allows Production intake only when the database branch and private storage endpoint match', async () => {
    process.env.AWS_ENDPOINT_URL_S3 = 'https://br-quiet-tooth-a1qh85gb.storage.c-1.ap-southeast-1.aws.neon.tech';
    state.sql.mockResolvedValueOnce([{ branch_id: 'br-quiet-tooth-a1qh85gb', database_name: 'neondb' }]);
    state.sql.mockResolvedValueOnce([{ id: 'UM-1', kub: 'KUB 1' }]);
    state.sql.mockResolvedValueOnce([]);
    const res = response();

    await handler({ method: 'POST', headers: {}, body: bodyFor('prepare') }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.body).toEqual(expect.objectContaining({ uploadUrl: 'https://storage.example.test/upload' }));
  });

  it('fails closed when Production database is paired with the Development storage endpoint', async () => {
    state.sql.mockResolvedValueOnce([{ branch_id: 'br-quiet-tooth-a1qh85gb', database_name: 'neondb' }]);
    const res = response();

    await handler({ method: 'POST', headers: {}, body: bodyFor('prepare') }, res);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.body).toEqual({ error: 'Storage target mismatch: bucket/endpoint tidak cocok dengan branch database aktif.' });
    expect(state.signedUrl).not.toHaveBeenCalled();
  });

  it('rejects uploaded bytes whose SHA-256 differs from the signed metadata', async () => {
    const bytes = Buffer.from('actual bytes');
    state.sql.mockResolvedValueOnce([{ branch_id: 'br-billowing-cherry-a11u5dsk', database_name: 'neondb' }]);
    state.sql.mockResolvedValueOnce([{ id: 'UM-1', kub: 'KUB 1' }]);
    state.s3Send.mockResolvedValueOnce({
      ContentLength: bytes.length, ContentType: 'image/jpeg',
      Metadata: { 'source-document-id': 'doc_123e4567-e89b-12d3-a456-426614174000', 'umat-id': 'UM-1', sha256: 'b'.repeat(64), size: String(bytes.length) },
    }).mockResolvedValueOnce({ Body: { transformToByteArray: async () => bytes } });
    const res = response();
    await handler({ method: 'POST', headers: {}, body: bodyFor('complete', {
      docId: 'doc_123e4567-e89b-12d3-a456-426614174000', size: bytes.length, sha256: 'b'.repeat(64),
    }) }, res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(state.sql).toHaveBeenCalledTimes(2);
  });

  it('registers only an object whose bytes and checksum are re-read and verified', async () => {
    const bytes = Buffer.from('verified scan bytes');
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const docId = 'doc_123e4567-e89b-12d3-a456-426614174000';
    state.sql.mockResolvedValueOnce([{ branch_id: 'br-billowing-cherry-a11u5dsk', database_name: 'neondb' }]);
    state.sql.mockResolvedValueOnce([{ id: 'UM-1', kub: 'KUB 1' }]);
    state.sql.mockResolvedValueOnce([]);
    state.sql.mockResolvedValueOnce([{ id: docId }]);
    state.s3Send.mockResolvedValueOnce({
      ContentLength: bytes.length, ContentType: 'image/jpeg',
      Metadata: { 'source-document-id': docId, 'umat-id': 'UM-1', sha256, size: String(bytes.length) },
    }).mockResolvedValueOnce({ Body: { transformToByteArray: async () => bytes } });
    const res = response();
    await handler({ method: 'POST', headers: {}, body: bodyFor('complete', {
      docId, size: bytes.length, sha256, ocr: { rawText: 'Nama: Contoh Umat', confidence: 91.5 },
    }) }, res);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.body).toEqual(expect.objectContaining({
      docId, status: 'READY_FOR_OCR', storageVerified: true, linkStatus: 'PENDING',
    }));
    expect(state.sql).toHaveBeenCalledTimes(4);
    expect(state.sql.mock.calls[3][0].join('')).toContain('INSERT INTO dokumen_sumber');
    expect(state.sql.mock.calls[3][0].join('')).toContain('INSERT INTO storage_objects');
    expect(state.sql.mock.calls[3][0].join('')).toContain('INSERT INTO dokumen_umat_match');
    expect(state.sql.mock.calls[3][0].join('')).toContain('INSERT INTO dokumen_ocr_runs');
  });
});
