import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db } from '../src/db/database.ts';
import { persistensiDexie } from '../src/state/persistence.ts';
import type { Snapshot } from '../src/state/store.ts';

function snapshot(umatId: string): Snapshot {
  return {
    settings: null,
    umat: [{ id: umatId }] as Snapshot['umat'],
    kk: [],
    peristiwa: [],
    riwayat: [],
    audit: [],
    penanda: [],
    keputusanDuplikat: [],
    indeksUndo: -1,
  };
}

describe('Dexie atomic persistence — native Node IndexedDB', () => {
  beforeAll(async () => {
    if (typeof indexedDB === 'undefined' || typeof IDBKeyRange === 'undefined') {
      throw new Error('Node 22 native IndexedDB globals are required for this integration test.');
    }
    await db.delete();
    await db.open();
  });

  afterAll(async () => {
    await db.delete();
  });

  it('rolls back clear/write operations when a later store write fails', async () => {
    await persistensiDexie.simpan(snapshot('U-OLD'));
    const failedWrite = vi.spyOn(db.umat, 'bulkPut').mockRejectedValueOnce(new Error('simulated quota failure'));

    await expect(persistensiDexie.simpan(snapshot('U-NEW'))).rejects.toThrow('simulated quota failure');
    failedWrite.mockRestore();

    const loaded = await persistensiDexie.muat();
    expect(loaded?.umat.map((item) => item.id)).toEqual(['U-OLD']);
  });
});
