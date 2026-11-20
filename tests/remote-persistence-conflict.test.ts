import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/auth/auth.ts', () => ({ getToken: () => 'synthetic-token' }));

import { persistensiNeon, StateConflictError } from '../src/state/remotePersistence.ts';
import type { Snapshot } from '../src/state/store.ts';

const snapshot: Snapshot = {
  settings: null, umat: [], kk: [], peristiwa: [], riwayat: [],
  audit: [], penanda: [], keputusanDuplikat: [], indeksUndo: -1,
};

function response(status: number, body: unknown, etag?: string): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(etag ? { ETag: etag } : {}),
    json: async () => body,
  } as Response;
}

describe('remote persistence conflict inspection', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('reads the latest server snapshot without changing the active writer revision', async () => {
    fetchMock
      .mockResolvedValueOnce(response(200, { data: snapshot }, '"7"'))
      .mockResolvedValueOnce(response(409, { error: 'revision stale' }))
      .mockResolvedValueOnce(response(200, { data: { ...snapshot, umat: [{ id: 'SERVER-1' }] } }, '"8"'));

    await persistensiNeon.muat();
    await expect(persistensiNeon.simpan(snapshot)).rejects.toBeInstanceOf(StateConflictError);
    const remote = await persistensiNeon.muatUntukRekonsiliasi();

    expect(remote.revision).toBe(8);
    expect(remote.snapshot.umat).toEqual([{ id: 'SERVER-1' }]);
    await expect(persistensiNeon.simpan(snapshot)).rejects.toThrow(/Versi data belum dimuat/);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('rejects a server response without a revision', async () => {
    fetchMock.mockResolvedValueOnce(response(200, { data: snapshot }));
    await expect(persistensiNeon.muatUntukRekonsiliasi()).rejects.toThrow(/Versi data server tidak tersedia/);
  });
});
