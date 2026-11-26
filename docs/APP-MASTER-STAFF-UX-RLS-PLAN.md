# APPMI — UX Petugas Tunggal, Multi-tasking, Authorization & Database Security

**Dokumen kerja kanonis untuk penyempurnaan UX dan frontend.**  
**Baseline source:** repository `saintmi/APPMI`, branch `main`.  
**Keputusan operasional:** satu petugas, satu akun operasional. Tidak ada koordinasi antarpetugas.

## 1. Keputusan desain yang mengikat

APPMI dirancang untuk satu petugas yang menangani banyak pekerjaan secara bergantian dan dapat memiliki beberapa pekerjaan aktif sekaligus. Satu petugas bukan berarti satu tugas pada satu waktu.

Tidak dibangun: multi-account staff, undangan, role operator/reviewer/auditor, assignment/claim task, approval berjenjang, segregation-of-duties, scope per-user, atau dashboard koordinasi.

Tetap wajib: autentikasi kuat, lifecycle sesi, API authorization, database least privilege, private object storage, audit trail, backup/restore, perlindungan operasi destruktif, dan integritas data.

## 2. Tujuan pengalaman kerja

Petugas harus dapat:
- melihat pekerjaan yang benar-benar membutuhkan tindakan;
- memulai input Umat/KK/Peristiwa/dokumen dari satu tempat;
- berpindah antarpekerjaan tanpa kehilangan draft atau konteks;
- membiarkan proses OCR/unggah berjalan sambil mengerjakan pekerjaan lain;
- kembali ke dokumen/record terakhir dengan navigasi yang jelas;
- membedakan perubahan lokal, tersimpan, menunggu sinkronisasi, konflik, dan gagal;
- meninjau bukti sebelum mengubah data canonical;
- menutup pekerjaan dan memahami tindakan berikutnya.

## 3. Arsitektur informasi UX

### 3.1 Navigasi utama
1. **Pusat Kendali** — antrean tindakan, aksi cepat, status simpan, ringkasan, aktivitas terakhir.
2. **Data Umat** — pencarian, daftar, Kartu Umat, relasi, histori, bukti.
3. **Data Keluarga** — Kartu KK dan keanggotaan.
4. **Peristiwa & Sakramen** — pencatatan dan timeline.
5. **Dokumen & Bukti** — Document Center, Workspace, upload/scan.
6. **Pemeriksaan & Rekonsiliasi** — OCR, penanda, duplikat, konflik.
7. **Laporan** — rekap dan ekspor.
8. **Administrasi** — pengaturan dan backup/pemulihan.

### 3.2 Pusat Kendali
Pusat Kendali bukan sekadar dashboard statistik. Ia menggabungkan:
- antrean tindakan yang berasal dari penanda aktif dan ringkasan API dokumen;
- angka dan label yang menunjukkan sumbernya;
- aksi cepat ke layar/rute yang memang tersedia;
- status penyimpanan yang mengambil nilai dari state aktual;
- ringkasan master data;
- aktivitas terakhir dan akses ke riwayat.

Jangan menampilkan assignment atau menyebut pekerjaan sebagai milik petugas tertentu. Jangan menghitung angka task fiktif. Satu dokumen dapat muncul pada beberapa kategori tindakan; total indikator bukan jumlah record unik dan harus diberi label demikian.

### 3.3 Multi-tasking dan context preservation
- Deep link/hash route harus mempertahankan identitas record.
- Membuka workspace dari Document Center pada tab baru tetap didukung.
- Draft form harus autosave secara eksplisit ke IndexedDB atau backend yang sudah menjadi sumber persistensi; jangan menambahkan penyimpanan baru tanpa audit arsitektur.
- Navigasi keluar dari form dengan perubahan belum tersimpan harus memberi peringatan.
- Proses upload/OCR harus menunjukkan status per file, retry, dan hasil parsial.
- Jangan menutup modal/tab atau menghapus input hanya karena request jaringan gagal.
- Multi-tab edits menggunakan CAS/version check yang sudah ada; konflik harus ditampilkan, bukan ditimpa.
- Daftar besar memakai pencarian/filter/paginasi; pertahankan query saat kembali jika aman.

## 4. Workflow operasional end-to-end

### A. Umat baru
Cari kandidat duplikat → buat identitas minimum → tambah beberapa scan dengan kategori per file → kompres/unggah → verifikasi status tiap file → tinjau relasi → selesaikan data yang kurang.

Retry scan tidak boleh membuat Umat/dokumen ganda. Partial failure harus mempertahankan keberhasilan file lain.

### B. Perubahan Umat
Cari Umat → buka Kartu Umat → periksa field dan sumber bukti → edit eksplisit → tampilkan dampak ke KK/peristiwa/ekspor → simpan → lihat audit.

### C. Keluarga
Buka KK dari Umat atau sebaliknya → lihat kepala keluarga dan anggota → tambah/pindah anggota dengan konfirmasi → cegah nomor KK duplikat dan relasi orphan.

### D. Peristiwa
Mulai dari Kartu Umat → pilih jenis/tanggal/pasangan jika relevan → periksa duplikasi dan bukti → simpan → tampilkan timeline.

### E. Dokumen dan review
Upload/scan → status private storage → preview terotorisasi → kaitkan satu atau beberapa Umat dengan peran → review dokumen, field OCR, dan event proposal secara terpisah → keputusan eksplisit → audit before/after.

OCR dan impor selalu proposal. Tidak boleh overwrite otomatis nilai canonical yang sudah terisi.

### F. Laporan
Validasi sumber canonical dan jumlah record → pilih ekspor → tampilkan progress dan hasil → sediakan pesan error yang dapat ditindaklanjuti.

## 5. Prinsip visual dan interaksi

