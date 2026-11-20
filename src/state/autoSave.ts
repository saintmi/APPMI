// ============================================================================
// Simpan otomatis + pemuatan awal + penanganan kegagalan (Fase 3/7)
// Debounce 500 ms setelah perubahan data. Saat IndexedDB gagal, simpan
// salinan darurat ke localStorage dan tunda ulang.
// ============================================================================

import { useAplikasi, snapshotDari, type AplikasiState } from './store.ts';
import { persistensiDexie } from './persistence.ts';
import { persistensiNeon, StateConflictError } from './remotePersistence.ts';
import { toSerializable } from './snapshot-serialization.ts';
import type { Snapshot } from './store.ts';
import { isAuthenticated } from '../auth/auth.ts';

export function persistensiAktif() {
  return isAuthenticated() ? persistensiNeon : persistensiDexie;
}

let timer: number | undefined;
let gagalBerturut = 0;
const MAKS_GAGAL = 3;
let sedangMuat = false;
let sedangMenyimpan = false;
let generasiData = 0;
let konflikTertahan = false;

let onEmergency: (() => void) | null = null;


export function onSimpanDarurat(cb: () => void) {
  onEmergency = cb;
}

function simpanDarurat(s: Snapshot) {
  if (isAuthenticated()) {
    const payload = JSON.stringify({ snapshot: toSerializable(s), reason: 'gagal-simpan' });
    if (new TextEncoder().encode(payload).byteLength <= 4 * 1024 * 1024) {
      void fetch('/api/emergency', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: payload,
      }).catch(() => { /* abaikan */ });
    }
  }
  if (onEmergency) onEmergency();
}

/**
 * Hanya perubahan DATA yang memicu penyimpanan. Perubahan status simpan,
 * filter layar, pesan, dan dialog tidak boleh memicu siklus baru.
 */
function dataBerubah(state: AplikasiState, prev: AplikasiState): boolean {
  return (
    state.settings !== prev.settings ||
    state.umat !== prev.umat ||
    state.kk !== prev.kk ||
    state.peristiwa !== prev.peristiwa ||
    state.riwayat !== prev.riwayat ||
    state.audit !== prev.audit ||
    state.penanda !== prev.penanda ||
    state.keputusanDuplikat !== prev.keputusanDuplikat
  );
}

function simpanSetelahTunda() {
  if (timer !== undefined) window.clearTimeout(timer);
  timer = window.setTimeout(async () => {
    timer = undefined;
    if (sedangMenyimpan) return; // finally akan menjadwalkan ulang bila ada perubahan baru
    if (konflikTertahan) return;
    const generasiSaatMulai = generasiData;
    const st = useAplikasi.getState();
    if (!st.settings) return;
    const s = snapshotDari(st);
    sedangMenyimpan = true;
    try {
      st.tandaiStatus('menyimpan');
      await persistensiAktif().simpan(s);
      gagalBerturut = 0;
      st.tandaiTersimpan(new Date().toISOString().slice(0, 19).replace('T', ' '));
      st.tandaiStatus('tersimpan');
    } catch (err) {
      gagalBerturut += 1;
      console.error('[persistensi] gagal menyimpan', err);
      await persistensiDexie.simpan(s).catch(() => undefined);
      simpanDarurat(s);
      const pesan = err instanceof Error ? err.message : String(err);
      if (err instanceof StateConflictError) {
        konflikTertahan = true;
        st.tandaiStatus('gagal', `Konflik versi data. Perubahan lokal telah disimpan sebagai cadangan pemulihan. Jangan muat ulang sebelum konflik ditinjau. (${pesan})`);
      } else if (gagalBerturut >= MAKS_GAGAL) {
        st.tandaiStatus('gagal', 'Penyimpanan lokal gagal berulang. Simpan cadangan manual segera.');
      } else {
        // coba lagi dengan jeda terbatas
        const jeda = Math.min(2000 * gagalBerturut, 8000);
        timer = window.setTimeout(simpanSetelahTunda, jeda);
      }
    } finally {
      sedangMenyimpan = false;
      if (!konflikTertahan && generasiData > generasiSaatMulai) simpanSetelahTunda();
    }
  }, 500);
}


export function aktifkanAutoSimpan() {
  useAplikasi.subscribe((state, prev) => {
    if (sedangMuat) return;
    if (!dataBerubah(state, prev)) return;
    generasiData += 1;
    if (konflikTertahan) return;
    state.tandaiStatus('ada-perubahan');
    simpanSetelahTunda();
  });
}

export async function muatAplikasi(): Promise<void> {
  sedangMuat = true;
  try {
    if (!isAuthenticated()) return;
    const remote = await persistensiNeon.muat();
    if (remote) {
      useAplikasi.getState().muatDariSnapshot(remote);
    } else {
      // Auto-migrate existing local IndexedDB data into Neon on first login.
      const local = await persistensiDexie.muat();
      if (local && (local.umat.length || local.kk.length || local.settings)) {
        await persistensiNeon.simpan(local);
        useAplikasi.getState().muatDariSnapshot(local);
      }
    }
  } finally {
    sedangMuat = false;
  }
}


/** Dipanggil hanya setelah pengguna menyelesaikan rekonsiliasi dan remote CAS berhasil. */
export function konflikPersistensiTerselesaikan() {
  konflikTertahan = false;
  gagalBerturut = 0;
  useAplikasi.getState().tandaiStatus('tersimpan');
  simpanSetelahTunda();
}
