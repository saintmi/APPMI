import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  sql: vi.fn(),
  assertSchemaReady: vi.fn(async () => true),
}));
vi.mock('../api/_lib/db.js', () => db);
vi.mock('../api/_lib/auth.js', () => ({
  verifyToken: vi.fn(async () => ({ username: 'admin-test', role: 'admin' })),
  getBearerToken: vi.fn(() => 'synthetic-token'),
}));
vi.mock('../api/_lib/cors.js', () => ({
  setCors: vi.fn(),
  handleOptions: vi.fn(() => false),
}));
import handler from '../api/umat-status.js';

function responseMock() {
  const res: Record<string, unknown> = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res as { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> };
}
describe('administrative Umat status API', () => {
  beforeEach(() => { db.sql.mockReset(); db.assertSchemaReady.mockResolvedValue(true); });
  it('rejects unauthenticated methods before database access', async () => {
    const { getBearerToken } = await import('../api/_lib/auth.js');
    vi.mocked(getBearerToken).mockReturnValueOnce(null);
    const res = responseMock();
    await handler({ method:'PATCH',headers:{},body:{} } as never,res as never);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(db.sql).not.toHaveBeenCalled();
  });
  it('rejects invalid date and missing idempotency key', async () => {
    const res = responseMock();
    await handler({ method:'PATCH',headers:{},body:{idUmat:'U-1',status:'NONAKTIF',kategoriAlasan:'LAINNYA',alasan:'Pindah',tanggalEfektif:'2026-02-31'} } as never,res as never);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(db.sql).not.toHaveBeenCalled();
  });
  it('persists status through the atomic database function', async () => {
    db.sql.mockResolvedValueOnce([{result:{ok:true,idempotent:false}}]);
    const res = responseMock();
    await handler({ method:'PATCH',headers:{'x-request-id':'request-0001'},body:{idUmat:'U-1',status:'NONAKTIF',kategoriAlasan:'PINDAH LINGKUNGAN',alasan:'Pindah domisili',tanggalEfektif:'2026-11-22'} } as never,res as never);
    expect(db.sql).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ok:true,idempotent:false});
  });
  it('reads current status and immutable history', async () => {
    db.sql.mockResolvedValueOnce([{status:'NONAKTIF'}]).mockResolvedValueOnce([{aksi:'SET'}]);
    const res = responseMock();
    await handler({ method:'GET',headers:{},query:{idUmat:'U-1'} } as never,res as never);
    expect(db.sql).toHaveBeenCalledTimes(2);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({current:{status:'NONAKTIF'},history:[{aksi:'SET'}]});
  });
});
