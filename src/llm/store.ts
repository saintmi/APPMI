import { create } from 'zustand';
import { LLMRouter } from './router.ts';
import { type LLMKonfigurasi, type LLMKunci, type LLMStatus, KONFIGURASI_DEFAULT } from './types.ts';

interface BackendKey { id: string; label: string; suffix: string; aktif: boolean; istirahatSampai?: number; pemakaianHariIni?: number; galatTerakhir?: string | null; }
interface BackendResponse { settings?: { diaktifkan?: boolean; modeHanyaStruktur?: boolean; tingkat?: LLMKonfigurasi['tingkat'] } | null; kunci?: BackendKey[]; }
const cloneDefault = () => JSON.parse(JSON.stringify(KONFIGURASI_DEFAULT)) as LLMKonfigurasi;

function hitungStatus(kunci: LLMKunci[], router: LLMRouter | null, diaktifkan: boolean): LLMStatus {
  return {
    diaktifkan, totalKunci: kunci.length, kunciAktif: kunci.filter((k) => k.aktif).length,
    kunciIstirahat: kunci.filter((k) => k.istirahatSampai && Date.now() < k.istirahatSampai).length,
    modelTingkat: (router?.konfigurasi.tingkat ?? []).map((t) => `${t.nama}: ${t.modelId}`),
    galatTerakhir: null, terakhirUji: null,
  };
}
function buatKunci(rows: BackendKey[]): LLMKunci[] {
  return rows.map((k) => ({ id: k.id, label: k.label, nilai: '', suffix: k.suffix, aktif: k.aktif,
    istirahatSampai: k.istirahatSampai, pemakaianHariIni: k.pemakaianHariIni ?? 0, galatTerakhir: k.galatTerakhir ?? null }));
}
interface LLMState {
  konfigurasi: LLMKonfigurasi; kunci: LLMKunci[]; router: LLMRouter | null; status: LLMStatus;
  inisialisasiDariEnv(): void; muatDariBackend(): Promise<void>; simpanKeBackend(): Promise<void>;
  tambahKunci(label: string, nilai: string): Promise<void>; hapusKunci(index: number): Promise<void>;
  ubahAktifKunci(index: number, aktif: boolean): void; ubahKonfigurasi(patch: Partial<LLMKonfigurasi>): void;
  resetKeDefault(): void; statusLengkap(): LLMStatus;
}
export const useLLM = create<LLMState>((set, get) => ({
  konfigurasi: cloneDefault(), kunci: [], router: null,
  status: { diaktifkan: false, totalKunci: 0, kunciAktif: 0, kunciIstirahat: 0, modelTingkat: [], galatTerakhir: null, terakhirUji: null },
  inisialisasiDariEnv() { void get().muatDariBackend(); },
  async muatDariBackend() {
    const res = await fetch('/api/llm', { credentials: 'include', cache: 'no-store' });
    if (!res.ok) throw new Error('Gagal memuat pengaturan LLM.');
    const body = await res.json() as BackendResponse;
    const konfigurasi = { ...cloneDefault(), ...(body.settings ?? {}), promptSistem: KONFIGURASI_DEFAULT.promptSistem };
    const kunci = buatKunci(body.kunci ?? []);
    const router = kunci.length ? new LLMRouter(konfigurasi, kunci) : null;
    set({ konfigurasi, kunci, router, status: hitungStatus(kunci, router, konfigurasi.diaktifkan) });
  },
  async simpanKeBackend() {
    const res = await fetch('/api/llm', { method: 'PUT', credentials: 'include',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ konfigurasi: get().konfigurasi }) });
    if (!res.ok) throw new Error('Gagal menyimpan pengaturan LLM.');
  },
  async tambahKunci(label, nilai) {
    const res = await fetch('/api/llm', { method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'save-key', label, nilai }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || 'Gagal menyimpan kunci LLM.');
    await get().muatDariBackend();
  },
  async hapusKunci(index) {
    const key = get().kunci[index];
    if (!key?.id) return;
    const res = await fetch(`/api/llm?id=${encodeURIComponent(key.id)}`, { method: 'DELETE', credentials: 'include' });
    if (!res.ok) throw new Error('Gagal menghapus kunci LLM.');
    await get().muatDariBackend();
  },
  ubahAktifKunci(index, aktif) {
    const key = get().kunci[index];
    if (!key?.id) return;
    void fetch('/api/llm', { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: key.id, aktif }) }).then((res) => { if (res.ok) void get().muatDariBackend(); });
  },
  ubahKonfigurasi(patch) {
    const konfigurasi = { ...get().konfigurasi, ...patch };
    const { kunci, router } = get();
    set({ konfigurasi, status: hitungStatus(kunci, router, konfigurasi.diaktifkan) });
  },
  resetKeDefault() {
    const konfigurasi = cloneDefault();
    const { kunci, router } = get();
    set({ konfigurasi, status: hitungStatus(kunci, router, false) });
  },
  statusLengkap() { return get().status; },
}));
useLLM.subscribe((state, prev) => {
  if (state.konfigurasi !== prev.konfigurasi) void state.simpanKeBackend().catch(() => undefined);
});
