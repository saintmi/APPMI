import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const store = new Map<string, { id: string; updatedAt: string; payload: unknown }>();
  return { store, table: {
    get: vi.fn(async (id: string) => store.get(id)),
    put: vi.fn(async (record: { id: string; updatedAt: string; payload: unknown }) => { store.set(record.id, record); }),
    delete: vi.fn(async (id: string) => { store.delete(id); }),
  } };
});
vi.mock('../src/db/database.ts', () => ({ db: { formDrafts: mocks.table } }));

import { bacaDraft, hapusDraft, simpanDraft } from '../src/state/formDrafts.ts';

describe('IndexedDB form drafts', () => {
  beforeEach(() => { mocks.store.clear(); vi.clearAllMocks(); });

  it('persists and restores draft payload with a stable key', async () => {
    const payload = { nama: 'Maria', alamat: 'Jalan 1' };
    await simpanDraft('form:umat:new', payload);
    const restored = await bacaDraft<typeof payload>('form:umat:new');
    expect(restored?.payload).toEqual(payload);
    expect(restored?.updatedAt).toBeTruthy();
  });

  it('isolates drafts by form key', async () => {
    await simpanDraft('form:kk:new', { nomorKK: '001' });
    await simpanDraft('form:umat:new', { nama: 'Maria' });
    expect((await bacaDraft<{ nomorKK: string }>('form:kk:new'))?.payload.nomorKK).toBe('001');
    expect((await bacaDraft<{ nama: string }>('form:umat:new'))?.payload.nama).toBe('Maria');
  });

  it('deletes only the explicitly completed form draft', async () => {
    await simpanDraft('form:kk:new', { nomorKK: '001' });
    await simpanDraft('form:umat:new', { nama: 'Maria' });
    await hapusDraft('form:kk:new');
    expect(await bacaDraft('form:kk:new')).toBeUndefined();
    expect((await bacaDraft<{ nama: string }>('form:umat:new'))?.payload.nama).toBe('Maria');
  });
});
