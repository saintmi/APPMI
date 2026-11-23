import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => {
  const sql = Object.assign(
    vi.fn((parts: TemplateStringsArray, ...values: unknown[]) => ({ text: Array.from(parts).join('?'), values })),
    { transaction: vi.fn(async () => undefined) },
  );
  return { sql, assertSchemaReady: vi.fn(async () => true) };
});

vi.mock('../api/_lib/db.js', () => db);
vi.mock('../api/_lib/auth.js', () => ({
  verifyToken: vi.fn(async () => ({ username: 'test-admin' })),
  getBearerToken: vi.fn(() => 'synthetic-test-token'),
}));
vi.mock('../api/_lib/cors.js', () => ({
  setCors: vi.fn(),
  handleOptions: vi.fn(() => false),
}));
vi.mock('../api/_lib/mappers.js', () => ({}));

import handler, { validateSnapshot } from '../api/state.js';

function snapshot() {
  return {
    settings: null,
    kk: [{ id: 'KK-1' }],
    umat: [{ id: 'U-1', idKK: 'KK-1' }],
    peristiwa: [{ id: 'E-1', idUmat: 'U-1' }],
    riwayat: [],
    audit: [{ id: 1, waktu: '2026-11-20 10:00:00', aksi: 'UBAH', entitas: 'Umat', idEntitas: 'U-1', sebelum: null, sesudah: { nama: 'Uji' } }],
    penanda: [],
    keputusanDuplikat: [],
    indeksUndo: 0,
  };
}

function responseMock() {
  const res: Record<string, unknown> = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.end = vi.fn(() => res);
  res.setHeader = vi.fn(() => res);
  return res as { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn>; setHeader: ReturnType<typeof vi.fn> };
}

describe('api/state snapshot validation', () => {
  it('accepts a complete snapshot with nullable settings', () => {
    expect(validateSnapshot(snapshot())).toBeNull();
  });

  it('rejects a partial snapshot before any destructive operation', () => {
    const value = snapshot();
    delete (value as Partial<typeof value>).riwayat;
    expect(validateSnapshot(value)).toMatch(/snapshot parsial ditolak/);
  });

  it('rejects duplicate primary identifiers', () => {
    const value = snapshot();
    value.umat.push({ id: 'U-1', idKK: 'KK-1' });
    expect(validateSnapshot(value)).toMatch(/ID duplikat/);
  });

  it('rejects orphan Umat-to-KK relationships', () => {
    const value = snapshot();
    value.umat[0].idKK = 'KK-MISSING';
    expect(validateSnapshot(value)).toMatch(/Umat→KK/);
  });

  it('rejects orphan event-to-Umat relationships', () => {
    const value = snapshot();
    value.peristiwa[0].idUmat = 'U-MISSING';
    expect(validateSnapshot(value)).toMatch(/record→Umat/);
  });

  it('rejects null and primitive records before destructive writes', () => {
    const nullRow = snapshot();
    (nullRow.umat as unknown[])[0] = null;
    expect(validateSnapshot(nullRow)).toMatch(/harus berupa objek/);
    const primitiveRow = snapshot();
    (primitiveRow.peristiwa as unknown[])[0] = 'bad';
    expect(validateSnapshot(primitiveRow)).toMatch(/harus berupa objek/);
  });

  it('rejects malformed and duplicate attachment records', () => {
    const malformed = snapshot();
    (malformed.umat[0] as { lampiran?: unknown }).lampiran = {};
    expect(validateSnapshot(malformed)).toMatch(/harus berupa array/);
    const duplicate = snapshot();
    duplicate.kk[0] = { id: 'KK-1', lampiran: [{ id: 'L-1', nama: 'a.pdf', tipe: 'application/pdf', sumber: 'lokal', ukuran: 10, data: new ArrayBuffer(10) }] } as never;
    duplicate.umat[0] = { id: 'U-1', idKK: 'KK-1', lampiran: [{ id: 'L-1', nama: 'b.pdf', tipe: 'application/pdf', sumber: 'lokal', ukuran: 10, data: new ArrayBuffer(10) }] } as never;
    expect(validateSnapshot(duplicate)).toMatch(/ID lampiran duplikat/);
  });
  it('rejects non-array collections and oversized payload collections', () => {
    const malformed = snapshot() as unknown as Record<string, unknown>;
    malformed.umat = {};
    expect(validateSnapshot(malformed)).toMatch(/wajib berupa array/);
    const oversized = snapshot();
    oversized.audit = Array.from({ length: 10001 }, () => ({ ...snapshot().audit[0] }));
    expect(validateSnapshot(oversized)).toMatch(/melebihi batas/);
  });
});

