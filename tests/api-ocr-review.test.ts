import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  sql: vi.fn(async () => []),
  assertSchemaReady: vi.fn(async () => true),
  verifyToken: vi.fn(async () => ({ username: 'admin-test', role: 'admin' })),
  getBearerToken: vi.fn(() => 'test-token'),
}));
vi.mock('../api/_lib/db.js', () => ({ sql: state.sql, assertSchemaReady: state.assertSchemaReady }));
vi.mock('../api/_lib/auth.js', () => ({ verifyToken: state.verifyToken, getBearerToken: state.getBearerToken }));
vi.mock('../api/_lib/cors.js', () => ({ setCors: vi.fn(), handleOptions: vi.fn(() => false) }));

import handler from '../api/ocr-review.js';

function response() {
  const res: Record<string, unknown> = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn((body: unknown) => { res.body = body; return res; });
  res.end = vi.fn(() => res);
  return res as { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn>; body?: unknown };
}

describe('API OCR review authorization and queue validation', () => {
  beforeEach(() => {
    state.sql.mockReset();
    state.sql.mockResolvedValue([]);
    state.assertSchemaReady.mockReset();
    state.assertSchemaReady.mockResolvedValue(true);
    state.verifyToken.mockReset();
    state.verifyToken.mockResolvedValue({ username: 'admin-test', role: 'admin' });
    state.getBearerToken.mockReset();
    state.getBearerToken.mockReturnValue('test-token');
  });

  it('requires a valid authenticated session', async () => {
    state.getBearerToken.mockReturnValue(null);
    const res = response();
    await handler({ method: 'GET', headers: {}, query: {} }, res);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(state.sql).not.toHaveBeenCalled();
  });

  it('restricts OCR review to admin role', async () => {
    state.verifyToken.mockResolvedValue({ username: 'operator', role: 'editor' });
    const res = response();
    await handler({ method: 'GET', headers: {}, query: {} }, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(state.sql).not.toHaveBeenCalled();
  });

  it('fails closed when OCR review schema is incomplete', async () => {
    state.assertSchemaReady.mockRejectedValue(new Error('missing migration'));
    const res = response();
    await handler({ method: 'GET', headers: {}, query: {} }, res);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(state.sql).not.toHaveBeenCalled();
  });

  it('rejects invalid queue status before querying data', async () => {
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { status: 'PURGE' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(state.sql).not.toHaveBeenCalled();
  });

  it('returns a stable next cursor when the review queue exceeds the page limit', async () => {
    state.sql.mockResolvedValueOnce([{ ready: true }]).mockResolvedValueOnce([
      { dokumen_id: 'D-3', created_at: '2026-11-22T03:00:00.000Z' },
      { dokumen_id: 'D-2', created_at: '2026-11-22T02:00:00.000Z' },
      { dokumen_id: 'D-1', created_at: '2026-11-22T01:00:00.000Z' },
    ]);
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { limit: '2' } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.body).toEqual({
      items: [
        { dokumen_id: 'D-3', created_at: '2026-11-22T03:00:00.000Z' },
        { dokumen_id: 'D-2', created_at: '2026-11-22T02:00:00.000Z' },
      ],
      nextCursor: { createdAt: '2026-11-22T02:00:00.000Z', id: 'D-2' },
    });
  });

  it('rejects incomplete or invalid queue cursors before querying data', async () => {
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { beforeCreatedAt: 'not-a-date' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(state.sql).not.toHaveBeenCalled();
  });

  it('rejects unsupported review action before mutation', async () => {
    const res = response();
    await handler({ method: 'PATCH', headers: {}, body: { type: 'FIELD', id: 'F-1', action: 'FORCE' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(state.sql).not.toHaveBeenCalled();
  });
  it('requires an idempotency key before a review mutation', async () => {
    const res = response();
    await handler({ method: 'PATCH', headers: {}, body: { type: 'FIELD', id: 'F-1', action: 'REJECT' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(state.sql).not.toHaveBeenCalled();
  });

  it('executes review through exactly one atomic database function call', async () => {
    state.sql.mockResolvedValue([{ result: { item: { id: 'F-1', review_status: 'APPROVED' }, canonicalChanged: true } }]);
    const res = response();
    await handler({
      method: 'PATCH',
      headers: { 'x-request-id': 'test-request-0001' },
      body: { type: 'FIELD', id: 'F-1', action: 'APPROVE', idUmat: 'U-1' },
    }, res);
    expect(state.sql).toHaveBeenCalledTimes(1);
    expect(state.sql.mock.calls[0][8]).toBe('U-1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ canonicalChanged: true }));
  });

  it('rejects review decisions when the source scan is not verified', async () => {
    state.sql.mockRejectedValueOnce({
      code: '55000',
      message: 'OCR_REVIEW_SOURCE_NOT_VERIFIED',
    });
    const res = response();
    await handler({
      method: 'PATCH',
      headers: { 'x-request-id': 'review-request-unverified-001' },
      body: { type: 'DOCUMENT', id: 'DOC-UNVERIFIED', action: 'APPROVE' },
    }, res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.body.error).toMatch(/checksum belum terverifikasi/i);
  });

  it('returns latest raw OCR batch evidence to authenticated admins', async () => {
    state.sql.mockResolvedValueOnce([{ ready: true }]).mockResolvedValueOnce([{
      dokumen_id: 'DOC-OCR-1',
      ocr_run: {
        ocr_status: 'LOW_QUALITY',
        mean_confidence: 0,
        char_count: 0,
        raw_text: '',
        engine: 'Tesseract 5.5.0',
        processed_at: '2026-11-22T00:00:00.000Z',
      },
    }]);
    const res = response();
    await handler({ method: 'GET', headers: {}, query: { status: 'ALL' } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect((res.body as { items: Array<{ ocr_run: { ocr_status: string } }> }).items[0].ocr_run.ocr_status).toBe('LOW_QUALITY');
    expect(state.sql.mock.calls[1][0].join(' ')).toContain('dokumen_ocr_runs');
  });

  it('allows document-level manual review without any OCR fields', async () => {
    state.sql.mockResolvedValue([{
      result: {
        item: { id: 'DOC-MANUAL-1', review_status: 'APPROVED' },
        canonicalChanged: false,
        conflict: false,
        action: 'APPROVE',
      },
    }]);
    const res = response();
    await handler({
      method: 'PATCH',
      headers: { 'x-request-id': 'manual-document-review-0001' },
      body: {
        type: 'DOCUMENT',
        id: 'DOC-MANUAL-1',
        action: 'APPROVE',
        note: 'Pemeriksaan manual tanpa OCR',
      },
    }, res);
    expect(state.sql).toHaveBeenCalledTimes(1);
    expect(state.sql.mock.calls[0][1]).toContain('DOCUMENT');
    expect(state.sql.mock.calls[0][2]).toBe('DOC-MANUAL-1');
    expect(state.sql.mock.calls[0][3]).toBe('APPROVE');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      canonicalChanged: false,
      action: 'APPROVE',
    }));
  });

  it('maps final-state and idempotency conflicts to HTTP 409', async () => {
    state.sql.mockRejectedValue(Object.assign(new Error('final'), { code: '55000' }));
    const res = response();
    await handler({
      method: 'PATCH',
      headers: { 'x-request-id': 'test-request-0002' },
      body: { type: 'FIELD', id: 'F-1', action: 'APPROVE' },
    }, res);
    expect(res.status).toHaveBeenCalledWith(409);
  });

});
