# APPMI — Statistik Umat Lingkungan

Aplikasi input & verifikasi statistik umat untuk satu lingkungan (paroki/kelurahan). Data tersimpan lokal di browser (IndexedDB), dapat dicadangkan ke file JSON atau sinkronkan ke repo GitHub privat (terenkripsi). Untuk pelayanan administrasi keumatagaan, bukan sistem informasi publik.

## Menjalankan secara lokal

```bash
npm install        # pasang dependensi
npm run dev        # jalankan server pengembangan (Vite)
npm run build      # buat produksi (tsc + vite)
npm test           # uji mesin, ekspor, dan kapasitas
npm run lint       # pemeriksaan kode
```

## Arsitektur (singkat)

- `src/engine` — aturan bisnis murni: status umat, rekap, penanda, duplikat, sinkron identitas, alokasi ID, tanggal.
- `src/state` — Zustand store: state, aksi, audit/undo, status simpan, pesan, konfirmasi.
- `src/export` — tambal template Excel (DATA UMAT, DATA KK, REKAP LINGKUNGAN).
- `src/import` — deteksi kolom + konversi baris dari berkas Excel/CSV.
- `src/ui/styles/global.css` — stylesheet tunggal (token, tata letak, komponen, responsif, cetak). Diimpor sekali dari `src/main.tsx`.
- `src/ui/AppShell.tsx` — shell: sidebar, top bar, pencarian global, status simpan.
- `src/ui/router.ts` — routing hash: `#/umat/:id`, `#/kk/:id`, `#/penanda/:jenis`, dst.

## Referensi produk dan pengembangan

- **[APPMI Document-Centric Redesign Reference](docs/APPMI-DOCUMENT-CENTRIC-REDESIGN-REFERENCE.md)** — living reference untuk redesign sidebar, Document Center, Document Workspace, mapping dokumen, upload-first registration, editor keluarga/umat, evidence/provenance, konflik, acceptance, dan roadmap portal umat/keluarga di masa depan.
- `docs/APP-MASTER-REVISION-REFERENCE.md` — referensi revisi proyek yang sudah ada.
- `docs/APP-MASTER-ACCEPTANCE-MATRIX.md` — status acceptance berbasis bukti.
- `docs/APP-MASTER-OPERATIONS-RUNBOOK.md` — runbook operasional.
- `docs/plan.md` — rancangan awal/historis; jika bertentangan dengan referensi kanonis yang lebih baru, ikuti referensi yang ditetapkan di atas.

## Alur utama

1. Atur **Pengaturan** (nama lingkungan, daftar KUB) terlebih dahulu.
2. Masuk data via **Umat**, **KK**, dan **Peristiwa**.
3. Lihat angka di **Rekap** dan **Beranda**; perbaiki yang ditandai di **Perlu Ditindaklanjuti**.
4. **Ekspor** ke file Excel siap cetak; **Cadangkan** secara berkala.

## Catatan penting

- Dalam mode lokal, data tersimpan di IndexedDB browser pada perangkat.
- Saat pengguna masuk, snapshot aplikasi disinkronkan ke database Neon melalui API. Jika penyimpanan utama gagal, aplikasi dapat menyimpan snapshot darurat untuk pemulihan.
- Sinkron Git adalah cadangan tambahan yang dienkripsi AES-256-GCM di browser sebelum dikirim ke repo privat.
- Data umat dan dokumen pribadi tidak boleh dimasukkan ke repository publik atau fixture pengujian; gunakan data sintetis yang telah disanitasi.
- Kunci LLM (opsional) dimasukkan via UI atau `.env`; tidak disimpan ke disk.

## Lisensi

Digunakan untuk administrasi keumatagaan lingkungan.
