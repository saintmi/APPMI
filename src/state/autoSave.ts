// ============================================================================
 // Simpan otomatis + pemuatan awal + penanganan kegagalan (Fase 3/7)
 // Debounce 500 ms setelah perubahan data. Saat IndexedDB gagal, simpan
 // salinan darurat ke localStorage dan tunda ulang.
 // ============================================================================

import { useAplikasi, snapshotDari, type AplikasiState } from './store.ts';
import { persistensiDexie } from './persistence.ts';
import { persistensiNeon, StateConflictError, type SnapshotKonflikServer } from './remotePersistence.ts';
import { isAuthenticated } from '../auth/auth.ts';
import type { Snapshot } from './store.ts';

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

function simpanDarurat(s: unknown) {
  if (isAuthenticated()) {
    void fetch('/api/emergency', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ snapshot: s, reason: 'gagal-simpan' }),
    }).catch(() => { /* abaikan */ });
  }
  if (onEmergency) onEmergency();
}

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
    if (sedangMenyimpan || konflikTertahan) return;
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
      const konflik = err instanceof StateConflictError;
      // Ketika 409 terjadi, simpan kondisi store TERKINI, bukan hanya payload
      // yang dikirim sebelum request. Perubahan pengguna selama request harus ikut diamankan.
      const snapshotCadangan: Snapshot = konflik ? snapshotDari(useAplikasi.getState()) : s;
      await persistensiDexie.simpan(snapshotCadangan).catch(() => undefined);
      simpanDarurat(snapshotCadangan);
      const pesan = err instanceof Error ? err.message : String(err);
      if (konflik) {
        konflikTertahan = true;
        useAplikasi.getState().tandaiStatus('gagal', `Konflik versi data. Salinan lokal terbaru telah dicadangkan; data server tidak diubah. Tinjau kedua versi sebelum melanjutkan. (${pesan})`);
      } else if (gagalBerturut >= MAKS_GAGAL) {
        useAplikasi.getState().tandaiStatus('gagal', 'Penyimpanan lokal gagal berulang. Simpan cadangan manual segera.');
      } else {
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
    if (sedangMuat || !dataBerubah(state, prev)) return;
    generasiData += 1;
    if (konflikTertahan) return;
    state.tandaiStatus('ada-perubahan');
    simpanSetelahTunda();
  });
}

/**
 * Mengambil dua sisi konflik untuk ditampilkan/dibandingkan.
 * Tidak melakukan merge, tidak memuat salah satu sisi ke store, dan tidak menulis server.
 */
export async function ambilPaketKonflik(): Promise<{ lokal: Snapshot | null; server: SnapshotKonflikServer }> {
  if (!konflikTertahan) throw new Error('Tidak ada konflik persistensi yang sedang ditahan.');
  const [lokal, server] = await Promise.all([
    persistensiDexie.muat(),
    persistensiNeon.muatUntukRekonsiliasi(),
  ]);
  return { lokal, server };
}
