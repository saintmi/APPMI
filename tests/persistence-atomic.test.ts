import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => {
  const table = () => ({
    get: vi.fn(async () => undefined),
    put: vi.fn(async () => undefined),
    clear: vi.fn(async () => undefined),
    bulkPut: vi.fn(async () => undefined),
    toArray: vi.fn(async () => []),
  });
  const settings = table();
  const umat = table();
  const kk = table();
  const peristiwa = table();
  const riwayatPindahAlamat = table();
  const auditLog = table();
  const penanda = table();
  const keputusanDuplikat = table();
  const tables = [settings, umat, kk, peristiwa, riwayatPindahAlamat, auditLog, penanda, keputusanDuplikat];
  const transaction = vi.fn(async (...args: unknown[]) => {
    const work = args[args.length - 1];
    if (typeof work === 'function') return await (work as () => Promise<unknown>)();
    return undefined;
  });
  return { settings, umat, kk, peristiwa, riwayatPindahAlamat, auditLog, penanda, keputusanDuplikat, tables, transaction };
});

vi.mock('../src/db/database.ts', () => ({ db }));

import { persistensiDexie } from '../src/state/persistence.ts';
import type { Snapshot } from '../src/state/store.ts';

function snapshot(): Snapshot {
  return {
    settings: null,
    umat: [{ id: 'U-1' }] as Snapshot['umat'],
    kk: [{ id: 'KK-1' }] as Snapshot['kk'],
    peristiwa: [],
    riwayat: [],
    audit: [],
    penanda: [],
    keputusanDuplikat: [],
    indeksUndo: -1,
  };
}

describe('persistensi Dexie atomic snapshot', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('writes every snapshot collection inside one read-write transaction', async () => {
    await persistensiDexie.simpan(snapshot());

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.transaction).toHaveBeenCalledWith(
      'rw',
      db.tables,
      expect.any(Function),
    );
    for (const table of db.tables) {
      if (table === db.settings) {
        expect(table.put).toHaveBeenCalledTimes(1);
      } else {
        expect(table.clear).toHaveBeenCalledTimes(1);
      }
    }
    expect(db.umat.bulkPut).toHaveBeenCalledWith([{ id: 'U-1' }]);
    expect(db.kk.bulkPut).toHaveBeenCalledWith([{ id: 'KK-1' }]);
  });

  it('reads all stores in one readonly transaction', async () => {
    db.settings.get.mockResolvedValueOnce({ id: 'utama', payload: null });
    const loaded = await persistensiDexie.muat();

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.transaction).toHaveBeenCalledWith('r', db.tables, expect.any(Function));
    expect(loaded).not.toBeNull();
    for (const table of db.tables) {
      if (table === db.settings) continue;
      expect(table.toArray).toHaveBeenCalledTimes(1);
    }
  });

  it('does not discard legacy records when the settings row is absent', async () => {
    db.settings.get.mockResolvedValueOnce(undefined);
    db.umat.toArray.mockResolvedValueOnce([{ id: 'U-legacy' }]);
    const loaded = await persistensiDexie.muat();
    expect(loaded).not.toBeNull();
    expect(loaded?.settings).toBeNull();
    expect(loaded?.umat).toEqual([{ id: 'U-legacy' }]);
  });

  it('propagates a failed write so IndexedDB can abort the transaction', async () => {
    db.umat.bulkPut.mockRejectedValueOnce(new Error('quota exceeded'));
    await expect(persistensiDexie.simpan(snapshot())).rejects.toThrow('quota exceeded');
    expect(db.transaction).toHaveBeenCalledTimes(1);
  });
});
