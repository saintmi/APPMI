import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';

const state = vi.hoisted(() => ({
  verifyToken: vi.fn(async () => ({ username: 'admin', role: 'admin' })),
  getBearerToken: vi.fn(() => 'session-token'),
  s3Send: vi.fn(async () => ({})),
}));
vi.mock('../api/_lib/auth.js', () => ({ verifyToken: state.verifyToken, getBearerToken: state.getBearerToken }));
vi.mock('../api/_lib/cors.js', () => ({ setCors: vi.fn(), handleOptions: vi.fn(() => false) }));
vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class { send = state.s3Send; },
  PutObjectCommand: class { constructor(public input: unknown) {} },
  GetObjectCommand: class { constructor(public input: unknown) {} },
  HeadObjectCommand: class { constructor(public input: unknown) {} },
  DeleteObjectCommand: class { constructor(public input: unknown) {} },
}));
vi.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: vi.fn(async () => 'https://storage.example.test/signed') }));

import handler from '../api/storage/presign.js';

function response() {
  const res: Record<string, unknown> = {};
  res.status = vi.fn((code: number) => { res.statusCode = code; return res; });
  res.json = vi.fn((body: unknown) => { res.body = body; return res; });
  return res as { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn>; statusCode?: number; body?: unknown };
}

function request(sha256: string) {
  return {
    method: 'POST',
    headers: {},
    body: { action: 'verify', objectId: 'scan_001', contentType: 'image/jpeg', sha256, expectedSize: 3 },
  };
}

describe('private attachment server-side verification', () => {
  beforeEach(() => {
    process.env.AWS_BUCKET = 'appmi-source-documents';
    process.env.AWS_ENDPOINT_URL_S3 = 'https://storage.example.test';
    process.env.AWS_ACCESS_KEY_ID = 'test-access-key';
    process.env.AWS_SECRET_ACCESS_KEY = 'test-secret-key';
    state.verifyToken.mockReset().mockResolvedValue({ username: 'admin', role: 'admin' });
    state.getBearerToken.mockReset().mockReturnValue('session-token');
    state.s3Send.mockReset();
  });

  it('rejects a valid session without the admin capability before touching object storage', async () => {
    state.verifyToken.mockResolvedValueOnce({ username: 'limited', role: 'viewer' });
    const res = response();
    await handler(request('a'.repeat(64)), res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(state.s3Send).not.toHaveBeenCalled();
  });

  it('requires HEAD metadata and actual GET bytes to match the expected SHA-256', async () => {
    const bytes = Buffer.from([1, 2, 3]);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    state.s3Send
      .mockResolvedValueOnce({ ContentLength: 3, ContentType: 'image/jpeg', Metadata: { sha256 } })
      .mockResolvedValueOnce({ Body: { transformToByteArray: async () => bytes } });
    const res = response();

    await handler(request(sha256), res);

    expect(state.s3Send).toHaveBeenCalledTimes(2);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.body).toEqual(expect.objectContaining({ verified: true, size: 3, sha256 }));
  });

  it('rejects a forged SHA metadata value when read-back bytes do not match', async () => {
    const expected = Buffer.from([1, 2, 3]);
    const actual = Buffer.from([3, 2, 1]);
    const sha256 = createHash('sha256').update(expected).digest('hex');
    state.s3Send
      .mockResolvedValueOnce({ ContentLength: 3, ContentType: 'image/jpeg', Metadata: { sha256 } })
      .mockResolvedValueOnce({ Body: { transformToByteArray: async () => actual } });
    const res = response();

    await handler(request(sha256), res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.body).toEqual({ error: 'Checksum SHA-256 atau ukuran read-back object storage tidak cocok.' });
  });
});
