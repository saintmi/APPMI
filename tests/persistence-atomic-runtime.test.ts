import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Window } from 'happy-dom';
import type { Snapshot } from '../src/state/store.ts';

let db: typeof import('../src/db/database.ts').db;
let persistensiDexie: typeof import('../src/state/persistence.ts').persistensiDexie;
let windowInstance: Window;

function snapshot(umatId: string): Snapshot {
  return {
    settings: null,
    umat: [{ id: umatId } as never],
    kk: [],
    peristiwa: [],
    riwayat: [],
    audit: [],
    penanda: [],
    keputusanDuplikat: [],
    indeksUndo: -1,
  };
}

describe('Dexie atomic persistence — real IndexedDB runtime', () => {
  beforeAll(async () => {
    windowInstance = new Window({ url: 'http://localhost' });
    vi.stubGlobal('indexedDB', windowInstance.indexedDB);
    vi.stubGlobal('IDBKeyRange', windowInstance.IDBKeyRange);
    const database = await import('../src/db/database.ts');
    db = database.db;
    const persistence = await import('../src/state/persistence.ts');
    persistensiDexie = persistence.persistensiDexie;
    await db.open();
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await db.delete();
    windowInstance.happyDOM.abort();
    vi.unstubAllGlobals();
  });

  it('rolls back prior clear/write operations when a later table write fails', async () => {
    await persistensiDexie.simpan(snapshot('U-OLD'));
    const write = vi.spyOn(db.umat, 'bulkPut').mockRejectedValueOnce(new Error('simulated quota failure'));

    await expect(persistensiDexie.simpan(snapshot('U-NEW'))).rejects.toThrow(/quota failure/);
    write.mockRestore();

    const loaded = await persistensiDexie.muat();
    expect(loaded?.umat.map((item) => item.id)).toEqual(['U-OLD']);
  });
});
