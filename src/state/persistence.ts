// ============================================================================
// Persistensi (Fase 3) — snapshot Dexie (IndexedDB). Simpan otomatis
// ditunda 500 ms setelah perubahan. Kembali ke browser tidak menghilangkan
// data (Selesai bila Fase 3).
// ============================================================================

import { db } from '../db/database.ts';
import type { Persistensi, Snapshot } from './store.ts';

const KUNCI = 'utama';

export const persistensiDexie: Persistensi = {
  async muat(): Promise<Snapshot | null> {
    // Read every object store under one readonly transaction so callers never
    // receive a mixed snapshot while another tab is committing a write.
    const [row, umat, kk, peristiwa, riwayat, audit, penanda, keputusan] =
      await db.transaction(
        'r',
        [
          db.settings,
          db.umat,
          db.kk,
          db.peristiwa,
          db.riwayatPindahAlamat,
          db.auditLog,
          db.penanda,
          db.keputusanDuplikat,
        ],
        async () => Promise.all([
          db.settings.get(KUNCI),
          db.umat.toArray(),
          db.kk.toArray(),
          db.peristiwa.toArray(),
          db.riwayatPindahAlamat.toArray(),
          db.auditLog.toArray(),
          db.penanda.toArray(),
          db.keputusanDuplikat.toArray(),
        ]),
      );
    if (!row && !umat.length && !kk.length && !peristiwa.length && !riwayat.length &&
      !audit.length && !penanda.length && !keputusan.length) return null;
    return {
      settings: (row as unknown as { payload?: Snapshot['settings'] } | undefined)?.payload ?? null,
      umat, kk, peristiwa, riwayat, audit, penanda,
      keputusanDuplikat: keputusan,
      indeksUndo: audit.length - 1,
    };
  },

  async simpan(s: Snapshot): Promise<void> {
    // All stores form one logical snapshot. A single IndexedDB transaction
    // prevents a tab crash/quota error from leaving a mixture of old and new
    // collections after the clear/bulkPut sequence.
    await db.transaction(
      'rw',
      [
        db.settings,
        db.umat,
        db.kk,
        db.peristiwa,
        db.riwayatPindahAlamat,
        db.auditLog,
        db.penanda,
        db.keputusanDuplikat,
      ],
      async () => {
        await db.settings.put({ id: KUNCI, payload: s.settings } as never);
        await db.umat.clear();
        if (s.umat.length) await db.umat.bulkPut(s.umat);
        await db.kk.clear();
        if (s.kk.length) await db.kk.bulkPut(s.kk);
        await db.peristiwa.clear();
        if (s.peristiwa.length) await db.peristiwa.bulkPut(s.peristiwa);
        await db.riwayatPindahAlamat.clear();
        if (s.riwayat.length) await db.riwayatPindahAlamat.bulkPut(s.riwayat);
        await db.auditLog.clear();
        if (s.audit.length) await db.auditLog.bulkPut(s.audit);
        await db.penanda.clear();
        if (s.penanda.length) await db.penanda.bulkPut(s.penanda);
        await db.keputusanDuplikat.clear();
        if (s.keputusanDuplikat.length) await db.keputusanDuplikat.bulkPut(s.keputusanDuplikat);
      },
    );
  },
};
