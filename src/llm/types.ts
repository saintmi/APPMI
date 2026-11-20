// Tipe LLM Gemini. Kredensial hanya disimpan dan digunakan di server.
export interface LLMKunci {
  id?: string;
  label: string;
  nilai: string;
  suffix?: string;
  aktif: boolean;
  istirahatSampai?: number;
  pemakaianHariIni: number;
  galatTerakhir: string | null;
}
export interface LLMModelTingkat { nama: string; modelId: string; kunciIndex: number[]; }
export interface LLMKonfigurasi { diaktifkan: boolean; modeHanyaStruktur: boolean; tingkat: LLMModelTingkat[]; promptSistem: string; }
export interface LLMRespons { teks: string; modelTerpakai: string; kunciTerpakai: string; durasiMs: number; }
export interface LLMStatus { diaktifkan: boolean; totalKunci: number; kunciAktif: number; kunciIstirahat: number; modelTingkat: string[]; galatTerakhir: string | null; terakhirUji: string | null; }
export const MODEL_DEFAULT_TINGKAT_1 = 'gemini-3.1-flash-lite';
export const MODEL_DEFAULT_TINGKAT_2 = 'gemini-3.5-flash-lite';
export const MODEL_DEFAULT_TINGKAT_3 = 'gemini-3.6-flash';
export const KONFIGURASI_DEFAULT: LLMKonfigurasi = {
  diaktifkan: false, modeHanyaStruktur: true,
  tingkat: [
    { nama: 'Tingkat 1', modelId: MODEL_DEFAULT_TINGKAT_1, kunciIndex: [] },
    { nama: 'Tingkat 2', modelId: MODEL_DEFAULT_TINGKAT_2, kunciIndex: [] },
    { nama: 'Tingkat 3', modelId: MODEL_DEFAULT_TINGKAT_3, kunciIndex: [] },
  ],
  promptSistem: `Anda membantu memetakan kolom berkas sensus/scan ke model data statistik umat.
Tanggapan harus berupa JSON tunggal dengan skema:
{"peta": [{"berkas": "Nama header di berkas", "model": "nama|jenisKelamin|tanggalLahir|agama|status|KUB|idKK|alamat|id", "alasan": "string"}], "diabaikan": ["header yang tidak ada padanannya"]}
Model yang tersedia: nama, jenisKelamin, tanggalLahir, agama, status, KUB, idKK, alamat, id.
Jangan pernah menebak nilai asli. Jika tidak yakin, masukkan ke "diabaikan" dan beri alasan.`,
};