describe('api/state PUT audit preservation', () => {
  beforeEach(() => {
    db.sql.mockClear();
    db.sql.transaction.mockClear();
    db.assertSchemaReady.mockReset();
    db.assertSchemaReady.mockResolvedValue(true);
  });

  it('rejects invalid snapshots without starting a transaction', async () => {
    const res = responseMock();
    await handler({ method: 'PUT', headers: { 'if-match': '0' }, body: { data: { umat: [] } } } as never, res as never);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(db.sql.transaction).not.toHaveBeenCalled();
  });

  it('never schedules deletion of audit_log and appends audit entries idempotently', async () => {
    const res = responseMock();
    await handler({ method: 'PUT', headers: { 'if-match': '0' }, body: { data: snapshot() } } as never, res as never);
    expect(db.sql.transaction).toHaveBeenCalledTimes(1);
    const queries = db.sql.transaction.mock.calls[0][0] as Array<{ text: string }>;
    expect(queries.some(query => /DELETE\s+FROM\s+audit_log/i.test(query.text))).toBe(false);
    expect(queries.some(query => /INSERT INTO audit_log/i.test(query.text) && /WHERE NOT EXISTS/i.test(query.text))).toBe(true);
    expect(queries[0].text).toMatch(/INSERT INTO app_meta/i);
    expect(queries[1].text).toMatch(/FOR UPDATE/i);
    expect(queries[1].text).toMatch(/current.revision = \?/i);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('preserves Umat referenced by OCR review records during snapshot cleanup', async () => {
    const res = responseMock();
    await handler({ method: 'PUT', headers: { 'if-match': '0' }, body: { data: snapshot() } } as never, res as never);
    expect(db.sql.transaction).toHaveBeenCalledTimes(1);
    const queries = db.sql.transaction.mock.calls[0][0] as Array<{ text: string }>;
    const umatCleanup = queries.find((query) => /DELETE\s+FROM\s+umat/i.test(query.text));
    expect(umatCleanup).toBeDefined();
    expect(umatCleanup?.text).toMatch(/NOT EXISTS.*dokumen_umat_match/is);
    expect(umatCleanup?.text).toMatch(/dokumen_peristiwa_proposal/is);
    expect(umatCleanup?.text).toMatch(/id_umat_pasangan/is);
    expect(umatCleanup?.text).toMatch(/ANY\(/i);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('rejects a stale revision and does not report success', async () => {
    db.sql.transaction.mockRejectedValueOnce({ code: '22012', message: 'division by zero' });
    const res = responseMock();
    await handler({ method: 'PUT', headers: { 'if-match': '0' }, body: { data: snapshot() } } as never, res as never);
    expect(res.status).toHaveBeenCalledWith(409);
  });


  it('accepts metadata-only attachments without a binary payload', () => {
    const value = snapshot();
    (value.umat[0] as { lampiran?: unknown[] }).lampiran = [{
      id: 'L-META-1', nama: 'scan.pdf', tipe: 'application/pdf', ukuran: 128,
      sumber: 'metadata-only', kategoriDokumen: 'KARTU_BAPTIS', statusVerifikasi: 'MENUNGGU',
      sha256: 'a'.repeat(64),
    }];
    expect(validateSnapshot(value)).toBeNull();
  });


  it('never writes attachment binary into Neon lampiran rows', async () => {
    const value = snapshot();
    (value.umat[0] as { lampiran?: unknown[] }).lampiran = [{
      id: 'L-BINARY-1', nama: 'scan.pdf', tipe: 'application/pdf', ukuran: 3,
      sumber: 'lokal', data: { __type: 'ArrayBuffer', data: 'AQID' },
    }];
    const res = responseMock();
    await handler({ method: 'PUT', headers: { 'if-match': '0' }, body: { data: value } } as never, res as never);
    const queries = db.sql.transaction.mock.calls[0][0] as Array<{ text: string; values: unknown[] }>;
    const attachmentInsert = queries.find((query) => /INSERT INTO lampiran/i.test(query.text));
    expect(attachmentInsert).toBeDefined();
    expect(attachmentInsert?.text).toMatch(/data_base64[\s\S]*VALUES[\s\S]*null/i);
    expect(attachmentInsert?.values).not.toContain('AQID');
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('persists verified private-storage provenance without sending attachment bytes', async () => {
    const value = snapshot();
    (value.umat[0] as { lampiran?: unknown[] }).lampiran = [{
      id: 'L-PRIVATE-1', nama: 'scan.jpg', tipe: 'image/jpeg', ukuran: 2048,
      sumber: 'private-storage', storageStatus: 'VERIFIED', statusVerifikasi: 'MENUNGGU',
      sha256: 'b'.repeat(64),
    }];
    const res = responseMock();
    await handler({ method: 'PUT', headers: { 'if-match': '0' }, body: { data: value } } as never, res as never);
    const queries = db.sql.transaction.mock.calls[0][0] as Array<{ text: string; values: unknown[] }>;
    const attachmentInsert = queries.find(query => /INSERT INTO lampiran/i.test(query.text));
    expect(attachmentInsert?.values).toContain('private-storage');
    expect(attachmentInsert?.values).not.toContain('VERIFIED');
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('rejects oversized snapshots before starting a transaction', async () => {
    const value = snapshot();
    value.umat[0].nama = 'x'.repeat(4 * 1024 * 1024 + 1);
    const res = responseMock();
    await handler({ method: 'PUT', headers: { 'if-match': '0' }, body: { data: value } } as never, res as never);
    expect(res.status).toHaveBeenCalledWith(413);
    expect(db.sql.transaction).not.toHaveBeenCalled();
  });

  it('requires a revision header for writes', async () => {
    const res = responseMock();
    await handler({ method: 'PUT', headers: {}, body: { data: snapshot() } } as never, res as never);
    expect(res.status).toHaveBeenCalledWith(428);
    expect(db.sql.transaction).not.toHaveBeenCalled();
  });

  it('rejects unsupported methods before schema initialization', async () => {
    const res = responseMock();
    await handler({ method: 'PATCH', headers: {} } as never, res as never);
    expect(res.status).toHaveBeenCalledWith(405);
    expect(db.assertSchemaReady).not.toHaveBeenCalled();
  });
});


describe('api/state schema readiness gate', () => {
  it('returns 503 without executing data queries when schema is not migrated', async () => {
    db.sql.mockClear();
    db.sql.transaction.mockClear();
    db.assertSchemaReady.mockRejectedValueOnce(new Error('missing settings.tema'));
    const res = responseMock();
    await handler({ method: 'GET', headers: {} } as never, res as never);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(db.sql).not.toHaveBeenCalled();
    expect(db.sql.transaction).not.toHaveBeenCalled();
  });
});