- Task-first, bukan menu-first; prioritaskan tindakan yang membutuhkan petugas.
- Konsisten: satu pola page header, filter, tabel, status, tombol primer/sekunder.
- Progressive disclosure: tampilkan informasi inti dahulu, detail bukti/audit saat diperlukan.
- Hindari duplikasi menu dan kartu statistik yang tidak menghasilkan tindakan.
- Responsif desktop/tablet/mobile; operasi scan dan tabel harus tetap usable.
- Keyboard access, label terhubung, fokus terlihat, error dekat field, konfirmasi untuk tindakan destruktif.
- Empty/loading/error states harus membedakan data kosong dari kegagalan memuat.
- Jangan mengumumkan “tersimpan” sebelum persistensi yang relevan mengonfirmasi.

## 6. Data, keamanan, dan RLS

### 6.1 Model satu akun
Tidak ada role matrix atau scope antarpetugas. Identitas actor tetap dicatat secara server-side untuk audit. KUB adalah atribut domain untuk filter/laporan, bukan boundary keamanan pengguna.

### 6.2 API/database
- Semua API memvalidasi sesi dan authorization server-side.
- Cookie/session expiry/revocation, rate limit, CSRF/CORS, replay/idempotency diuji.
- Runtime database role harus least-privilege; owner/migration credential tidak digunakan sebagai akses publik.
- Private object storage hanya diakses melalui API terotorisasi dan audit.
- RLS tidak wajib secara otomatis. Dengan satu principal, evaluasi apakah RLS memberi defense-in-depth yang nyata terhadap runtime DB role dan query path. Jangan mengaktifkan RLS massal pada Production.
- Jangan mengandalkan route/menu hiding sebagai authorization.
- Jangan mengubah schema/data Production dalam fase UX/frontend tanpa kebutuhan terbukti dan rencana migrasi.

## 7. Backtest UX/frontend

1. Pusat Kendali: angka konsisten dengan sumber penanda/API, loading/error/empty benar, semua link menuju route valid.
2. Task queue: item hanya muncul bila count > 0; tidak ada klaim assignment; total dilabeli sebagai indikator.
3. Multi-task: membuka detail via deep link/tab baru, kembali ke daftar, refresh, dan navigasi lintas layar tidak kehilangan identitas record.
4. Draft: perubahan belum tersimpan diperingatkan; autosave hanya dinyatakan bila benar-benar tersimpan.
5. Upload/OCR: multi-file, kategori berbeda, partial failure, retry idempotent, private preview.
6. Conflict: stale writer ditolak dan perubahan lokal tidak tertimpa.
7. Accessibility: keyboard-only, focus, accessible labels, responsive layout, reduced motion.
8. Regression: Umat/KK/Peristiwa/Document Center/OCR/review/rekonsiliasi/ekspor tetap berfungsi.
9. Security: direct API tests, session expiry/revoke, unauthorized preview/download, storage ACL, audit actor.

## 8. Urutan implementasi

| Tahap | Hasil | Gate |
|---|---|---|
| UX-0 | Baseline source + keputusan satu petugas | Dokumen tidak kontradiktif |
| UX-1 | Pusat Kendali task-first | Source-derived tasks, no fabricated data |
| UX-2 | Context preservation dan draft recovery | Refresh/tab/back navigation aman |
| UX-3 | Workflow Umat/KK/Peristiwa/Dokumen | E2E dan no data loss |
| UX-4 | Responsive/accessibility consistency | Keyboard + viewport tests |
| UX-5 | Full regression dan security backtest | CI pass; authenticated UAT open/closed with evidence |

## 9. Status implementasi

| Komponen | Status |
|---|---|
| Baseline navigasi/master/dokumen/review/laporan | Existing |
| Keputusan single-operator | Confirmed |
| Pusat Kendali task-first | Implemented; build + lint PASS on CI `45812230773` |
| Queue multi-domain | Implemented from active local flags + API summary; automated regression PASS; semantic overlap documented |
| Context recovery | Document Workspace deep link, open-in-new-tab, Document Center filter session restore, and beforeunload guard implemented. Form-local draft persistence is NOT implemented; avoid claiming arbitrary unsaved form fields survive route changes |
| Multi-tab conflict | Existing CAS/version conflict flow retained; automated persistence/conflict tests in suite PASS; browser UAT open |
| Responsive/accessibility | Global search combobox semantics/empty state, nav aria-current, reduced-motion, and narrow-screen refinements implemented; automated lint/build PASS; manual screen-reader/device audit open |
| Authenticated browser UAT | Open — deliberately not deployed; must be tested before release |
| RLS | Tidak dijadikan target default; review arsitektur terpisah |

## 10. Catatan perubahan
- 26 Nov 2026 — UX-2/UX-4 implementation: Document Workspace deep links and new-tab support; Document Center filters retained in sessionStorage; unload guard for changes currently being saved; global search keyboard/combobox semantics and empty state; responsive/reduced-motion refinements. CI run `45812230773` SUCCESS: TypeScript/Vite build, ESLint, dependency vulnerability gate, 17-sheet workbook export + manifest, 46 test files / 279 tests PASS. No Vercel deployment, Neon migration, or Production data change.
- Batasan UX-2 yang tetap eksplisit: form-local unsaved values (mis. draft Umat/KK/Peristiwa/Impor sebelum menekan Simpan/Impor) belum memiliki pemulihan lintas route. Browser unload guard hanya melindungi status perubahan global `ada-perubahan`/`menyimpan`; jangan menafsirkan ini sebagai full draft recovery.

- 26 Nov 2026 — Mengganti asumsi multi-petugas dengan desain satu operator multi-task. Pusat Kendali menjadi entry point operasional. RLS dinilai proporsional, bukan checklist wajib.
