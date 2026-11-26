# APPMI — REFERENSI TUNGGAL REVISI APLIKASI HINGGA FINAL

## Addendum final integrasi scan–Umat, regression, dan status Production — 26 November 2026

**Versi dokumen: 1.17.35**

### Hasil akhir implementasi pada source dan database

- Branch GitHub kerja tetap `main`; tidak ada branch baru.
- Neon Production/default branch `br-quiet-tooth-a1qh85gb`, database `neondb`: migrasi data `0026` sampai `0032` sudah diterapkan dan checksum SHA-256 seluruhnya tercatat.
- 784 dokumen scan terdaftar; 513 `APPROVED`, 270 `PENDING`, 1 `NEEDS_CONFIRMATION`.
- 746 relasi dokumen–Umat `APPROVED`, 15 `PENDING`, 16 `NEEDS_CONFIRMATION`.
- 238 dari 314 Umat memiliki setidaknya satu relasi scan yang disahkan; 76 belum memiliki relasi scan yang disahkan.
- 247 dokumen belum memiliki kandidat relasi; 24 dokumen memiliki kandidat relasi yang belum disahkan.
- 1.259 catatan audit tercatat dari migrasi pemetaan; tidak ditemukan relasi yatim atau dokumen disahkan tanpa objek storage `VERIFIED`.
- Nilai canonical Umat/KK tidak diubah oleh migrasi pemetaan.

### Perubahan alur aplikasi

- Kartu Umat menampilkan dokumen terkait yang sudah disahkan maupun kandidat yang masih menunggu konfirmasi. Preview hanya tersedia untuk relasi yang disahkan.
- Document Workspace mendukung satu dokumen ditautkan ke beberapa Umat, dengan peran per orang.
- OCR Review hanya mengantrekan dokumen yang belum disahkan atau relasinya belum pasti; dokumen yang sudah dipetakan tidak diminta ditinjau ulang.
- Document Center menampilkan jumlah dokumen belum terhubung, relasi menunggu, dan storage yang belum diverifikasi.
- Dokumen yang tidak dapat dipasangkan dengan bukti unik tetap menjadi pengecualian; jangan membuat relasi berdasarkan kemiripan nama saja.

### Regression final source

- Commit source terbaru: `d543c850d6aa533f8cebc17c75a2a6c12b62bd07`.
- CI run `45843613400` lulus: 48 test files, 285 tests, TypeScript/Vite production build, ESLint, dependency vulnerability gate (0 vulnerabilities), dan audit workbook 17 sheet beserta manifest.
- Run: https://github.com/saintmi/APPMI/actions/runs/45843613400

### Status Production deployment

- Alias `https://appmi.vercel.app/` saat pemeriksaan menunjuk deployment `dpl_8hSYE44T1MDdWhsJQ9cudCQ8H31z`, state `READY`, commit `a7e0fcc71d944af7cf474a1a04e000bd8833f9d3`.
- Deployment tersebut sudah memuat alur utama relasi scan pada Kartu Umat dan antrean OCR unresolved-only.
- Source terbaru `d543c85` menambahkan ringkasan metrik Document Center, tetapi belum live.
- Upaya satu kali deployment source terbaru ditolak Vercel dengan HTTP 402 `api-deployments-free-per-day`, `retryAfter=86400` (lebih dari 100 deployment per hari). Tidak dilakukan perubahan billing/plan dan tidak ada upaya bypass. Lingkungan ini tidak memiliki Vercel CLI yang terautentikasi untuk fallback.
- Setelah kuota pulih, deploy commit `d543c85` satu kali, lalu verifikasi alias dan smoke test. Deployment belum boleh dinyatakan selesai sebelum langkah ini lulus.

### UAT yang tetap memerlukan sesi petugas

Authenticated UAT untuk login, scan multi-berkas, retry, preview/download, penautan multi-Umat, konflik multi-tab, ekspor Excel desktop/print, serta aksesibilitas keyboard/screen reader belum dapat dijalankan tanpa sesi petugas. Ini tidak menghalangi migrasi dan regression source, tetapi tetap menjadi gate operasional.

---

## Addendum pemetaan lanjutan dokumen keluarga dan antrean OCR — 26 November 2026

**Versi dokumen: 1.17.34**

### Perluasan relasi scan–Umat

Migrasi 0031–0032 menambahkan aturan pemetaan anak berdasarkan urutan yang tertulis pada nama file dan tanggal lahir canonical yang valid/unik dalam KK, serta dokumen lain dengan nama Umat exact dan KUB yang cocok. Dokumen yang memiliki relasi kandidat bertentangan dikecualikan. Tidak ada nilai canonical Umat/KK yang diubah.

- `0031_verified_child_ordinal_links`: 101 target relasi anak; relasi yang sudah disahkan sebelumnya dipertahankan.
- `0032_exact_misc_document_links`: 16 dokumen dan 22 target relasi dari nama Umat exact; pasangan hanya ditautkan bila satu-satunya pasangan dalam KK.
- Total migrasi pemetaan data yang diterapkan: `0026` sampai `0032` (7 migrasi), semuanya tercatat di `schema_migrations` dengan checksum.

### Snapshot hasil database setelah migrasi 0032

| Pemeriksaan | Hasil |
|---|---:|
| Dokumen scan terdaftar | 784 |
| Dokumen `APPROVED` | 513 |
| Dokumen `PENDING` | 270 |
| Dokumen `NEEDS_CONFIRMATION` | 1 |
| Relasi dokumen–Umat `APPROVED` | 746 |
| Relasi `PENDING` | 15 |
| Relasi `NEEDS_CONFIRMATION` | 16 |
| Umat dengan minimal satu relasi scan disahkan | 238 dari 314 |
| Umat tanpa relasi scan disahkan | 76 |
| Dokumen pending tanpa kandidat relasi | 247 |
| Dokumen pending dengan kandidat relasi | 24 |
| Relasi yatim | 0 |
| Dokumen disahkan tanpa storage `VERIFIED` | 0 |
| Catatan audit dari migrasi 0026–0032 | 1.259 |

### Perubahan antrean OCR Review

Teks penjelas halaman diperbarui: antrean hanya memuat dokumen yang belum disahkan atau relasinya belum pasti. Dokumen yang sudah dipetakan dan disahkan tidak diminta untuk ditinjau ulang. Kandidat yang masih pending harus diperiksa pada hubungan dokumen–Umat, bukan otomatis mengulang pemeriksaan isi dokumen.

**Batas operasional yang masih terbuka:** 247 dokumen belum memiliki kandidat relasi, 24 dokumen memiliki relasi kandidat yang belum disahkan, dan 76 Umat belum memiliki scan yang disahkan. Jangan membuat relasi otomatis bila nama/identitas, peran keluarga, atau KUB tidak unik. Petugas dapat menggunakan Document Center untuk mencari dan mengaitkan pengecualian.

### Regression dan deployment

- CI run `45842258725` pada commit `e3f4f8afb4c95f5d8bc99d0d347f19f7c7fdec25`: 47 test files lulus, 284 tes lulus, build TypeScript/Vite dan ESLint lulus, dependency audit 0 vulnerability.
- Perubahan teks antrean OCR sesudah run tersebut tercatat pada commit `608f9976be950954d593fe22c8d87101af665b94`; CI untuk commit terbaru perlu diperiksa sebelum menyatakan source final.
- Production belum dideploy. Vercel sebelumnya menolak deployment karena kuota harian; deployment baru hanya dilakukan setelah kuota tersedia, lalu harus diverifikasi bahwa `appmi.vercel.app` menunjuk commit terbaru.

---

## Addendum integrasi spreadsheet terverifikasi dan relasi scan–Umat — 26 November 2026

**Versi dokumen: 1.17.33**

### Keputusan dan hasil implementasi

Pemilik aplikasi menyatakan seluruh dokumen/data yang tercantum pada workbook Google Sheets telah diperiksa manual terhadap scan. Karena itu, APPMI tidak boleh meminta petugas mengulang pemeriksaan isi dokumen yang sudah memiliki bukti pemetaan eksplisit. Status validasi isi dan status integritas penyimpanan file tetap dipisahkan.

- API daftar scan Umat sekarang mengembalikan relasi `APPROVED`, `PENDING`, dan `NEEDS_CONFIRMATION` beserta statusnya. URL pratinjau hanya diberikan untuk relasi `APPROVED`; kandidat yang belum disahkan hanya menampilkan tautan ke Document Center.
- Kartu Umat menampilkan scan yang sudah terhubung, status relasi, dasar pencocokan, serta jalan pintas untuk mencari/menautkan dokumen lain. Satu dokumen hanya ditampilkan satu kali per Umat.
- Tidak ada nilai canonical Umat/KK yang diubah oleh migrasi pemetaan ini.
- Semua relasi hasil migrasi memiliki jejak audit. Scan hanya diproses bila objek private storage berstatus `VERIFIED`.

### Migrasi database yang diterapkan

Target: Neon project `tiny-band-97639755`, branch default `main` (`br-quiet-tooth-a1qh85gb`), database `neondb`. Tidak dibuat branch baru.

| Migrasi | Hasil |
|---|---:|
| `0026_spreadsheet_verified_document_links` | 43 dokumen dari `CATATAN SCAN OCR`, 45 relasi |
| `0027_verified_kk_document_member_links` | 85 scan KK, ditautkan ke 262 anggota keluarga |
| `0028_exact_ktp_person_links` | 65 scan KTP dengan nama Umat exact dan unik |
| `0029_exact_ktp_spouse_links` | 45 scan KTP pasangan dengan satu relasi pasangan yang cocok |
| `0030_verified_sacrament_and_marriage_links` | 189 dokumen sasaran dan 235 relasi dari pemetaan sakramen/perkawinan yang unik; satu dokumen berkonflik dikecualikan |

**Hasil verifikasi database setelah migrasi:**
- 784 objek scan tetap terdaftar; seluruh objek yang disahkan memiliki storage status `VERIFIED`.
- 409 dokumen berstatus `APPROVED`; 374 masih `PENDING`; 1 `NEEDS_CONFIRMATION`.
- 636 relasi dokumen–Umat `APPROVED`; 20 `NEEDS_CONFIRMATION`; 16 `PENDING`.
- 237 Umat telah memiliki relasi scan yang disahkan.
- 1.045 catatan audit dibuat oleh lima migrasi.
- 0 relasi yatim; 0 dokumen disetujui tanpa objek storage terverifikasi.
- 314 record Umat canonical tidak berubah.

**Batas hasil:** dokumen yang tidak dapat dipasangkan melalui ID eksplisit, nama canonical exact, KUB, atau hubungan keluarga tunggal tetap menjadi pengecualian. Jangan mengesahkan pencocokan nama yang ambigu, dokumen duplikat yang belum dipastikan, atau subjek anak yang tidak dapat ditentukan secara unik.

### Status source, test, dan deployment

- Perubahan API/UI dan migrasi telah dicatat di branch GitHub `main`; migrasi 0026–0030 juga telah tercatat di `schema_migrations` dengan checksum SHA-256.
- CI pada commit `448bea63574d9cfda3e67f4c9d93942db046fa67` lulus setelah penyesuaian daftar scan Umat dan test UI; CI untuk commit migrasi 0030 masih berjalan saat addendum ini disiapkan.
- Deployment Production belum diperbarui. Batas deployment Vercel harian sebelumnya menolak deploy terbaru; jangan menganggap source `main` sudah live sampai alias `appmi.vercel.app` menunjuk deployment dari commit terbaru dan HTTP smoke test lulus.

---

## Addendum UX petugas tunggal multi-tasking — 26 November 2026

Dokumen ini tetap menjadi referensi historis untuk keputusan dan acceptance sebelumnya. Untuk pekerjaan UX/frontend mulai revisi ini, gunakan `docs/APP-MASTER-STAFF-UX-RLS-PLAN.md` sebagai spesifikasi UX terkini. Keputusan final: satu petugas dengan banyak pekerjaan aktif; tidak ada akun/role/assignment/approval berjenjang antarpetugas.

- UX-1 dimulai dengan Pusat Kendali task-first. Antrean harus berasal dari penanda aktif dan ringkasan API, bukan task atau assignment fiktif.
- UX-2 menguji deep link, tab baru, draft recovery, unsaved-change warning, upload/OCR progress, dan CAS multi-tab.
- UX-3 menguji workflow Umat→scan→review→KK/Peristiwa→audit→ekspor.
- UX-4 menguji responsif, keyboard, fokus, label, empty/loading/error states.
- UX-5 menjalankan full regression dan security backtest.
- Tidak ada perubahan Neon Production, migrasi database, atau deployment sebagai bagian dari revisi UX awal.


**Dokumen kanonis proyek — wajib menjadi titik acuan tunggal untuk seluruh revisi, pengujian, acceptance, dan serah terima APPMI.**

- Versi dokumen: **1.17.35**
- Tanggal: **26 November 2026**
- Branch kerja saat ini: `main` (otorisasi pemilik 26 November 2026; lihat addendum terbaru)
- Repository: `saintmi/APPMI`
- Status: **implementasi UX-2–UX-8 dan P0–P6 telah melalui regression 283/283; Neon Production migration 0025 dan least-privilege runtime PASS; deployment Vercel Production READY pada 26 November; authenticated UAT, pemeriksaan Excel desktop, accessibility manual, dan backup object-storage independen masih OPEN**
- Pemilik keputusan: pemilik aplikasi

> **Instruksi wajib untuk setiap sesi kerja:** baca dokumen ini terlebih dahulu. Jangan meminta pengguna mengulang keputusan yang sudah tercatat di sini. Setiap fase penting yang selesai harus memperbarui dokumen ini (nomor versi, tanggal, perubahan, commit, hasil tes, bukti, dan sisa pekerjaan) sebelum berpindah ke fase berikutnya. Dokumen ini menggantikan dokumen spesifikasi revisi tambahan yang sebelumnya dibuat.

---



## KEPUTUSAN FINAL PEMILIK — URUTAN OPERASIONAL APLIKASI (22 NOVEMBER 2026)

**Keputusan ini mengikat dan mengesampingkan urutan fase, exit criteria, checklist, atau catatan terdahulu yang menempatkan penyelesaian OCR massal, kelengkapan hasil OCR, atau penutupan gap OCR sebagai prasyarat operasional aplikasi.**

1. **Aplikasi harus diselesaikan terlebih dahulu agar petugas dapat segera bekerja.** Jangan menunggu OCR KUB 1–4 selesai, jangan menunggu seluruh dokumen diproses, dan jangan menjadikan gap/hasil OCR sebagai blocker P0–P6 atau final acceptance aplikasi.
2. Pekerjaan utama adalah menyelesaikan seluruh blocker aplikasi P0–P6 non-deployment: fondasi dan database, model data/event, fungsi master, workflow administrasi dan review manual, UI seluruh role, ekspor 17 sheet, keamanan, backup/restore, integrasi, regression, E2E, dan kesiapan operasional.
3. Petugas harus dapat melakukan audit manual melalui aplikasi, termasuk membuka dokumen sumber, memeriksa/mengubah data, menyetujui atau menolak, menangani konflik, dan melihat audit trail. Alur manual tidak boleh bergantung pada tersedianya hasil OCR.
4. OCR, ingest massal KUB 1–4, ekstraksi arsip, pencocokan otomatis, dan penutupan gap OCR adalah **fitur/pekerjaan tindak lanjut**. Hasil yang tersedia dimasukkan ke antrean review aplikasi; petugas yang memeriksa dan memutuskan melalui aplikasi. Pekerjaan OCR boleh berjalan paralel bila tidak menghambat penyelesaian aplikasi.
5. Kegagalan, keterlambatan, dokumen yang belum diproses, atau gap OCR tidak boleh menghentikan build, pengujian, UAT, atau acceptance aplikasi. Hanya kerusakan pada fungsi review manual/dokumen yang benar-benar diperlukan untuk operasional yang dapat menjadi blocker aplikasi.
6. Aturan keselamatan data tetap berlaku: OCR hanya proposal; jangan overwrite nilai canonical yang sudah terisi; konflik harus ditandai; promosi data hanya melalui persetujuan petugas dan audit trail.
7. P6 dalam lingkup sesi ini berarti kesiapan operasional, dokumentasi, dan serah terima pada branch pengembangan. Merge ke `main`, deployment, dan perubahan Production tetap dilarang tanpa persetujuan eksplisit.

**Urutan kerja wajib:** (1) selesaikan aplikasi agar petugas dapat bekerja manual; (2) selesaikan ekspor 17 sheet dan seluruh fungsi operasional; (3) lakukan full regression, security, E2E, backup/restore dan final acceptance; (4) lanjutkan penyempurnaan OCR serta pengisian antrean tindak lanjut untuk diaudit petugas. OCR bukan gerbang untuk memulai pekerjaan petugas.

## 0. Aturan kendali dokumen

1. Dokumen ini adalah **referensi tunggal** untuk revisi APPMI sampai final acceptance dan serah terima.
2. `docs/plan.md` v1.3 tetap menjadi catatan rancangan historis/baseline awal. Bila ada perbedaan dengan keputusan yang lebih baru dan eksplisit di dokumen ini, gunakan keputusan terbaru di dokumen ini.
3. Spesifikasi tambahan lama tidak boleh dipakai sebagai referensi kerja terpisah. Isinya telah dikonsolidasikan di sini; dokumen lama hanya arsip historis.
4. Jangan mengklaim fitur selesai hanya karena sudah dispesifikasikan, file sudah dibuat, atau build berhasil. Status harus didukung implementasi dan bukti pengujian.
5. Setiap fase memiliki status: **Belum dimulai / Berjalan / Terblokir / Lulus / Lulus dengan catatan**.
6. Setelah fase penting selesai, naikkan versi dokumen (1.1, 1.2, 1.3, dst.) dan catat commit SHA, cakupan perubahan, perintah tes, jumlah lulus/gagal, dan bukti acceptance.
7. Semua pekerjaan dilakukan di branch pengembangan. Jangan mengubah `main`, deployment Production, atau database Production sebelum acceptance eksplisit pemilik aplikasi.
8. Jangan mengulang audit atau regenerasi tanpa bukti bahwa hal itu diperlukan. Pertahankan repository tetap bersih; hindari file revisi/backup/audit duplikat yang tidak diperlukan.

## Catatan revisi 1.12 — 20 November 2026

### Temuan backtest CI pada commit a1086d8

- GitHub Actions run `44740182267` berstatus **success**.
- Build TypeScript/production dan ESLint lulus.
- Vitest: 12 file lulus, 2 file dilewati; 82 tes lulus, 19 dilewati, 0 gagal.
- Durasi keseluruhan Vitest 484,32 detik. Pengujian ekspor menunjukkan beberapa pemanggilan `patchTemplate` sekitar 80 detik.
- Audit dependensi: 16 temuan (1 low, 13 moderate, 2 high, 0 critical). Temuan high ada pada `happy-dom` dan `xlsx`; untuk `xlsx` audit tidak menawarkan perbaikan otomatis. Tidak menjalankan `npm audit fix` dan tidak mengubah versi dependensi secara spekulatif.

### Revisi ekspor — commit 18bdbe0

Audit kode menemukan bahwa `patchTemplate()` memanggil `getOrAddSharedString()` untuk setiap nilai baru. Helper tersebut mem-parsing seluruh `sharedStrings.xml` lagi untuk setiap nilai, sehingga biaya parsing berulang meningkat seiring banyaknya data.

Perubahan pada `src/export/template-patcher.ts`:
- Parse shared strings sekali dan bangun indeks `Map` dari nilai yang sudah ada.
- Gunakan indeks tersebut untuk deduplikasi nilai dan penentuan indeks baru.
- Kumpulkan elemen XML tambahan lalu sisipkan sekaligus, bukan mem-parsing ulang XML pada setiap nilai.
- Pertahankan urutan indeks yang ada, pilih indeks pertama untuk nilai duplikat, escaping XML, serta penambahan atribut `count` dan `uniqueCount` dengan jumlah item yang sama seperti perilaku helper sebelumnya.
- Tidak mengubah aturan pemetaan baris/ID, formula, isi worksheet, tabel, maupun sumber data.

**Status validasi revisi:** menunggu CI/backtest pada commit `18bdbe09314e58247934f3af7c39eb37b92d32cc`. Jangan menyatakan optimasi aman atau berhasil sebelum build, lint, seluruh tes ekspor, dan seluruh regresi lulus serta output workbook diperiksa.

### Audit risiko yang masih terbuka

1. `xlsx` adalah dependensi langsung dengan temuan high (Prototype Pollution dan ReDoS), tanpa fix yang ditawarkan oleh audit saat ini. Perlu audit penggunaan, batas input, validasi workbook, dan evaluasi alternatif yang kompatibel sebelum keputusan penggantian.
2. `happy-dom` adalah dependensi pengembangan langsung dengan temuan high; audit menyatakan ada fix yang tersedia. Perubahan versi harus diuji terpisah dan tidak boleh digabung dengan perubahan ekspor.
3. Temuan moderate pada `vite-plugin-pwa`/Workbox/glob/minimatch membutuhkan penilaian kompatibilitas karena opsi fix yang ditawarkan merupakan perubahan major.
4. Tes ekspor kosong dan beberapa skenario ekspor khusus tetap harus dijalankan; jangan mengurangi cakupan tes demi durasi.

### Batas keselamatan

Tidak ada perubahan pada `main`, deployment Production, atau database Production. Tidak ada migrasi DB atau perubahan data. LLM tetap nonaktif. Branch kerja tetap `develop/production-readiness`.

---

## 1. Keputusan pemilik aplikasi yang sudah dikunci

### 1.1 Visibilitas repository

**Repository sengaja dibuat Public untuk sementara demi memudahkan dan mempercepat revisi aplikasi.**

Keputusan ini telah disampaikan eksplisit oleh pemilik pada 20 November 2026. Status Public:
- bukan blocker;
- bukan alasan menghentikan, menunda, atau membatasi revisi;
- tidak boleh terus dipersoalkan atau dijadikan alasan meminta pemilik mengubah visibilitas/mengulang konfirmasi;
- dapat ditinjau kembali setelah revisi dan acceptance selesai, bukan sebagai prasyarat pengerjaan.

Pekerjaan tetap mengikuti pembatasan branch dan Production pada dokumen ini.

**Pengamanan data tetap wajib:** jangan commit kredensial, token, dump database plaintext, atau data pribadi mentah. Gunakan fixture sintetis/disamarkan untuk tes. Jika salinan data diperlukan, gunakan enkripsi kuat dan simpan kunci secara terpisah. Pengamanan tersebut adalah praktik teknis, bukan alasan mempersoalkan keputusan Public.

### 1.2 Sumber kebenaran data umat

1. Database yang sedang digunakan merupakan **sumber data terbaru dan otoritatif**.
2. Data yang sudah dimasukkan atau direvisi petugas sensus (termasuk sekitar 80% yang telah diperiksa manual) harus dipertahankan.
3. Scan dokumen, OCR, atau workbook hanya boleh menjadi sumber pelengkap; tidak boleh menimpa nilai database yang sudah terisi.
4. OCR hanya menghasilkan usulan. Nilai dari scan boleh mengisi field database yang kosong setelah petugas meninjau dan menyetujui.
5. Jika hasil scan berbeda dari field database yang sudah berisi nilai, pertahankan nilai database dan buat item **Perlu konfirmasi**. Jangan melakukan overwrite otomatis.
6. Workbook hasil ekspor/audit bukan sumber untuk menggantikan database.
7. Jangan menghapus fakta historis hanya karena status umat berubah menjadi Nonaktif.

### 1.3 Aturan kerja dan rilis

- Branch kerja: `develop/production-readiness`.
- Jangan commit perubahan implementasi ke `main) sebelum final acceptance.
- Jangan deploy Production atau menulis ke database Production sebelum persetujuan eksplisit.
- Perubahan skema/data harus memiliki strategi migrasi, backup, rollback, dan bukti tes.
- Setiap klaim status harus dibedakan: **terlihat di source**, **sudah diimplementasikan**, **sudah diuji**, atau **sudah diterima pemilik**.

---


### 1.4 Keputusan database branch dan strategi backup — dikunci 20 November 2026

Pemilik aplikasi menyetujui strategi berikut secara eksplisit:

1. Database Production tetap menjadi database live dan tidak disentuh selama pekerjaan revisi.
2. Gunakan hanya satu branch NeonDB untuk seluruh revisi dan pengujian: `appmi-development-2026-11-20` (`br-billowing-cherry-a11u5dsk`). Jangan membuat branch NeonDB tambahan.
3. Branch `fix-audit-log-id` adalah branch lama yang sudah ada; bukan bagian dari alur kerja revisi ini dan tidak akan digunakan.
4. Tidak ada proses merge branch NeonDB di akhir. Setelah acceptance, perubahan database yang disetujui akan diterapkan ke Production melalui satu rencana migrasi terkontrol, dengan backup dan rollback; ini bukan merge branch.
5. Branch GitHub kerja tetap `develop/production-readiness`. Branch backup backend `backup/backend-pre-revision-2026-11-20` adalah baseline pemulihan, bukan branch kerja.
6. Tidak mengubah `main`, deployment Production, atau database Production sebelum persetujuan eksplisit pemilik.
7. Sebelum perubahan database berikutnya, pastikan snapshot/backup yang tersedia masih valid dan identitas branch target benar. Jangan menghapus backup lama untuk mengatasi limit snapshot tanpa persetujuan.

**Inventaris Neon yang diperiksa 20 November 2026:** tiga branch tercatat: `production` (default/live), `appmi-development-2026-11-20` (satu-satunya branch revisi), dan `fix-audit-log-id` (legacy, tidak digunakan). Jadi batas satu branch berlaku untuk branch revisi, di luar Production yang harus tetap ada. Tidak ada branch tambahan yang akan dibuat.

**Backup yang sudah teridentifikasi:** snapshot manual `APPMI-live-db-backup-2026-11-20`, ID `snap-cold-leaf-a1hrmak9`, source `production`, dibuat 20 November 2026 09:45:03 UTC, ukuran penuh sekitar 45.9 MB. Upaya membuat snapshot tambahan ditolak Neon karena batas snapshot proyek tercapai. Snapshot yang ada belum diuji restore; jangan menyebut restore terverifikasi.

**Backend baseline:** branch GitHub `backup/backend-pre-revision-2026-11-20` telah dibuat dari commit baseline `9c9b81675551dafda07ad822bb9f995a8c21025b`. Branch ini merupakan titik pemulihan source sebelum revisi berikutnya. Jangan menyimpan dump database plaintext atau secret di repository.

## 2. Tujuan akhir aplikasi

APPMI adalah aplikasi pengelolaan statistik umat untuk satu lingkungan yang menghubungkan:
- data Umat;
- data KK dan relasi anggota keluarga;
- peristiwa gerejawi/kependudukan;
- dokumen pendukung dan scan;
- status umat;
- rekap;
- impor dan ekspor workbook statistik.

Aplikasi harus memudahkan petugas memasukkan dan memverifikasi data, menjaga data yang sudah diperbaiki secara manual, serta menghasilkan workbook Excel yang kompatibel dengan template resmi dan memiliki relasi data yang konsisten.

## 3. Prinsip dasar yang dipertahankan dari plan.md v1.3

- Satu lingkungan; nama lingkungan dan KUB dikelola konsisten.
- Data utama disimpan lokal/offline-first sesuai rancangan awal; arsitektur aktual harus diverifikasi sebelum keputusan migrasi dibuat.
- ID Umat dan KK stabil; nonaktif bukan hapus dan tidak menggeser ID.
- Engine menjadi sumber tunggal aturan status, sinkronisasi identitas event, rekap, dan penanda.
- Identitas yang tampil pada sheet peristiwa diturunkan dari record Umat canonical, bukan salinan identitas lama.
- OCR hanya membantu ekstraksi; petugas tetap memutuskan.
- Data lisan/tidak lengkap tetap dapat disimpan dan tidak boleh diblokir hanya karena penanda.
- File ekspor wajib mempertahankan struktur template: sheet, tabel, rumus, dropdown, named ranges, style, drawing, chart, hidden LIST, dan pengaturan cetak.
- Gunakan patch OOXML terhadap template, bukan menulis ulang seluruh workbook dengan pustaka yang merusak elemen.
- Data pribadi tidak boleh keluar dalam bentuk terbaca ke layanan pihak ketiga tanpa persetujuan eksplisit.

**Catatan arsitektur penting:** `docs/plan.md` v1.3 menggambarkan IndexedDB/offline-first dan sinkron Git terenkripsi, sedangkan kondisi operasional yang diaudit pada November 2026 juga memiliki Neon dan Vercel. Jangan menghapus atau mengganti arsitektur yang sedang dipakai berdasarkan asumsi. Fase P0 harus memetakan jalur data aktif dan menetapkan arsitektur target dengan bukti source dan konfigurasi.

## 4. Ruang lingkup hasil akhir

### 4.1 Data master dan relasi
- Umat memiliki ID stabil dan relasi KK valid.
- KK memiliki anggota yang dapat ditelusuri.
- Validasi ID duplikat, FK yatim, relasi KK salah, dan kandidat duplikat.
- Perubahan identitas canonical tersinkron ke seluruh tampilan dan ekspor yang terkait.

### 4.2 Dokumen dan scan
Jenis arsip yang telah teridentifikasi dari nama folder: KK, KTP, Surat Baptis/Permandian, Surat Komuni, Surat Krisma, Surat Nikah Gereja, Surat Nikah Sipil, dan Surat Kematian pada sebagian KUB. Terdapat folder KUB 1–4 dan arsip RAR.

Registry dokumen harus mencatat:
- ID dokumen stabil, Umat ID, KK ID opsional, jenis dokumen, KUB/folder sumber;
- file asli, MIME, ukuran, waktu unggah;
- hasil OCR terpisah per field, confidence jika tersedia;
- sumber dan provenance, waktu ekstraksi, status verifikasi, aktor;
- status review: belum ditinjau, perlu konfirmasi, terverifikasi, ditolak;
- riwayat koreksi, persetujuan, dan pengaitan ulang.

Ekstraksi harus mengikuti isi dokumen yang benar-benar terlihat. Jangan menebak field yang tidak tercetak atau menyimpulkan tanggal dari nama file. File asli tidak dihapus saat hasil OCR ditolak.

### 4.3 OCR dan verifikasi manusia
- OCR lokal/offline menjadi default.
- Jangan mengirim scan identitas atau dokumen gerejawi ke LLM/cloud pihak ketiga secara default.
- Klasifikasi folder/nama/MIME/isi hanya saran.
- Matching mengutamakan ID valid. Jika tidak ada, nama, tanggal lahir, KK, dan KUB hanya membentuk kandidat.
- Kemiripan nama saja tidak cukup untuk auto-link.
- Setiap orang dalam KK harus diproses sebagai individu dan dikonfirmasi.
- OCR tidak boleh membuat fakta sakramental atau event tanpa persetujuan petugas.

### 4.4 Status Aktif/Nonaktif
Pisahkan dua lapis:
1. **Status peristiwa/kependudukan**: hasil peristiwa bertanggal (misalnya meninggal, mutasi keluar, pindah agama, pindah alamat, diterima masuk).
2. **Status administratif**: keputusan admin Aktif/Nonaktif, terpisah dari fakta historis.

Status administratif menyimpan alasan/kategori, tanggal efektif, waktu perubahan, aktor, nilai sebelumnya, dan riwayat. Nonaktif/reaktivasi tidak menghapus event, dokumen, relasi, atau histori.

Usulan aturan rekap: umat dihitung aktif bila status peristiwa masih memenuhi syarat aktif **dan** status administratif Aktif. Aturan akhir untuk kolom Status Excel harus ditetapkan setelah arti kolom template diverifikasi dari workbook biner.

### 4.5 Ekspor Excel seluruh sheet
- Seluruh sheet template yang relevan harus dipetakan dan diekspor.
- Sheet data, event, rekap, detail, dan dashboard harus memakai sumber canonical yang sama.
- Relasi Umat/KK dan relasi kedua pasangan perkawinan harus benar sesuai template.
- Sel rumus tidak ditimpa.
- Jangan menebak koordinat sel atau memperluas kolom template tanpa keputusan.
- Jangan memotong data bila melebihi kapasitas tabel; hentikan dengan laporan kapasitas yang jelas.
- Sebelum unduh, validasi jumlah record, ID, FK, status, dan rekap.
- Scan mentah tidak dimasukkan ke workbook statistik kecuali template memang menyediakan tempat.

---

## 5. Baseline terverifikasi per 20 November 2026

### 5.1 Database (read-only saat audit)
| Tabel | Jumlah |
|---|---:|
| umat | 314 |
| kk | 95 |
| peristiwa | 2.001 |
| lampiran | 0 |
| emergency_backups | 18 |
| audit_log | 2 |
| llm_keys | 0 |

Ringkasan field Umat: tidak ditemukan nilai kosong untuk nama, tanggal lahir, alamat, KUB, dan relasi KK; 9 record tidak memiliki NIK. Data ini adalah hasil pemeriksaan agregat, bukan audit manual setiap record.

Hitungan jenis event yang terbaca:
| Jenis | Record | Tanggal kosong |
|---|---:|---:|
| BAPTIS | 312 | 139 |
| KRISMA | 312 | 217 |
| KOMUNI_PERTAMA | 312 | 232 |
| PERKAWINAN_GEREJANI | 98 | 17 |
| KEMATIAN | 312 | 310 |
| PERMINYAKAN_SUCI | 312 | 312 |
| DITERIMA_MASUK | 82 | 82 |
| MUTASI | 82 | 82 |
| PINDAH_AGAMA | 82 | 82 |
| MUTASI_KELUAR | 14 | 0 |
| SEMINARI_BIARA | 82 | 82 |

Angka event di atas adalah jumlah record database, bukan pernyataan bahwa seluruh fakta historis telah diverifikasi. Record dengan tanggal kosong tidak boleh dihapus; tanggal hanya boleh dilengkapi dari bukti yang jelas dan disetujui.

### 5.2 Workbook audit yang diberikan
Dua workbook yang diperiksa memiliki 17 sheet yang sama:
`PETUNJUK`, `LIST`, `DATA KK`, `DATA UMAT`, `BAPTIS`, `DITERIMA MASUK`, `MUTASI`, `PINDAH AGAMA`, `KOMUNI PERTAMA`, `PERKAWINAN GEREJANI`, `PEMBUBARAN`, `PERMINYAKAN SUCI`, `KEMATIAN`, `SEMINARI BIARA`, `REKAP LINGKUNGAN`, `REKAP DETAIL`, `DASHBOARD`.

- Workbook ekspor berisi 95 KK dan 314 Umat; jumlah agregat cocok dengan database saat audit.
- Sheet event di workbook ekspor masih kosong untuk record event, meskipun database memiliki 2.001 record peristiwa.
- Workbook ekspor menampilkan kolom KUB tambahan pada DATA KK dan DATA UMAT dibanding template sumber yang diperiksa. Jangan mengubah struktur template lagi sebelum memutuskan pemetaan yang sesuai dan mengaudit workbook biner.
- Formula cache pada beberapa sel rekap/dashboard tampak tidak konsisten; workbook meminta full recalculation saat dibuka. Acceptance wajib menguji perhitungan ulang melalui Excel/LibreOffice.
- Kesamaan jumlah bukan bukti bahwa seluruh 314 identitas dan 95 KK sama satu per satu. Field-by-field comparison masih wajib.

### 5.3 Temuan source code saat audit
- `Ekspor.tsx` memanggil `patchTemplate` dengan Umat, KK, Settings; event tidak masuk ke jalur ekspor tersebut.
- `template-patcher.ts` menulis DATA UMAT, DATA KK, dan sebagian REKAP LINGKUNGAN/KUB; sheet event belum ditulis oleh jalur tersebut.
- Model saat itu masih menggunakan Peristiwa generik dan Lampiran generik; registry dokumen sakramental terstruktur belum ditemukan.
- OCR service yang diperiksa hanya menangani beberapa field KK.
- Status engine menurunkan status dari event; kontrol admin Aktif/Nonaktif belum ditemukan.
- Temuan ini adalah baseline source yang diaudit, bukan klaim tentang kondisi setelah commit implementasi baru.

### 5.4 Backup database
Snapshot Neon dibuat:
- Nama: `APPMI-live-db-backup-2026-11-20`
- ID: `snap-cold-leaf-a1hrmak9`
- Source branch: `production`
- Waktu: 20 November 2026, 09:45 UTC.

Snapshot ini adalah snapshot restorasi Neon, **bukan** dump database di GitHub. Permintaan backup ke GitHub tetap harus diselesaikan dengan metode aman, terenkripsi, dan terverifikasi. Jangan menyebut backup GitHub selesai sebelum artefak dan prosedur pemulihannya benar-benar diuji. Jangan mengunggah dump plaintext.

---

## 6. Peta fase implementasi dan acceptance — urutan kerja final

**Catatan pengendali:** urutan di bawah memprioritaskan kesiapan kerja petugas. OCR tidak menjadi dependency atau acceptance gate aplikasi. Status tiap fase harus diperbarui berdasarkan source, hasil tes, dan bukti aktual; jangan menganggap fase selesai hanya karena direncanakan.

| Fase | Ruang lingkup | Status |
|---|---|---|
| P0 | Stabilitas fondasi, arsitektur aktif, schema/ID/FK, migrasi, backup/restore | **Berjalan — perlu audit dan penutupan blocker** |
| P1 | Model data master/event, relasi Umat/KK/pasangan, status administratif dan histori | **Berjalan — perlu audit implementasi aktual** |
| P2 | Fitur operasional petugas: UI seluruh role, input/edit, review manual dokumen, approval, audit trail | **Prioritas utama — harus memungkinkan kerja manual tanpa OCR** |
| P3 | Ekspor workbook seluruh 17 sheet, manifest OOXML, formula/rekap dan kapasitas | **Blocker operasional sampai lulus** |
| P4 | Integrasi antarmodul, alur administrasi, pencarian, dashboard, impor/ekspor | **Blocker operasional sampai lulus** |
| P5 | Regression, security, concurrency, E2E, backup/restore dan UAT | **Acceptance wajib aplikasi** |
| P6 | Kesiapan operasional, dokumentasi, release candidate dan serah terima di branch pengembangan | **Tanpa merge/deployment/Production** |
| Tindak lanjut OCR | Ingest KUB 1–4, ekstraksi visual, pencocokan, proposal, antrean dan audit OCR oleh petugas | **Non-blocking; dapat berjalan paralel/setelah aplikasi siap** |

### P0 — Fondasi dan kontrak data
- Petakan jalur data aktif, penyimpanan, API, Neon/Vercel, dan offline persistence berdasarkan source/config aktual.
- Audit schema, stable ID, foreign key, indeks, constraint, dan migrasi.
- Hasilkan manifest workbook authoritative: 17 sheet, header, tabel, formula, validation, named ranges, drawing/chart, hidden sheet, print areas, kapasitas dan relasi.
- Verifikasi branch Development yang ditetapkan dan guarded migration runner.
- Buat/validasi backup dan uji restore di lingkungan non-production.
- Tegakkan DB-wins: workbook/OCR tidak menimpa data canonical yang telah terisi.

**Exit criteria P0:** arsitektur dan kontrak data terdokumentasi; migrasi aman; ID/FK baseline terukur; backup/restore terbukti; tidak ada asumsi koordinat workbook. P0 tidak mensyaratkan OCR massal.

### P1 — Model data master, event dan status
- Definisikan model typed untuk setiap jenis event yang dibutuhkan sheet.
- Validasi FK Umat/KK; perkawinan mengaitkan kedua pasangan.
- Pisahkan status peristiwa dan status administratif.
- Status admin menyimpan alasan, tanggal efektif, aktor, nilai sebelumnya, dan histori.
- Uji perubahan status, undo/reaktivasi, histori, serta sinkronisasi ke tampilan dan ekspor.

**Exit criteria P1:** schema/migrasi aman; tipe event dan relasi tervalidasi; tes status/reaktivasi lulus; data historis tidak hilang.

### P2 — Workflow operasional petugas dan audit manual
- Selesaikan UI dan hak akses seluruh role.
- Pastikan petugas dapat melihat, mencari, membuat, mengedit, memeriksa, dan menyimpan data master serta event.
- Sediakan workflow review dokumen manual: membuka dokumen sumber, menghubungkan ke Umat, mengoreksi metadata, menyetujui/menolak, menandai konflik, dan melihat riwayat.
- Review manual harus berfungsi walaupun OCR kosong, gagal, belum diproses, atau antreannya belum lengkap.
- Penanda data tidak lengkap tidak boleh menghalangi penyimpanan yang sah.
- Pastikan mutasi penting tercatat di audit trail.

**Exit criteria P2:** petugas dapat menjalankan alur kerja manual dari awal hingga akhir dengan fixture/data uji yang disetujui, tanpa ketergantungan OCR.

### P3 — Ekspor workbook penuh
- Gunakan manifest workbook, bukan koordinat tebakan.
- Isi seluruh 17 sheet sesuai template dan data canonical.
- Pastikan seluruh jenis event, relasi Umat/KK/pasangan, rekap, dan dashboard terpetakan.
- Pertahankan formula, tabel, dropdown, named ranges, drawing/chart, hidden LIST, dan print setup.
- Recalculate workbook dengan Excel/LibreOffice dan bandingkan hasilnya dengan engine.
- Uji batas kapasitas; jangan pernah truncate data.
- Sediakan pesan kesalahan yang jelas bila ekspor tidak valid.

**Exit criteria P3:** 17 sheet lolos pemeriksaan struktur dan isi; workbook terbuka tanpa repair; formula/rekap sesuai; tidak ada orphan atau pemotongan data tersembunyi.

### P4 — Integrasi dan kesiapan alur pengguna
- Integrasikan data master, event, KK, dokumen, review manual, status administratif, dashboard, pencarian, impor, dan ekspor.
- Uji seluruh alur lintas modul dan role.
- Pastikan data yang disimpan tampil kembali secara konsisten setelah reload.
- Pastikan aksesibilitas, responsif dasar, error handling, dan empty state.
- Pastikan antrean OCR, bila tersedia, hanya menambah tindak lanjut dan tidak menghalangi alur manual.

**Exit criteria P4:** seluruh alur operasional inti petugas terintegrasi dan dapat dijalankan end-to-end tanpa OCR.

### P5 — Full regression, security, backup/restore dan UAT
- Jalankan unit, integration, migration, API, UI, E2E dan regression.
- Uji role/authorization, session/CSRF, secret handling, data exposure, CORS, logging, concurrency, idempotency, dan audit immutability.
- Uji konflik DB vs dokumen/OCR dan bukti bahwa data canonical tidak tertimpa.
- Uji ekspor seluruh 17 sheet, formula, relasi, kapasitas, dan cetak.
- Uji backup/restore database dan metadata/dokumen di Development/non-production.
- Jalankan UAT alur manual petugas.
- Jalankan CI sampai selesai pada satu HEAD final; run yang dibatalkan bukan PASS atau FAIL.
- Perbaiki temuan regresi dan ulangi tes yang terdampak.

**Exit criteria P5:** seluruh tes wajib pada scope aplikasi lulus; tidak ada blocker kritis/tinggi operasional; backup/restore terbukti; alur manual lulus UAT. OCR massal dan penutupan gap OCR bukan exit criteria P5.

### P6 — Kesiapan operasional dan serah terima
- Buat release candidate pada branch pengembangan.
- Review diff, commit, migrasi, konfigurasi, dan dokumentasi.
- Siapkan panduan operasional petugas dan admin.
- Catat keterbatasan yang benar-benar tersisa secara eksplisit.
- Verifikasi health check, login, read/write sesuai izin, workflow manual, ekspor, backup, dan log.
- Merge/deploy/Production tetap menunggu otorisasi eksplisit; tidak dilakukan dalam rencana ini.

**Exit criteria P6:** aplikasi siap dipakai petugas pada lingkungan yang disetujui, dokumentasi dan prosedur pemulihan tersedia, dan seluruh acceptance aplikasi didukung bukti. Tidak mensyaratkan OCR KUB 1–4 selesai.

### Tindak lanjut OCR — non-blocking
- Teruskan inventaris dan ingest dokumen KUB 1–4 serta ekstraksi arsip.
- Masukkan hasil OCR, kandidat match, dan proposal event ke antrean review di aplikasi.
- Tampilkan file sumber, hasil ekstraksi, provenance, dan confidence bila tersedia.
- Petugas memeriksa, memperbaiki, mengaitkan, menyetujui, menolak, atau menandai konflik melalui aplikasi.
- Hasil OCR yang belum ditinjau tetap non-canonical. Jangan overwrite data yang sudah terisi; konflik menjadi NEEDS_CONFIRMATION.
- Catat progres, coverage, dan gap OCR sebagai laporan tindak lanjut terpisah, bukan blocker aplikasi.

---

## 7. Acceptance checklist final

### A. Kesiapan kerja petugas — wajib untuk final acceptance aplikasi
- [ ] Petugas dapat login dan hanya mengakses fungsi sesuai role.
- [ ] Petugas dapat mencari, melihat, membuat, mengedit, dan menyimpan data Umat/KK/event.
- [ ] Petugas dapat membuka dan memeriksa dokumen sumber secara manual.
- [ ] Petugas dapat mengoreksi, menyetujui, menolak, mengaitkan, dan menandai konflik melalui aplikasi.
- [ ] Alur manual tetap berjalan ketika OCR belum tersedia atau gagal.
- [ ] Audit trail mencatat aktor, waktu, perubahan, dan keputusan.
- [ ] Status aktif/nonaktif dan reaktivasi mempertahankan histori.
- [ ] Data tersimpan tetap konsisten setelah reload dan antar-modul.

### B. Integritas data dan keamanan — wajib untuk final acceptance aplikasi
- [ ] Database existing tidak tertimpa oleh workbook atau OCR.
- [ ] Field kosong hanya diisi berdasarkan bukti dan keputusan petugas.
- [ ] Konflik nilai masuk antrean Perlu konfirmasi.
- [ ] ID Umat/KK stabil dan unik; tidak ada FK yatim tersembunyi.
- [ ] Histori event/dokumen tidak hilang karena deaktivasi.
- [ ] Hak akses, autentikasi, session, CSRF, dan secret handling lulus pemeriksaan.
- [ ] Audit trail immutable dan mutasi sensitif atomik/idempotent.

### C. Excel dan ekspor — wajib untuk final acceptance aplikasi
- [ ] Semua 17 sheet tercakup dalam manifest.
- [ ] Seluruh tipe event, relasi dan FK konsisten.
- [ ] Tidak ada pemotongan data.
- [ ] Formula, tabel, dropdown, drawing, chart, hidden LIST dan print setup dipertahankan.
- [ ] Workbook recalculated dan cocok dengan rekap aplikasi.
- [ ] Workbook terbuka di Excel tanpa repair warning.

### D. Regression, backup dan operasional — wajib untuk final acceptance aplikasi
- [ ] Seluruh tes wajib lulus pada HEAD final.
- [ ] CI selesai sukses pada SHA yang sama dengan acceptance.
- [ ] E2E alur manual petugas lulus.
- [ ] Backup database dan metadata/dokumen dapat dipulihkan; restore diuji.
- [ ] Tidak ada blocker kritis/tinggi yang menghalangi operasional.
- [ ] UAT workflow manual diselesaikan.
- [ ] Dokumentasi operasional, known limitations, dan prosedur pemulihan tersedia.
- [ ] Production hanya berubah setelah otorisasi eksplisit.

### E. OCR — acceptance fitur terpisah, bukan blocker aplikasi
- [ ] Dokumen sumber terdaftar dan dapat dibuka.
- [ ] Hasil OCR/proposal menyimpan provenance dan confidence bila tersedia.
- [ ] Matching ambigu membutuhkan konfirmasi manusia.
- [ ] Tidak ada promosi canonical otomatis yang melanggar DB-wins.
- [ ] Petugas dapat meninjau dan memutuskan proposal OCR melalui aplikasi.
- [ ] Coverage dan gap KUB 1–4 dilaporkan sebagai tindak lanjut.
- **Status OCR tidak mempengaruhi kelulusan acceptance aplikasi selama workflow manual dan review dokumen tetap berfungsi.**

---

## 8. Log versi dan progres fase

### v1.0 — 20 November 2026
**Perubahan:** konsolidasi keputusan operasional, sumber kebenaran data, spesifikasi data master/dokumen/OCR/status, full export Excel, baseline audit database/workbook/source, snapshot Neon, peta fase, dan acceptance checklist menjadi satu referensi.

**Bukti awal:**
- Branch kerja: `develop/production-readiness`.
- Dokumen ini menjadi sumber acuan tunggal.
- Snapshot Neon: `snap-cold-leaf-a1hrmak9` (snapshot Neon; bukan GitHub dump).
- Database belum diubah oleh pekerjaan audit yang dicatat di versi ini.
- Fitur registry dokumen/OCR gerejawi, status admin, dan full event-sheet export belum dinyatakan selesai.
- Workbook event export masih kosong pada baseline; implementasi dan tes P0–P5 masih harus dilakukan.

**Commit awal dokumen kanonis:** `4719ecea59f7c09803f88d1d4d82a053bca83500`. Setelah pembaruan fase berikutnya, SHA commit pembaruan dicatat pada entri versi terkait.


### v1.1 — 20 November 2026 — P0 dimulai: baseline GitHub dan Neon diverifikasi

**Status fase:** P0 Berjalan (belum lulus).

**GitHub dan branch kerja**
- Repository `saintmi/APPMI` terverifikasi dapat dibaca/ditulis; visibilitas Public diterima sebagai keputusan pemilik.
- Default branch `main` tetap pada baseline `94712737379569380cc5699f98b0866dab20ae33`.
- Branch kerja `develop/production-readiness` berada pada commit dokumen kanonis `e61e6690af9ab05551fdcf969b67f7b8b907e02c`.
- Branch `backup/main-2026-11-20` tersedia pada baseline main yang sama.
- Tree branch pengembangan yang diperiksa berisi 993 file; 812 file berupa scan/arsip gambar, PDF, RAR, ZIP, atau workbook, dengan total ukuran sekitar 1.186 GB. Audit ini menghitung metadata tree saja; isi scan tidak dibuka.
- Repo berisi berkas identitas pribadi dan dokumen scan. Pengamanan data tetap diterapkan tanpa menjadikan status Public sebagai blocker. Tidak ada scan yang diubah atau dihapus pada fase ini.

**Neon — verifikasi read-only**
- Project: `tiny-band-97639755` (APPMI), PostgreSQL 18.
- Production branch: `br-quiet-tooth-a1qh85gb`.
- Snapshot tersedia: `snap-cold-leaf-a1hrmak9`, nama `APPMI-live-db-backup-2026-11-20`.
- Database aktif bernama `neondb` (bukan `cadas`).
- Jumlah record saat query read-only: Umat 314; KK 95; Peristiwa 2.001; Lampiran 0; Audit Log 2; Emergency Backups 18; LLM Keys 0; App Users 0; User Sessions 0; Storage Objects 0.
- Pemeriksaan integritas: 0 Umat tanpa ID/ID kosong; 0 KK tanpa ID/ID kosong; 0 relasi Umat→KK yatim; 0 Peristiwa→Umat yatim; 9 Umat tanpa NIK; 1.555 Peristiwa tanpa tanggal.
- Katalog database: 17 tabel public, 150 kolom, 5 foreign-key constraints, 0 trigger, dan 0 routine pada schema public. Jenis peristiwa yang ditemukan: BAPTIS 312; DITERIMA MASUK 82; KEMATIAN 312; KOMUNI PERTAMA 312; KRISMA 312; MUTASI 82; MUTASI_KELUAR 14; PERKAWINAN GEREJANI 98; PERMINYAKAN SUCI 312; PINDAH AGAMA 82; PINDAH ALAMAT 1; SEMINARI BIARA 82.
- Branch Neon dev telah siap (`current_state=ready`) dan hasil cek awal menunjukkan jumlah Umat 314, KK 95, Peristiwa 2.001 sama dengan Production pada saat branch dibuat. Pengujian berikutnya harus tetap dilakukan di branch ini.
- Temuan tanggal kosong tidak berarti record salah dan tidak menjadi alasan penghapusan. Tanggal hanya dapat dilengkapi dengan bukti yang sah dan review.
- Neon saat audit awal hanya memiliki branch `production` dan `fix-audit-log-id`. Untuk mengisolasi pengujian, dibuat branch baru `appmi-development-2026-11-20` dengan ID `br-billowing-cherry-a11u5dsk`, parent Production pada LSN `0/3E26BE70`. Branch baru ini dibuat dari snapshot data Production saat pembuatan; semua tes/migrasi selanjutnya diarahkan ke branch ini, bukan Production.
- Query yang dijalankan hanya SELECT/catalog inspection. Tidak ada data Production yang diubah.

**Temuan source yang ditegaskan kembali**
- Jalur ekspor saat ini belum memasukkan event ke workbook; pemanggilan `patchTemplate` hanya menerima Umat, KK, dan Settings.
- `api/state.js` menggunakan pola snapshot penuh; audit baseline statis mencatat risiko penggantian data/audit saat PUT bersamaan. Belum diperbaiki pada versi ini.
- `api/_lib/db.js` menjalankan DDL `ensureSchema` pada jalur request; pemisahan migrasi berversi masih diperlukan.
- Audit statis menemukan fallback credential/secret di source dan alur API LLM yang mengirim nilai kolom `key_encrypted` ke client serta menyimpan nilai dari request secara langsung. Ini temuan source, bukan bukti bahwa fallback aktif di Production.
- Build, lint, unit, integration, E2E, dan runtime test belum dijalankan dalam lingkungan build proyek pada versi ini.

**Bukti/commit pembaruan P0 v1.1:** `6cc0035c301ad4fe66d06096e3555e844f85375f`. Pembaruan verifikasi katalog dan branch dev: `fd92fe44fd362d1b0698b4662e66ec3dab82decb`.

**Pekerjaan P0 yang masih terbuka**
1. Dapatkan binary template pada lingkungan eksekusi dan hasilkan manifest authoritative 17 sheet (header, tables, formulas, validations, named ranges, drawings/charts, print areas, capacity).
2. Audit schema lengkap, index, FK, constraint, trigger, dan migrasi pada Neon dev branch.
3. Verifikasi prosedur restore snapshot ke branch non-production dan dokumentasikan hasilnya.
4. Siapkan instalasi dependency di lingkungan repo lalu jalankan build, lint, dan test suite baseline.
5. Audit environment mapping Vercel Preview vs Production tanpa menampilkan nilai secret; pastikan Preview menunjuk Neon dev.
6. Lengkapi P0 security review statis dan tetapkan urutan patch tanpa mengubah Production.

### Template catatan untuk setiap pembaruan fase
Untuk setiap versi berikutnya, tambahkan:
- Versi dan tanggal;
- Fase yang berubah dan status sebelum/sesudah;
- daftar file/fitur yang berubah;
- migrasi database dan dampaknya (jika ada);
- commit SHA;
- perintah tes dan hasil PASS/FAIL;
- hasil audit/acceptance yang dapat diverifikasi;
- risiko/known limitations;
- pekerjaan tersisa dan fase berikutnya.

---

## 9. Referensi historis yang telah dikonsolidasikan

Dokumen berikut bukan lagi referensi kerja terpisah:
- `docs/PROJECT-OPERATING-DECISIONS.md` — keputusan Public sementara, keamanan, DB-wins, protokol kerja.
- `docs/APP-MASTER-DATA-AND-EXCEL-ACCEPTANCE.md` — kebutuhan master data, registry dokumen, OCR, status admin, full export.
- `docs/APP-EXCEL-EXPORT-STATUS-AND-RELATIONS-ADDENDUM.md` — detail status dua lapis, relasi canonical dan rangkaian uji ekspor.
- `docs/plan.md` v1.3 — rancangan awal dan konteks historis.

Seluruh pekerjaan berikutnya harus memperbarui dokumen kanonis ini. Dokumen lama hanya dipertahankan sebagai arsip agar jejak keputusan tidak hilang; jangan membuat atau mengelola salinan spesifikasi paralel baru.


### v1.2 — 20 November 2026 — Audit binary workbook dan pemetaan Vercel Preview

**Status fase:** P0 Berjalan (belum lulus).

**Audit binary workbook — dua file diperiksa langsung**
- Form Statistik Umat (1).xlsx dipakai sebagai template pembanding dan Statistik_Umat_Kasri_2026-11-20.xlsx sebagai workbook ekspor/audit.
- Keduanya memiliki 17 sheet yang sama dan urutan sama; sheet LIST tersembunyi.
- Kedua workbook memiliki 13 Excel Tables, 8.414 formula, 15 data validations, 21 merged ranges, 1 chart, 0 image, 0 defined name, dan 0 external link.
- Keduanya mengaktifkan fullCalcOnLoad=True; formula cache/recalculation tetap harus diuji dengan Excel atau LibreOffice sebelum acceptance.
- Template DATA KK memiliki 11 kolom (A1:K501); workbook ekspor memiliki 12 kolom (A1:L501) dengan kolom tambahan KUB.
- Template DATA UMAT memiliki 26 kolom (A1:Z2001); workbook ekspor memiliki 27 kolom (A1:AA2001) dengan kolom tambahan KUB.
- Template memiliki kapasitas 500 baris data KK dan 2.000 baris data Umat; sebagian besar sheet event memiliki tabel hingga 1.000 baris data. KOMUNI PERTAMA dan PERMINYAKAN SUCI memiliki dimensi aktual 220 baris, tetapi tabel terdefinisi sampai baris 1001; perlu diperiksa lebih lanjut apakah ini disengaja/terformat parsial.
- Sheet event yang memiliki tabel: BAPTIS, DITERIMA MASUK, MUTASI, PINDAH AGAMA, KOMUNI PERTAMA, PERKAWINAN GEREJANI, PEMBUBARAN, PERMINYAKAN SUCI, KEMATIAN, dan SEMINARI BIARA. Pemetaan kolom harus mengikuti header eksplisit masing-masing sheet.
- Validasi dropdown merujuk ke sheet LIST. DATA UMAT memiliki beberapa validasi yang cakupannya hanya sel baris 2 (B2 dan H2), bukan seluruh rentang; perlu dikonfirmasi apakah cacat template atau desain yang disengaja.
- REKAP LINGKUNGAN memiliki 19 kolom, tabel A4:S104, dan formula rekap; REKAP DETAIL memiliki 49 formula; DASHBOARD memiliki 48 formula dan 1 chart.
- Tidak ditemukan named range, gambar, atau external workbook link. Print area dan print-title tidak didefinisikan pada workbook yang diperiksa.
- Audit ini membaca struktur workbook, bukan memvalidasi seluruh nilai personal satu per satu. Workbook ekspor tetap hanya bukti audit, bukan sumber impor/overwrite database.

**Vercel environment mapping — metadata tanpa membuka nilai secret**
- Project appmi terhubung ke repo saintmi/APPMI; deployment terbaru yang ditemukan berasal dari branch develop/production-readiness, commit 9472759e9d6fae4a38a61ceefef26e228f830e3d, status READY.
- Daftar environment berisi 55 variabel. Sebanyak 50 variabel hanya ditargetkan ke Production; 5 variabel konfigurasi S3/AWS ditargetkan ke Preview dan Production.
- Tidak ditemukan variabel Preview untuk DATABASE_URL, VITE_USE_NEON, AUTH_SECRET, APP_USERNAME, atau APP_PASSWORD. Pemeriksaan branch-specific Preview juga tidak mengembalikan variabel.
- Dengan demikian, belum ada bukti bahwa Preview telah dikonfigurasi untuk memakai Neon Development. Deployment READY bukan bukti konfigurasi database Preview aman/benar.
- Tidak ada perubahan environment variable yang dilakukan. Nilai secret tidak dibaca atau dicetak.
- Folder workflow GitHub Actions pada path .github/workflows tidak ditemukan melalui endpoint direktori yang diperiksa; status CI belum dapat dinyatakan. Perlu verifikasi ulang melalui tree repo sebelum menyimpulkan tidak ada workflow.

**Neon Development**
- Branch appmi-development-2026-11-20 (br-billowing-cherry-a11u5dsk) terverifikasi ready, bukan default, parent Production, dan berisi schema public dengan tabel APPMI termasuk umat, kk, peristiwa, lampiran, audit_log, dan emergency_backups.
- Pemeriksaan ini bersifat katalog/read-only; belum menjalankan migrasi atau menulis data.

**Bukti/commit pembaruan v1.2:** `eb216c6d7262da3877561e485293ce67b0892bcd` (pembaruan audit binary workbook dan Vercel Preview).

**Risiko dan pekerjaan P0 tersisa**
1. Siapkan konfigurasi Preview yang terisolasi ke Neon Development (DATABASE_URL dan secret non-production) setelah endpoint/credential dev diperoleh melalui jalur aman. Jangan menyalin secret Production ke Preview.
2. Jalankan build, lint, unit/integration baseline di runner yang dapat mengakses repo; deployment READY bukan pengganti test suite.
3. Verifikasi restore snapshot ke branch non-production, bukan hanya keberadaan snapshot.
4. Cocokkan seluruh struktur template dengan implementasi exporter dan audit kapasitas/formula secara rinci; perbaiki cakupan validasi B2/H2 hanya setelah kontrak template dipastikan.
5. Lengkapi audit schema/index/constraint dan review security sebelum implementasi P1.


### v1.6 — 20 November 2026 — Revisi keamanan build dan rekonsiliasi status

**Status fase:** P0 Berjalan (belum lulus); P1–P5 belum dinyatakan selesai.

**Perubahan source pada branch kerja**
- Commit `d2c053731aeb2213e79b8c08d08839dd0157faba` menghapus pembacaan `.env` untuk `GOOGLE_API_KEY_*` dan penginjeksian nilai tersebut melalui konfigurasi `define` Vite ke bundle browser.
- Perubahan ini menutup satu jalur kebocoran secret saat build. Ini **belum** menyelesaikan arsitektur LLM: audit source masih menunjukkan browser memanggil Gemini secara langsung dan endpoint `/api/llm` mengembalikan nilai kolom `key_encrypted` ke client. Jalur tersebut tetap blocker dan harus dipindahkan ke server dengan enkripsi yang benar sebelum LLM dinyatakan aman.
- Hardening autentikasi pada commit `d8406958fb07c1aff552dc6acf585dbee29ffbbb` sudah memiliki deployment Vercel READY. Ini bukti build/deployment, bukan runtime acceptance login.
- CI workflow `.github/workflows/ci.yml` ada pada branch kerja. Pemeriksaan workflow-run yang tersedia kosong; endpoint pemeriksaan yang digunakan hanya mengembalikan run pemicu pull request. Karena itu status Actions (termasuk push runs dan izin Actions) masih **belum terverifikasi**, bukan bukti Actions dinonaktifkan.

**Bukti build Vercel**
- Deployment commit kanonis `79cc9e3b13f4d9427b5cdcfcbf5994b9e6ff1a07` berstatus READY; log memperlihatkan `npm run build` selesai, TypeScript/Vite/PWA menghasilkan artefak.
- Peringatan build: bundle JS utama 582.40 kB (>500 kB) dan dynamic import `src/state/persistence.ts` tidak menghasilkan chunk terpisah karena juga diimpor statis.
- Deployment commit workflow `b577cf8ba73a90dbdb1240ea2252ee1e6e541868` berstatus CANCELED; tidak tersedia build event untuk deployment tersebut. Ini bukan hasil test CI.
- Belum ada bukti terverifikasi untuk `npm run lint`, `npm test`, login runtime, atau integration/E2E suite.

**Rekonsiliasi versi dokumen**
- Isi file kanonis sebelum pembaruan ini ternyata masih menampilkan versi 1.2 di header, meskipun catatan percakapan sebelumnya menyebut v1.5. Header dan log versi kini diperbarui secara eksplisit; nomor versi sebelumnya tidak dianggap sah tanpa bukti konten file.

**Blocker yang tetap terbuka**
1. LLM: hapus seluruh pengiriman API key ke browser; enkripsi server-side dengan secret non-production terpisah; proxy generate server-side; uji redaction dan akses.
2. Persistensi snapshot penuh, concurrency, dan perlindungan audit log.
3. Pemisahan DDL request-time menjadi migrasi berversi.
4. Preview harus memakai Neon Development dan role least-privilege; environment secrets belum dikonfigurasi/diuji.
5. Jalankan CI build/lint/test dan runtime tests; status Actions belum dapat dipastikan dari hasil run yang tersedia.
6. Implementasi typed event/document/OCR, dual-layer status, dan ekspor seluruh sheet Excel.
7. Restore snapshot masih belum diuji.

**Batas keamanan:** tidak ada perubahan pada `main`, Production deployment, atau Production DB. Tidak ada secret atau data pribadi yang ditambahkan ke repository.


---

## 20. Pembaruan eksekusi 20 November 2026 — v1.7

### 20.1 Keputusan fitur LLM

Pemilik memutuskan fitur LLM/Gemini **dinonaktifkan sementara** karena belum dibutuhkan. Untuk mengurangi risiko dan mempercepat revisi:
- Hapus tautan LLM dari navigasi aplikasi.
- Route lama `#/llm` tidak lagi membuka layar LLM dan diarahkan ke Beranda.
- API `/api/llm` mengembalikan HTTP 410 dan tidak mengakses database atau provider.
- Tidak ada konfigurasi `LLM_ENCRYPTION_KEY` yang perlu dipasang selama fitur tetap mati.
- Kode pendukung LLM boleh tetap berada di repository sebagai kode nonaktif; tidak boleh dipanggil dari alur frontend aktif.
- Pengaktifan kembali memerlukan keputusan pemilik dan audit safety terpisah.

### 20.2 Migrasi skema Development

- Migrasi `0001_runtime_schema_reconciliation` ditambahkan di `db/migrations/` dan runner `scripts/db-migrate.js` dibatasi ke target Development serta branch Neon `br-billowing-cherry-a11u5dsk`.
- Perubahan yang diterapkan bersifat aditif: kolom `settings` yang hilang dari baseline repo dan tabel pendukung aplikasi ditambahkan dengan `IF NOT EXISTS`; tidak ada operasi penghapusan atau pengubahan isi data umat.
- Tabel ledger `schema_migrations` dibuat dan penanda versi dicatat. Checksum akan diadopsi runner pada eksekusi selanjutnya.
- Pemeriksaan pasca-migrasi: Umat 314, KK 95, Peristiwa 2.001, audit_log 2, emergency_backups 18. Tidak ada perubahan jumlah data dibanding audit sebelum migrasi.
- Pemindahan penuh DDL dari `ensureSchema()` di jalur request masih menjadi pekerjaan tersisa; migrasi ini belum menyelesaikan seluruh runtime-DDL debt.

### 20.3 Backtest dan status bukti

- Run `44727918948` pada commit `8e643b7` berhasil: build, lint, dan tes lulus; 74 passed, 19 skipped. Skipped terutama mencakup fixture workbook/scan privat yang tidak tersedia di CI.
- Run berikutnya `44734348868` pada commit `4e7f7e1` belum memiliki kesimpulan final ketika pembaruan ini dibuat. Run tersebut tidak boleh diklaim lulus.
- Perubahan setelah commit itu memicu run baru; hanya hasil run pada commit terbaru yang dapat menjadi bukti acceptance branch saat ini.

### 20.4 File dan commit

- Migrasi/runner: `db/migrations/0001_runtime_schema_reconciliation.sql`, `scripts/db-migrate.js`, dan script `db:migrate` di `package.json`.
- LLM hardening yang kini nonaktif: `api/llm.js`, `api/_lib/llm-crypto.js`, `src/llm/client.ts`, `src/llm/store.ts`, `src/llm/types.ts`, `src/ui/screens/LLM.tsx`, serta tes enkripsi.
- Branch kerja tetap `develop/production-readiness`; Production, `main`, dan deployment Production tidak disentuh.
- Status penerimaan: **berjalan, bukan final**. Lanjutkan ke audit/revisi fitur inti aplikasi dan backtest tanpa menunggu konfigurasi LLM.

### 20.5 Risiko terbuka

1. Jalur runtime `ensureSchema()` masih melakukan DDL pada request dan perlu diganti dengan preflight/migration gate.
2. Migrasi belum mempunyai checksum final yang diverifikasi oleh runner di Development.
3. CI run terbaru belum final; tes dengan fixtures privat tetap memerlukan data sintetis atau pemeriksaan terpisah.
4. Snapshot Production belum diuji restore. Tidak ada perubahan Production selama fase ini.


### v1.8 — 20 November 2026 — Penguatan batas persistensi snapshot

**Ruang lingkup revisi satu langkah**
- Memperketat `validateSnapshot()` pada `api/state.js`: seluruh elemen collection harus berupa objek sebelum properti dibaca atau SQL disusun.
- Memvalidasi bentuk array lampiran, objek lampiran, ID lampiran nonkosong dan unik lintas Umat/KK, serta metadata nama/tipe lampiran.
- Penolakan dilakukan sebelum transaksi yang berisi operasi DELETE/INSERT; payload malformed tidak boleh memulai transaksi.
- Menambahkan regresi pada `tests/api-state.test.ts` untuk record null/primitif dan lampiran malformed/duplikat.
- Mekanisme If-Match/CAS, transaksi snapshot, dan audit append-only tetap dipertahankan; audit_log tidak dihapus oleh snapshot.

**Batas yang sengaja tidak diubah**
- Tidak ada migrasi atau penulisan database pada langkah ini.
- `ensureSchema()` masih dipanggil pada request; pemindahannya ditunda sampai target Preview dapat dipastikan terisolasi dari Production.
- Konflik 409 masih menghentikan autosave dan menyimpan salinan lokal/darurat; alur rekonsiliasi/merge manual belum dibuat, sehingga konflik tidak dianggap terselesaikan otomatis.
- Tes dengan workbook/scan privat tetap membutuhkan fixture yang tidak tersedia di CI.

**Status bukti**
- Source, regresi, dan catatan kanonis diperbarui pada commit revisi v1.8.
- Hasil CI untuk commit ini harus dilihat dari run GitHub Actions yang tepat; build/lint tidak disamakan dengan seluruh acceptance aplikasi.
- `main`, Production DB, dan deployment Production tidak disentuh.


### v1.9 — 20 November 2026 — CI v1.8 selesai dan terverifikasi

**Status tahap 1:** LULUS untuk quality gates CI pada commit v1.8. Ini bukan final acceptance aplikasi atau penutupan P0.

**Commit dan run yang diverifikasi**
- Branch: `develop/production-readiness`.
- Commit yang diuji: `a054abb5269701069ff3c4b2a98f716ffe2ea9ea` — `fix(persistence): validate snapshot records and attachments`.
- GitHub Actions run: [44736405211](https://github.com/saintmi/APPMI/actions/runs/44736405211).
- Status run: `completed`; conclusion: `success`.
- Job `quality`: seluruh langkah selesai dengan `success`.

**Hasil quality gates**
- Node.js: 22.23.5; npm 10.9.9.
- `npm ci`: selesai.
- `npm run build`: lulus (TypeScript dan Vite production build).
- `npm run lint`: lulus.
- `npm test -- --reporter=verbose`: lulus.
- Vitest: **12 test files passed, 2 skipped**; **82 tests passed, 19 skipped, 0 failed** (total terhitung 101).
- Tes `tests/api-state.test.ts` mencakup snapshot valid, penolakan payload parsial, duplikasi ID, relasi yatim, record null/primitif, lampiran malformed/duplikat, batas collection, audit append-only, stale revision, dan If-Match wajib.
- Tes `tests/llm-disabled.test.ts` lulus: route lama diarahkan ke Beranda dan API mengembalikan HTTP 410 tanpa autentikasi/database.
- Dua file tes yang skipped dan 19 tes skipped tetap merupakan batas cakupan CI; fixture privat workbook/scan tidak tersedia di runner. Karena itu hasil ini bukan bukti backtest fixture privat atau runtime/production acceptance.

**Peringatan/risiko yang tercatat, bukan kegagalan gate**
- `npm ci` melaporkan 16 kerentanan dependency (1 low, 13 moderate, 2 high). Belum dilakukan `npm audit fix --force`; perlu triase terpisah agar versi dependency tidak berubah secara destruktif.
- Build memberi peringatan bundle JavaScript utama sekitar 575.75 kB, ineffective dynamic import untuk `src/state/persistence.ts`, dan peringatan deprecation Node/Actions. Tidak menyebabkan CI gagal.
- Test suite berjalan sekitar 379.64 detik; seluruh test yang dieksekusi lulus.

**Dampak dan batas perubahan**
- Tahap ini hanya memverifikasi commit v1.8; tidak ada source runtime atau data database yang diubah.
- Tidak ada migrasi/penulisan Development DB dalam tahap CI ini.
- `main`, Production deployment, dan Production DB tidak disentuh.
- P0 tetap **Berjalan**, karena Preview isolation, pemindahan request-time DDL, uji restore, dan beberapa verifikasi arsitektur/operasional belum selesai. P1–P6 tetap mengikuti status pada peta fase.
- Tahap berikutnya sesuai urutan kerja adalah tahap 2: pemulihan konflik persistensi 409 yang mempertahankan snapshot lokal dan server secara terpisah tanpa auto-merge/overwrite.

**Commit pembaruan dokumen v1.9:** dicatat setelah commit dokumen ini dibuat dan didorong ke branch kerja.


### v1.11 — 20 November 2026 — Optimasi regresi ekspor dan triase dependency

**Status:** revisi CI/tes diterapkan; menunggu hasil workflow pada commit terbaru.

**Perubahan**
- `tests/export.test.ts`: empat pemeriksaan yang membaca hasil ekspor standar identik kini berbagi satu workbook hasil `patchTemplate` melalui `beforeAll`. Pemeriksaan ekspor kosong, pemetaan ID khusus, dan relasi KK tetap memakai skenario masing-masing. Tujuannya mengurangi pemrosesan ZIP/OOXML berulang tanpa mengurangi assertion.
- `.github/workflows/ci.yml`: menambahkan langkah audit dependency non-blocking yang menjalankan `npm audit --json` dan mencetak ringkasan jumlah kerentanan serta paket, severity, direct/transitive, rentang versi, dan ketersediaan perbaikan. Audit tidak mengubah lockfile dan tidak menjalankan `npm audit fix`.
- Tidak ada upgrade dependency pada tahap ini. Perbaikan hanya boleh dipilih setelah advisori dan jalur dependency diperiksa; hindari upgrade mayor/force yang berisiko.

**Bukti**
- Perubahan tes: commit `dab8f1c24b016ee61e37ed2411876c104cf8cb45`, kemudian penyempurnaan fixture bersama pada `4e189d4ea1f2d98fc79442eb655f6d2936f96c23`.
- Penambahan laporan audit di CI: commit `b5d355be8c9f29ca56f1108d6245a211e8ff6599`.
- CI untuk commit terakhir belum diverifikasi pada saat catatan ini ditulis. Angka 82 passed / 19 skipped pada run sebelumnya hanya baseline sebelum optimasi.

**Batas**
- Pengurangan waktu tes harus dibuktikan dari durasi run CI terbaru; belum boleh diklaim sebelum workflow selesai.
- Rincian 16 kerentanan sebelumnya belum tersedia secara per-paket. Langkah audit baru akan menyediakan rincian yang diperlukan untuk menentukan patch aman.
- Dua file tes dan 19 tes yang skipped pada run sebelumnya tetap menjadi batas cakupan sampai fixture privat diganti dengan fixture sintetis atau dijalankan dalam lingkungan terkontrol.
- Tidak ada perubahan `main`, Production deployment, atau database Production.


### v1.13 — 20 November 2026 — Optimasi jalur ekspor (menunggu backtest)

**Perubahan source**
- Commit `ca0eddd8169fd843724115322284eff44b1aff90`: generator workbook memakai DEFLATE level 1 untuk mengurangi beban kompresi CPU. Format ZIP tetap DEFLATE; verifikasi isi workbook dilakukan dengan membuka kembali hasil ZIP dan memeriksa XML/sheet melalui tes ekspor.
- Commit `f24b96203c725d1a5524ff0d29aa7a08ab0242a6`: dua pemanggilan `patchTemplate` yang memakai input identik dengan fixture standar dihapus dari tes. Tes REKAP memakai hasil ekspor standar; tes status terlebih dahulu memastikan `terapkanStatus(UMAT, PERISTIWA, tanggalAcuan)` menghasilkan fixture yang identik sebelum menggunakan hasil standar.
- Skenario ekspor kosong, pemetaan ID dengan celah, dan relasi ID KK tetap menghasilkan workbook masing-masing; assertion khususnya tidak dihapus.

**Status backtest dan batas acceptance**
- Commit terbaru yang memuat perubahan tes: `f24b96203c725d1a5524ff0d29aa7a08ab0242a6`.
- Pemeriksaan combined commit status pada saat pencatatan hanya menampilkan Vercel berstatus `pending`; belum ada hasil workflow GitHub Actions yang dapat diverifikasi melalui konektor untuk commit ini.
- Karena itu belum ada bukti build, lint, seluruh Vitest, durasi baru, atau perbandingan output workbook sebelum/sesudah kompresi. Tidak boleh menyatakan “0 regresi” atau menutup acceptance sampai workflow pada commit terbaru selesai dan hasilnya diperiksa.
- Jika CI lulus, bandingkan durasi Vitest dengan baseline 383,33 detik dan pastikan seluruh tes ekspor tetap lulus. Jika gagal, perbaiki penyebabnya dan jalankan ulang sebelum penutupan.

**Batas kendali**
- Seluruh perubahan hanya pada `develop/production-readiness`.
- `main`, Production deployment, dan Production DB tidak disentuh.
- Tidak ada upgrade dependency dan tidak ada perubahan data.
- Tahap optimasi ekspor: **implementasi selesai; acceptance tertahan menunggu CI/backtest pada commit terbaru**.


### v1.14 — 20 November 2026 — Penjadwalan ulang optimasi performa ekspor

**Keputusan pemilik**
- Optimasi yang hanya bertujuan mempercepat waktu proses ditunda. Fokus utama tetap pada revisi fungsional, keamanan, integritas data, dan acceptance aplikasi.
- Optimasi performa ekspor menjadi pekerjaan tambahan setelah seluruh revisi utama selesai; tidak boleh menghambat pekerjaan inti atau menjadi syarat penutupan fase fungsional saat ini.

**Penataan source**
- Perubahan kompresi DEFLATE level 1 dikembalikan ke konfigurasi sebelumnya karena belum dibuktikan memberi manfaat yang cukup dan belum melewati backtest khusus.
- Penggunaan ulang hasil ekspor pada dua skenario tes juga dikembalikan. Setiap skenario ekspor kembali menjalankan `patchTemplate` secara independen agar regresi tiap jalur tetap diuji langsung.
- Commit penataan: `aaf48e2eec40667e9c7f16828d17ae1cbc1bfe15` dan `2263d5c7b694c2b17e1c976ab8fff0d78ad0807a`.
- Commit optimasi sebelumnya tetap tercatat dalam riwayat Git, tetapi tidak lagi menjadi keadaan source aktif.

**Backlog tambahan setelah revisi utama**
1. Profiling terukur untuk memisahkan biaya ZIP load, XML patching, dan ZIP generation.
2. Bandingkan tingkat kompresi dengan bukti ukuran file, waktu, dan kesetaraan isi workbook.
3. Evaluasi optimasi fixture tes hanya bila setiap skenario tetap memiliki assertion independen yang kuat.
4. Jalankan regresi penuh sebelum menerima perubahan optimasi.

**Status**
- Optimasi performa ekspor: **Ditunda / backlog tambahan**.
- Tidak ada klaim peningkatan performa atau acceptance baru dari tahap ini.
- Fokus pengembangan kembali ke revisi fungsional yang masih terbuka.
- Branch kerja tetap `develop/production-readiness`; `main`, Production deployment, dan Production DB tidak disentuh.

### v1.15 — 20 November 2026 — Persistensi lokal atomik

**Temuan**
- `src/state/persistence.ts` sebelumnya menulis snapshot IndexedDB melalui rangkaian `put`, `clear`, dan `bulkPut` terpisah tanpa satu transaksi yang mencakup seluruh object store.
- Jika tab tertutup, kuota habis, atau salah satu operasi gagal di tengah rangkaian, penyimpanan lokal berpotensi berisi campuran koleksi lama dan baru. Ini berisiko terutama saat snapshot lokal dipakai sebagai cadangan setelah konflik sinkronisasi.

**Perubahan**
- Commit `cb88e4d279bafc58a058a61b21cf82ec63762a4e`: seluruh penulisan Settings, Umat, KK, Peristiwa, Riwayat, Audit, Penanda, dan Keputusan Duplikat dibungkus dalam satu transaksi Dexie read-write.
- Commit `a101a408f561c6ddb3f6e09424edb74610c498eb`: menambahkan tes bahwa semua object store ditulis dalam satu transaksi dan kegagalan operasi diteruskan agar transaksi dapat dibatalkan.

**Status verifikasi**
- Source dan tes sudah tercatat pada branch `develop/production-readiness`.
- Hasil Vitest, build TypeScript/production, dan ESLint untuk commit tes terbaru **belum diverifikasi**. Perubahan belum boleh dinyatakan bebas regresi atau diterima sebelum quality gates selesai.
- Tes ini memverifikasi batas transaksi dan propagasi error; rollback fisik IndexedDB tetap bergantung pada semantik transaksi Dexie/browser dan perlu integration test di runtime.

**Batas kendali**
- Tidak ada perubahan remote persistence, API, schema, Neon, `main`, atau Production deployment.
- Optimasi waktu ekspor tetap ditunda sesuai keputusan pemilik.
- Langkah berikutnya: verifikasi quality gates pada commit terbaru; setelah lulus, lanjutkan penanganan konflik sinkronisasi dan audit P0.

### v1.16 — 20 November 2026 — Audit menyeluruh status P0–P6 dan inventory blocker

**Keputusan pelaksanaan**
- Permintaan pemilik adalah menyelesaikan seluruh fase P0–P6 secara berurutan, lalu menjalankan full audit, inventory blocker, revisi penuh, dan audit ulang.
- Catatan ini adalah rekonsiliasi berbasis source dan bukti yang tersedia di repository. Ini bukan klaim bahwa P0–P6 telah selesai.
- Tidak ada perubahan ke `main`, Production deployment, atau Production DB.

**Hasil verifikasi repository**
- Branch kerja: `develop/production-readiness`.
- Branch yang terlihat: `develop/production-readiness`, `main`, `backup/main-2026-11-20`, dan `backup/backend-pre-revision-2026-11-20`.
- Tidak ditemukan PR terbuka pada pencarian saat audit.
- Quality workflow `.github/workflows/ci.yml` menjalankan `npm ci`, production build/TypeScript, ESLint, audit dependency non-blocking, dan Vitest pada push/PR branch kerja.
- Commit dokumentasi yang diaudit: `fddb2bcd4803b5ca0322cc54e0022dd51cb5bb37`.
- Combined status pada commit tersebut melaporkan Vercel `failure`; pemeriksaan workflow-run melalui konektor tidak mengembalikan run. Dengan keterbatasan endpoint yang tersedia, status GitHub Actions untuk commit ini belum dapat dipastikan. Jangan menafsirkan hasil kosong sebagai Actions lulus atau dinonaktifkan.
- Baseline lama 82 passed / 19 skipped / 0 failed adalah hasil commit v1.8 `a054abb5269701069ff3c4b2a98f716ffe2ea9ea`, bukan hasil commit v1.15/v1.16.
- Revisi persistensi atomik `cb88e4d` dan tes `a101a40` sudah ada di branch; belum ada hasil CI terverifikasi untuk keduanya.

**Temuan source yang dikonfirmasi**

1. **P0 — Request-time DDL masih aktif (BLOCKER).**
   - `api/state.js` mengimpor dan memanggil `ensureSchema()` setelah autentikasi pada setiap request GET/PUT.
   - `api/_lib/db.js` masih menjalankan CREATE TABLE, ALTER TABLE, dan setval dalam fungsi tersebut.
   - Runner migrasi berversi sudah ada, tetapi belum menjadi satu-satunya jalur perubahan skema. Pemindahan tidak boleh dilakukan sebelum konfigurasi Preview/Development dan kesiapan schema dipastikan, agar tidak menyebabkan request gagal atau menyentuh Production.

2. **P0 — Isolasi Preview/Development belum terbukti (BLOCKER).**
   - Runner `scripts/db-migrate.js` membatasi target ke Development dan memeriksa ID branch Neon yang diharapkan.
   - Namun bukti source saja tidak membuktikan environment variable Preview Vercel menunjuk ke branch/role Development. Perlu verifikasi konfigurasi environment dan koneksi aktual secara read-only sebelum migrasi dijalankan.
   - Jangan menjalankan migrasi atau query mutasi sampai identitas host, database, role, dan branch diverifikasi.

3. **P0/P1 — Konflik snapshot 409 belum memiliki alur rekonsiliasi pengguna (BLOCKER).**
   - `src/state/remotePersistence.ts` membaca snapshot server untuk rekonsiliasi, tetapi `src/state/autoSave.ts` menahan autosave setelah `StateConflictError`.
   - Snapshot lokal disimpan ke Dexie dan endpoint emergency; belum ada UI/workflow merge yang membandingkan lokal vs server, menampilkan perbedaan per entitas, memvalidasi hasil merge, dan menyimpan hasil dengan revision CAS terbaru.
   - Jangan auto-overwrite salah satu sisi. Dibutuhkan resolusi eksplisit dan tes multi-tab/concurrent writer.

4. **P0/P1 — Snapshot backend memerlukan audit transaksi/isolasi lebih lanjut (BLOCKER).**
   - `api/state.js` melakukan revision CAS dan mengirim DELETE/INSERT dalam satu `sql.transaction(queries)`, serta mempertahankan audit_log secara append-only.
   - Perlu uji integrasi PostgreSQL nyata untuk dua writer bersamaan, rollback pada kegagalan di tengah batch, audit idempotency, lampiran, relasi FK, dan konsistensi pembacaan GET terhadap revision. Unit test handler saja tidak membuktikan isolation/locking database.

5. **P0 — Restore dan disaster recovery belum dibuktikan (BLOCKER).**
   - Backup darurat tersedia di kode dan tabel `emergency_backups`, tetapi belum ada bukti restore drill lengkap pada database Development terisolasi, validasi checksum, rekonsiliasi jumlah record/relasi/lampiran, serta prosedur rollback yang diuji.
   - Production restore tidak boleh dilakukan sebagai bagian audit ini.

6. **P1 — Persistensi lokal atomik baru memiliki unit test awal (BLOCKER penerimaan).**
   - `src/state/persistence.ts` sekarang membungkus delapan object store dalam satu transaksi Dexie read-write.
   - Tes baru memeriksa penggunaan transaksi dan propagasi error, tetapi mock transaction menjalankan callback secara langsung; tes tersebut belum membuktikan rollback IndexedDB sebenarnya. Tambahkan integration test menggunakan IndexedDB runtime (misalnya fake-indexeddb/happy-dom) yang menulis baseline, memicu kegagalan setelah beberapa operasi, lalu membaca ulang dan membuktikan semua koleksi tetap pada snapshot lama.
   - Periksa juga pembacaan snapshot agar seluruh koleksi dibaca dari satu transaksi readonly, bukan delapan pembacaan yang dapat melihat state berbeda saat ada writer bersamaan.

7. **P1 — Batas audit append-only dan identitas event belum tuntas.**
   - Backend menambahkan audit dengan deduplikasi berbasis kesamaan waktu/aksi/entitas/id/sebelum/sesudah. Perlu audit collision, event identik sah pada waktu sama, retry idempotency, actor provenance, dan sequence ordering.
   - Jangan menganggap deduplikasi payload sebagai jaminan event identity yang kuat.

8. **P1/P2 — Domain event dan model status belum memperoleh acceptance end-to-end.**
   - Butuh matriks jenis peristiwa (lahir, baptis, komuni, krisma, perkawinan, kematian, pindah masuk/keluar, perubahan KK/alamat), validasi kronologi, relasi Umat, pembaruan status turunan, reaktivasi, histori, audit dan undo.
   - Setiap event harus diuji pada UI → store → persistensi → API → DB → reload → ekspor.

9. **P2 — Dokumen, lampiran, OCR dan provenance belum memperoleh acceptance end-to-end.**
   - Uji batas ukuran/tipe file, integritas byte, duplikasi, orphan attachment, retry, akses, OCR confidence, koreksi manual, jejak sumber, serta perilaku ketika OCR gagal.
   - Storage metadata dan object storage harus konsisten; jangan menganggap metadata row berarti file berhasil tersimpan.

10. **P3 — Workbook 17 sheet belum memiliki bukti acceptance penuh yang dapat direproduksi.**
    - Tes yang memerlukan workbook/scan privat masih dilewati pada CI sebelumnya.
    - Wajib sediakan fixture sintetis/terkontrol dan manifest 17 sheet: sheet name/order, dimensions, merged cells, formulas, validations, named ranges, tables, styles, hidden rows/columns, ID/FK, KUB, dan round-trip open/read.
    - Baseline 82/19 tidak menutup coverage fixture yang dilewati.

11. **P4 — UAT seluruh role/alur aplikasi belum dibuktikan.**
    - Perlu walkthrough berbasis acceptance matrix untuk autentikasi, pengaturan, dashboard, Umat, KK, peristiwa, penanda, duplikat, impor, ekspor, backup, undo/redo, aksesibilitas dan responsive layout.
    - Bukti source/CI build bukan bukti alur pengguna berjalan benar.

12. **P5/P6 — Security, observability, release dan acceptance formal belum lengkap.**
    - Dependency audit non-blocking belum ditriase paket per paket; jangan gunakan `npm audit fix --force`.
    - Perlu security review untuk auth/session/cookie/CORS, rate limiting, authorization, secret exposure, log redaction, file upload, backup access, serta least privilege.
    - Belum ada bukti final CI pada commit terbaru, runtime E2E, restore drill, UAT sign-off, release notes final, dan go/no-go matrix.

**Urutan penyelesaian terpadu yang wajib dipakai**
- P0: buktikan isolasi Development/Preview secara read-only → migrasi/preflight gate → hilangkan DDL request-time → tes DB concurrency/rollback → restore drill Development.
- P1: selesaikan conflict resolution tanpa auto-merge → atomic Dexie integration test → audit event/idempotency dan seluruh domain event.
- P2: tutup lifecycle dokumen/lampiran/OCR dan provenance.
- P3: selesaikan manifest 17 sheet dan backtest workbook dengan fixture tersedia.
- P4: UAT seluruh layar dan role/alur.
- P5: full regression, security, accessibility, performance baseline non-blocking, observability, dependency triage.
- P6: full inventory, revisi semua blocker yang dapat diselesaikan, audit ulang independen, bukti CI pada SHA final, release acceptance dan keputusan go/no-go.

**Status akhir audit ini**
- P0–P6: **belum selesai / belum boleh ditutup**.
- Blocker terkonfirmasi dari source: request-time DDL; konflik 409 tanpa UI rekonsiliasi; atomic persistence belum integration-tested.
- Blocker bukti/operasional: Preview DB isolation, real DB concurrency/rollback, restore drill, workbook private fixtures, UAT, security acceptance, CI pada SHA terbaru.
- Vercel check pada commit dokumentasi terakhir berstatus failure; akar penyebab belum diperoleh dari log build yang tersedia. Ini harus ditriase terpisah dan tidak boleh diabaikan.
- Tidak ada klaim “0 regresi”, “semua fase selesai”, atau “siap produksi” pada pembaruan ini.

### v1.17 — 20 November 2026 — Perbaikan build dari temuan audit

**Temuan audit ulang**
- Deployment Vercel untuk commit `fddb2bcd4803b5ca0322cc54e0022dd51cb5bb37` gagal pada TypeScript build.
- Log build memberikan error konkret: `src/state/persistence.ts(43,7): error TS2554: Expected 3-7 arguments, but got 10.`
- Penyebab: pemanggilan `db.transaction` menyampaikan delapan tabel sebagai argumen variadic, sedangkan overload Dexie yang terpasang tidak menerima jumlah argumen tersebut.

**Perbaikan**
- Commit `61ff94c7a8f15f302677f88efadc11c8b92d6a5f`: daftar delapan object store kini diberikan sebagai satu array ke API transaksi Dexie.
- Commit `0b5188743063961b90aef42a422b9112c4e5d454`: assertion unit test disesuaikan dengan signature transaksi array.
- Ini memperbaiki ketidaksesuaian signature yang ditemukan; keberhasilan TypeScript/build dan tes tetap harus dikonfirmasi oleh deployment/CI commit terbaru.

**Status**
- P0–P6 tetap terbuka sesuai inventory v1.16.
- Tidak ada perubahan database, migrasi, `main`, atau Production.

### v1.18 — 20 November 2026 — Revisi konsistensi lokal dan rekonsiliasi konflik

**Perubahan yang diterapkan pada branch kerja**
1. `src/state/persistence.ts`:
   - Penulisan delapan object store tetap berada dalam satu transaksi read-write.
   - Pembacaan snapshot kini juga menggunakan satu transaksi readonly atas delapan object store agar tidak menghasilkan gabungan state lintas waktu ketika tab lain menulis.
   - Commit: `043634c8907f3c625ffb95a2fdf200de5ac8b68f`.
2. `tests/persistence-atomic.test.ts`:
   - Menambahkan assertion bahwa pembacaan snapshot memakai satu transaksi readonly.
   - Mock transaction mengembalikan hasil callback agar pengujian mengikuti semantik hasil transaksi.
   - Commit: `f685104d7b6e9ebd79bc0168ec673965864b4aca`.
3. `src/state/remotePersistence.ts` dan `src/state/autoSave.ts`:
   - Menambahkan operasi penyimpanan snapshot rekonsiliasi dengan revision server yang baru dibaca. Penulisan tetap menggunakan If-Match/CAS; perubahan server yang terjadi sesudah pembacaan akan ditolak sebagai konflik baru.
   - Menambahkan adopsi revision server saat pengguna secara eksplisit memilih snapshot server.
   - Autosave hanya dibuka kembali setelah langkah rekonsiliasi berhasil.
   - Commits: `23847377b1b94342513b089d35187c0894cf999c`, `29b98130baf92f2d67b4c217d2061da48edcbe83`, `63132fec2fd35a63f1fc9fb3c977a92a057f04c9`.
4. `src/ui/screens/Cadangan.tsx`:
   - Menambahkan panel rekonsiliasi yang membaca snapshot lokal dan server, menampilkan ringkasan jumlah data, menyediakan unduhan kedua snapshot, dan meminta konfirmasi eksplisit untuk memilih server atau mengganti server dengan lokal.
   - Pilihan mengganti server memakai revision check; konflik baru memerlukan pembacaan ulang. Tidak ada auto-merge atau overwrite diam-diam.
   - Commit: `c89fac66ad4ed67abd1770e69f6b09b7f577eb34`, disempurnakan pada `aa4a987bbf244343f518e1b69a6b2bec43977384`.

**Status backtest**
- Deployment Vercel `4f4c516641e29a33a5c667c63b083e16ec7f62ae` berstatus READY; ini membuktikan build pada revisi sebelumnya, bukan perubahan v1.18.
- Deployment untuk commit `aa4a987bbf244343f518e1b69a6b2bec43977384` masih BUILDING pada pemeriksaan terakhir. Belum ada bukti hasil build akhir untuk keseluruhan perubahan rekonsiliasi.
- GitHub Actions run untuk push commit terbaru belum dapat diverifikasi melalui endpoint workflow yang tersedia. Build Vercel tidak menjalankan keseluruhan Vitest/ESLint.
- Belum ada hasil Vitest penuh setelah perubahan transaksi readonly dan UI rekonsiliasi.
- Integration test IndexedDB nyata dan PostgreSQL concurrency/rollback tetap belum dilakukan.

**Risiko dan blocker yang tetap terbuka**
- P0 request-time DDL masih aktif. Migrasi belum dapat dipindahkan secara aman tanpa membuktikan Preview/Development env dan menjaga Production yang belum dimigrasikan.
- Restore drill Development belum dibuktikan.
- Conflict UI kini tersedia, tetapi belum lulus UAT multi-tab/concurrent-writer. Pemilihan lokal/server bukan merge field-level; pengguna harus mengunduh dan memeriksa kedua snapshot sebelum memilih.
- Atomic Dexie read/write telah diperkuat, tetapi rollback fisik tetap memerlukan integration test IndexedDB.
- Workbook 17 sheet, OCR, lifecycle dokumen, seluruh event/domain workflow, UAT semua layar, security review, dependency triage dan final P6 acceptance masih terbuka.
- Tidak ada perubahan database, `main`, Production deployment, atau Production DB.

**Status**
- Revisi kode konflik dan konsistensi snapshot: diterapkan, menunggu backtest.
- P0–P6: masih terbuka; tidak ada klaim bebas regresi atau siap produksi.

### v1.19 — 20 November 2026 — Audit workbook portable dan hardening storage

**P3 — Manifest workbook**
- `scripts/audit-template.mjs` tidak lagi menunjuk path lokal `D:/APPMI/...`; script menerima path workbook sebagai argumen dan menghasilkan manifest JSON machine-readable.
- Manifest mencatat semua sheet (termasuk hidden), nama/urutan/part, dimensi, jumlah row/cell/formula, data validation, merge cells, conditional formatting, hyperlinks, tables, drawings, auto-filter, protection, page setup, print options, defined names, charts, pivot tables, external links, dan daftar part ZIP.
- Penambahan `tests/workbook-manifest.test.ts` menguji fixture resmi `public/template/Form_Statistik_Umat.xlsx`, jumlah 17 sheet, nama unik, worksheet part, dan metadata struktural.
- Commits: `0b04c091182291902a085d06ef1cdc6e0a147c15`, `ed0068d465317e6bd12a41e4617704f847bdd4da`.
- Status: belum ada hasil Vitest untuk tes baru; manifest belum dianggap lulus sebelum workflow test berjalan. Tes ini mengaudit struktur OOXML, belum memetakan seluruh header/kolom/formula bisnis ke model event.

**P2/P5 — Hardening signed object storage**
- `api/storage/presign.js` sebelumnya menerima bucket dan key dari client, sehingga token pengguna yang valid dapat meminta URL presigned untuk bucket/key arbitrary sesuai izin IAM.
- Bucket kini ditentukan server melalui `AWS_BUCKET`; key dibentuk server-side dari username JWT dan objectId terbatas; MIME upload dibatasi PDF/JPEG/PNG/WebP; URL tetap berumur 300 detik.
- Ditambahkan `tests/api-storage-presign.test.ts` untuk namespace pemilik dan penolakan objectId traversal/path.
- Commits: `eee5ff07416ce8518505bca31d91e6565e80c1a0`, `8acee29f935c92543ae3e62773877ceee6f8aae3`.
- Status: unit test dan integrasi object storage belum diverifikasi; caller produksi dan metadata ownership/storage_objects perlu audit sebelum mengaktifkan alur upload ini.

**Pemeriksaan build yang tersedia**
- Deployment `aa4a987bbf244343f518e1b69a6b2bec43977384` berstatus READY. Itu mencakup UI rekonsiliasi konflik, bukan penambahan manifest dan storage security setelahnya.
- Deployment untuk commit `ed0068d` sempat BUILDING; deployment commit `8acee29` masih QUEUED pada pemeriksaan terakhir.
- GitHub Actions/Vitest/ESLint penuh belum dapat dikonfirmasi pada SHA terbaru. Tidak ada klaim test lulus.

**Blocker yang belum ditutup**
- P0: request-time DDL pada `/api/state` dan `/api/emergency`; isolasi Preview/Development belum dibuktikan dari environment aktif; migration 0001 belum mencakup keseluruhan schema runtime; restore drill DB belum dilakukan.
- P1: konflik sudah punya UI pemilihan snapshot dan CAS, tetapi belum UAT multi-tab; belum ada field-level merge; rollback fisik Dexie belum diuji dengan IndexedDB runtime; PostgreSQL concurrency/rollback belum integration-tested.
- P2: registry dokumen sakramental, provenance per-field, OCR kategori dokumen, human review, dan storage metadata lifecycle belum tersedia end-to-end.
- P3: manifest test baru ditambahkan; seluruh 17 sheet belum terpetakan/terisi, dan round-trip Excel/LibreOffice belum diuji.
- P4: UAT semua role/layar dan workflow masih terbuka.
- P5: rate limiting login, session revocation, audit access, CORS/CSRF, dependency triage, redaction, dan review data pribadi dalam repo masih perlu audit. Keputusan pemilik bahwa repository Public sementara tetap dihormati; jangan commit data pribadi mentah baru.
- P6: belum ada full regression pada SHA final, release sign-off, atau go/no-go.

**Batas kendali**
- Tidak ada query mutasi DB, migrasi, perubahan `main`, Production deployment, atau Production DB.

### v1.20 — 20 November 2026 — Penutupan blocker data, impor, dokumen, dan security hardening

**P0 — Schema dan migrasi**
- Audit ulang seluruh 13 berkas API JavaScript: tidak ditemukan `ensureSchema`, `CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`, atau `setval` pada request path.
- API memakai `assertSchemaReady()` read-only; pemeriksaan mencakup tabel dan kolom state, audit, emergency backup, app users, sessions, migration ledger, login throttling, serta metadata dokumen.
- Runner `scripts/db-migrate.js` kini membaca migrasi berurutan `0001_*.sql` sampai `0003_*.sql`, mengunci advisory transaction, memeriksa checksum, dan hanya menerima target Development serta branch ID yang diizinkan.
- Migrasi 0002 login throttling dan 0003 document provenance/review diterapkan pada Neon Development dan cabang clone validasi. Ledger Development memuat 3 versi dengan checksum yang cocok.
- Clone validasi dibuat dari Development sebelum penerapan 0002/0003; setelah migrasi, row count dan MD5 kanonis untuk settings, KK, Umat, peristiwa, riwayat, audit, penanda, dan lampiran identik dengan Development.
- Pemeriksaan relasi Development: Umat tanpa KK = 0; peristiwa tanpa Umat = 0; lampiran tanpa pemilik = 0. Schema gate SQL menghasilkan missing_count = 0.
- Batas: ini adalah clone/branch recovery rehearsal, bukan klaim bahwa PITR restore dari backup eksternal telah diuji.

**P1 — Persistensi dan konflik**
- Restore JSON/Git kini memvalidasi snapshot penuh sebelum menulis ke IndexedDB.
- Persistensi Dexie satu transaksi read-write; data legacy tidak lagi dianggap kosong hanya karena row settings hilang.
- Rekonsiliasi konflik lokal memeriksa fingerprint snapshot sebelum CAS agar edit yang dibuat setelah pembandingan tidak tertimpa.
- CAS PostgreSQL diuji pada clone: writer dengan revision 0 berhasil menaikkan revision ke 1; writer stale dengan revision 0 mendapat SQLSTATE 22012 dan revision tetap 1.
- Batas: uji multi-tab browser dan rollback IndexedDB fisik belum menjadi bukti runtime independen.

**P2 — Registry dokumen, provenance, dan review**
- Lampiran memiliki kategori dokumen (KTP, KK, Baptis, Komuni Pertama, Krisma, Perkawinan, Lainnya), status verifikasi, confidence OCR, sumber data, SHA-256, catatan, reviewer, dan waktu verifikasi.
- Migrasi 0003 diterapkan pada Development dan clone; API mapper serta snapshot validator menyimpan/memeriksa metadata tersebut.
- Upload membatasi tipe dan ukuran, menghitung SHA-256, dan status awal MENUNGGU. UI mendukung verifikasi manual atau penandaan PERLU_REVISI.
- Scan KK kini menyimpan berkas lampiran dengan provenance SCAN_OCR dan confidence OCR, bukan hanya nama file.
- Batas: OCR otomatis yang tervalidasi per kategori selain KK dan alur object storage S3 end-to-end belum ditutup; lampiran saat ini tetap dapat disimpan lokal/DB.

**P3 — Workbook**
- Audit OOXML portabel dan machine-readable mencakup 17 sheet, formula count, validation, named ranges, tables, charts, drawing, hyperlinks, protection, dan seluruh ZIP parts.
- CI menghasilkan manifest JSON sebagai artifact setelah test manifest lulus.
- Batas: audit struktural bukan bukti bahwa seluruh field bisnis/relasi 17 sheet sudah cocok dengan event registry; round-trip Excel/LibreOffice tetap harus diuji.

**P4 — Fungsionalitas dan navigasi**
- Importer tidak lagi mengklasifikasikan sheet tak dikenal sebagai Umat.
- Mode impor tambah/lewati/lengkapi kini mempunyai perilaku berbeda; KK diproses sebelum Umat, referensi ID KK/Umat dipetakan ulang, duplikat sumber ditahan, dan event tanpa Umat tujuan dilewati dengan peringatan.
- Detektor membedakan ID KK, nomor KK, ID Umat, dan foreign key peristiwa; converter mempertahankan ID KK sumber.
- Router aman terhadap segmen URI malformed. Test navigasi dan synthetic import backtests ditambahkan.
- Backtest impor menggunakan fixture sintetis tanpa data pribadi ketika fixture sensus privat tidak tersedia; OCR KK juga memiliki fixture sintetis. Tidak perlu memasukkan data pribadi ke repo Public.
- Batas: full UAT interaktif semua halaman dan peran pengguna masih perlu dilakukan; aplikasi saat ini memakai satu akun admin, bukan model multi-role.

**P5 — Keamanan dan dependency**
- Login throttling persisten membatasi 5 percobaan per IP dan identitas akun dalam 15 menit; kunci disimpan sebagai HMAC, bukan IP/username mentah. SQL behavior diuji di clone.
- Sesi server dapat dicabut; IP pada session metadata disimpan dalam bentuk hash; CORS kredensial hanya untuk origin tepercaya.
- `xlsx` diganti alias kompatibel API `@e965/xlsx@0.20.3`; `happy-dom` diperbarui ke 21.0.4.
- CI kini gagal jika npm audit melaporkan high/critical; moderate tetap harus ditriase dan dicatat sebelum sign-off.
- Batas: verifikasi npm audit pada SHA final masih menunggu workflow lengkap.

**P6 — Acceptance**
- Acceptance matrix dan regression akhir harus ditandatangani setelah TypeScript/build, ESLint, high/critical audit, workbook manifest, seluruh Vitest, serta backtest integritas selesai pada SHA yang sama.
- Tidak ada deployment yang dijalankan. `main`, Production deployment, dan Production DB tetap tidak disentuh.


---

## Catatan revisi 1.15 — 21 November 2026
### Prioritas operasional terbaru: OCR dokumen KUB, kelengkapan database, dan ekspor 17 sheet

Catatan ini memperjelas urutan kerja aktif dan mengikat seluruh revisi berikutnya. Ini bukan perubahan sumber kebenaran data atau penggantian keputusan terdahulu.

#### Urutan prioritas wajib

**Prioritas 1 — Inventarisasi dan OCR seluruh dokumen KUB 1–4**
- Proses seluruh dokumen yang tersedia pada setiap folder KUB, termasuk KK, KTP, Surat Baptis/Permandian, Komuni Pertama, Krisma, Nikah Gereja, Nikah Sipil, serta dokumen pendukung lain seperti Surat Kematian.
- OCR utama untuk pekerjaan ekstraksi ini dilakukan melalui pembacaan visual dokumen oleh ChatGPT, bukan mengandalkan OCR bawaan APPMI yang kualitasnya belum memadai. OCR bawaan aplikasi boleh tetap dipakai sebagai alat bantu/komparasi, bukan sumber final.
- Setiap dokumen harus diklasifikasikan berdasarkan isi visualnya. Nama file dan nama folder hanya petunjuk awal, bukan bukti jenis dokumen.
- Hasil OCR dicatat sebagai kandidat/proposal, dengan field yang tidak terbaca ditandai tidak terbaca/tidak tersedia; dilarang mengarang atau melengkapi dengan asumsi.
- Pertahankan gambar/file asli. Setiap hasil harus memiliki referensi file, KUB, kategori hasil klasifikasi, halaman, status OCR, dan status verifikasi.
- Kerjakan per batch yang dapat diaudit dan dilanjutkan (resume); catat jumlah ditemukan, diproses, gagal dibaca, duplikat, salah klasifikasi, perlu review, dan selesai diverifikasi.

**Prioritas 2 — Rekonsiliasi dan pelengkapan database**
- Cocokkan hasil OCR dengan database Development yang sudah ada; database tetap sumber data canonical dan nilai non-kosong yang telah diverifikasi tidak boleh ditimpa.
- Gunakan KK/KTP sebagai bukti identitas dan alat pencocokan; jangan menganggap keduanya sebagai bukti peristiwa sakramental.
- Lengkapi data Umat/KK dan event Baptis, Komuni Pertama, Krisma, Nikah Gereja, Nikah Sipil sesuai bukti dokumen dan model domain.
- Nikah Gereja dan Nikah Sipil harus dapat menghubungkan kedua pasangan. Dokumen yang menyebut lebih dari satu orang tidak boleh dipaksa menjadi satu record individu.
- Tidak ada auto-link hanya berdasarkan kemiripan nama. Kandidat yang ambigu, konflik tanggal/nama, atau kualitas scan rendah masuk antrean konfirmasi.
- Hasil OCR baru menjadi fakta canonical setelah proses review/approval. Nilai yang berbeda dengan data existing dicatat sebagai konflik; data existing dipertahankan sampai ada keputusan koreksi yang sah.
- Target penyelesaian adalah seluruh dokumen sumber memiliki status akhir yang jelas, bukan memaksakan semua dokumen menghasilkan record bila bukti tidak cukup.

**Prioritas 3 — Ekspor Excel seluruh 17 sheet**
- Setelah rekonsiliasi data utama selesai, pastikan menu Ekspor menghasilkan seluruh data eligible dari database ke seluruh sheet template yang relevan.
- Sheet peristiwa tidak boleh kosong bila database memiliki event yang valid dan sesuai kontrak sheet.
- Petakan seluruh kolom berdasarkan header/manifest workbook; pertahankan formula, validasi, tabel, named ranges, hidden LIST, chart/drawing, dan struktur OOXML.
- Sheet PETUNJUK dan LIST dipertahankan sebagai konten template kecuali manifest menyatakan ada kolom input bisnis.
- Ekspor harus memuat seluruh record eligible, tanpa truncation, duplikasi, atau orphan relation. Jika kapasitas template tidak cukup, tampilkan error terukur dan jangan membuang record diam-diam.
- Lakukan rekonsiliasi jumlah dan identitas record DB vs workbook, termasuk kedua pasangan untuk data perkawinan.

**Prioritas 4 — Revisi aplikasi lainnya**
- Setelah Prioritas 1–3 selesai dan dibuktikan dengan audit/backtest, lanjutkan blocker aplikasi lainnya sesuai fase P0–P6, termasuk UI, persistensi, keamanan, sinkronisasi, backup/restore, aksesibilitas, dan regresi.
- Optimasi durasi yang tidak mengurangi presisi bukan prioritas sebelum seluruh blocker fungsional utama ditutup.
- Deployment tetap di luar cakupan sampai ada otorisasi eksplisit.

#### Temuan pilot klasifikasi visual — 21 November 2026

Pembacaan sampel awal menunjukkan ketidaksesuaian antara label folder/nama file dan isi dokumen visual pada beberapa sampel: satu file dalam folder Baptis tampak berupa kartu Komuni; satu file dalam folder Krisma tampak berupa dokumen perkawinan; dan satu file dalam folder Nikah Gereja tampak berupa dokumen Nikah Sipil. Karena itu:
1. klasifikasi wajib dilakukan dari isi dokumen, bukan hanya path;
2. simpan dua atribut terpisah: `source_folder_category` dan `verified_document_category`;
3. bila keduanya berbeda, tandai `CATEGORY_MISMATCH` untuk audit, tanpa memindahkan atau mengubah file sumber secara otomatis;
4. jangan menganggap nama file sebagai identitas resmi bila isi dokumen tidak mendukungnya.

Satu sampel Surat Baptis terbaca secara visual sebagai dokumen lama bertipe ketikan; hasil pembacaan tersebut masih berstatus **OCR pilot — belum diverifikasi petugas**. Belum ada klaim bahwa seluruh 789 berkas telah di-OCR atau bahwa data telah ditulis ke database.

#### Definisi status pipeline per dokumen

Gunakan status terpisah yang dapat dihitung:
- `DISCOVERED` — file ditemukan dalam inventaris;
- `READY_FOR_OCR` — format dapat diproses;
- `OCR_IN_PROGRESS` — sedang dibaca;
- `OCR_DONE` — kandidat hasil ekstraksi tersedia;
- `LOW_QUALITY` — kualitas gambar/teks tidak memadai;
- `CATEGORY_MISMATCH` — klasifikasi isi berbeda dari folder/nama;
- `DUPLICATE_SOURCE` — checksum sama dengan file lain;
- `NEEDS_REVIEW` — perlu verifikasi manusia;
- `APPROVED` — hasil telah disetujui;
- `REJECTED` — hasil OCR ditolak, file sumber tetap disimpan;
- `LINKED_TO_CANONICAL` — telah ditautkan ke record canonical;
- `CONFLICT` — terdapat perbedaan dengan data canonical;
- `FAILED` — gagal diproses dengan alasan yang dicatat.

Status file, status OCR, status review, dan status relasi canonical jangan digabung menjadi satu boolean.

#### Pengendalian mutu dan acceptance prioritas

- 100% file inventaris memiliki status pipeline; tidak ada file yang hilang diam-diam.
- 100% kandidat OCR memiliki jejak sumber file dan halaman/area bila dapat ditentukan.
- Tidak ada data OCR yang belum disetujui masuk ke data canonical.
- Tidak ada overwrite otomatis terhadap nilai database yang telah terisi.
- Semua mismatch kategori, duplikasi, konflik, dan hasil berkualitas rendah terhitung dan dapat ditinjau.
- Jumlah dokumen tidak disamakan dengan jumlah umat atau jumlah event.
- Seluruh 17 sheet diperiksa terhadap template; setiap sheet diberi status: dipertahankan, diisi data, dihitung formula, atau tidak berlaku.
- Ekspor dinyatakan lulus hanya setelah rekonsiliasi record per sheet, validasi relasi, pemeriksaan formula/OOXML, dan pembukaan workbook tanpa repair warning.
- Final acceptance harus menyebut jumlah dokumen per status, jumlah record canonical yang ditambah/diperbarui, konflik terbuka, hasil ekspor per sheet, dan hasil regresi pada commit SHA yang sama.

#### Status pelaksanaan pada saat catatan dibuat

- Inventaris metadata awal: 789 file di folder KUB 1–4; angka ini masih perlu direkonsiliasi ulang terhadap HEAD branch terkini sebelum batch ingest.
- OCR pilot visual: telah dicoba pada beberapa sampel; ditemukan indikasi salah klasifikasi folder pada beberapa sampel.
- OCR massal: **belum selesai**.
- Rekonsiliasi database dari hasil OCR: **belum dimulai sebagai batch terverifikasi**.
- Pemetaan ekspor seluruh 17 sheet: temuan source awal tersedia; implementasi dan acceptance penuh **belum selesai**.
- Tidak boleh mengubah status di atas menjadi selesai tanpa bukti yang dapat diperiksa.

#### Catatan perubahan keputusan metode OCR

Instruksi pemilik aplikasi tanggal 21 November 2026: kualitas OCR internal APPMI tidak memadai untuk pekerjaan ini; pembacaan visual ChatGPT menjadi metode OCR utama yang diminta. Pelaksanaan dilakukan bertahap dengan hasil OCR sebagai proposal yang dapat diverifikasi. Batasan alat, kualitas scan, atau volume yang belum diproses harus dicatat secara eksplisit; jangan mengklaim pekerjaan massal selesai bila belum benar-benar dilakukan.


## Catatan revisi 1.16 — 21 November 2026
### Batch OCR pilot KUB 1 dan registry OCR Development

**Perubahan skema**
- Menambahkan migrasi `db/migrations/0005_source_document_registry_ocr_fields.sql`.
- Migrasi diterapkan pada Neon Development `appmi-development-2026-11-20` saja.
- Registry `dokumen_sumber` memisahkan file sumber dari relasi ke Umat, sehingga dokumen belum teridentifikasi tidak dipaksa ditautkan.
- `dokumen_ocr_field` menyimpan kandidat per field, nilai mentah/normalisasi, halaman, confidence (opsional), dan status review.
- SHA-256 migration yang dicatat: `5ce851c4d34f50296a528f6ee58051f888d5851fd185f06321cce6e9c72436e9`.
- Commit migration: `8f1ad66dea5b3c0ca430c4cafeddc753dd5b9b62`.

**Hasil batch visual OCR pertama**
- KUB 1: 4 dokumen dibaca secara visual.
- Kandidat OCR tersimpan: 27 field.
- Status seluruh 4 dokumen: `NEEDS_REVIEW`; seluruh field: `PENDING`.
- Sampel mencakup Baptis, Komuni Pertama, Krisma, dan Nikah Sipil.
- Ditemukan mismatch antara nama file dan identitas tercetak pada satu sampel Krisma; dokumen sengaja tidak ditautkan ke Umat.
- Tidak ada kandidat yang disetujui otomatis dan tidak ada nilai OCR yang dimasukkan ke `umat`, `kk`, atau `peristiwa`.

**Pemeriksaan pasca-batch pada Neon Development**
| Tabel | Jumlah |
|---|---:|
| umat | 314 |
| kk | 95 |
| peristiwa | 2.001 |
| lampiran | 0 |
| dokumen_sumber | 4 |
| dokumen_ocr_field | 27 |

Jumlah Umat/KK/Peristiwa tetap sama dengan baseline sebelum batch; ini memastikan pilot tidak mengubah data canonical. `lampiran` tetap kosong karena registry sumber dan kandidat OCR kini dicatat pada tabel khusus dan belum ada review petugas.

**Status**
- Migrasi 0005: diterapkan dan terverifikasi pada Development.
- OCR pilot 4 dokumen: selesai dibaca, belum diverifikasi.
- Pengisian canonical database dari batch ini: belum dilakukan, menunggu review.
- OCR massal KUB 1–4: masih berjalan; belum selesai.
- Perluasan kategori dan batch selanjutnya: belum selesai.


### Addendum 1.16.1 — perluasan inventaris visual KUB 1

Setelah batch OCR pertama, empat sumber tambahan KUB 1 telah dibaca/diklasifikasikan secara visual dan diregistrasikan pada `dokumen_sumber`:
- satu dokumen Nikah Gereja;
- satu dokumen yang berada di folder Krisma tetapi isi visualnya Nikah Gereja (`CATEGORY_MISMATCH`);
- satu KTP;
- satu KK multi-anggota.

**Akumulasi Development setelah perluasan:**
- 8 dokumen terdaftar;
- 27 kandidat field OCR tersimpan (berasal dari 4 dokumen batch OCR pertama);
- 1 dokumen berstatus `CATEGORY_MISMATCH`;
- 8 dokumen masih menunggu review;
- data canonical tetap 314 Umat, 95 KK, 2.001 Peristiwa.

Empat dokumen tambahan telah melalui pembacaan/klasifikasi visual, tetapi field OCR-nya belum dimasukkan ke tabel kandidat. Karena itu jangan menghitungnya sebagai 4 dokumen OCR selesai. Khusus KK multi-anggota, identitas setiap anggota harus dipisahkan dan diverifikasi terhadap database sebelum pengaitan.


### Addendum 1.16.2 — inventaris lengkap metadata KUB 1 dan proposal peristiwa

**Inventaris KUB 1**
- 178 gambar terdaftar pada `dokumen_sumber`: KK 25, KTP 40, Baptis 53, Komuni 15, Krisma 19, Nikah Gereja 17, Nikah Sipil 9.
- Satu arsip `KK.rar` di root (±59 MB) belum diekstrak; jumlah 178 belum mencakup kemungkinan isi arsip.
- Status: 166 DISCOVERED, 9 NEEDS_REVIEW, 3 CATEGORY_MISMATCH.
- Ditemukan sedikitnya 5 kelompok SHA identik lintas path.

**Pemetaan ke database**
- Migrasi `0006_document_identity_event_proposals.sql` dibuat dan diterapkan di Neon Development.
- Tabel baru: `dokumen_umat_match` dan `dokumen_peristiwa_proposal`.
- 15 kandidat pencocokan dokumen–Umat (11 PENDING, 4 NEEDS_CONFIRMATION).
- 14 proposal peristiwa (7 PENDING, 7 NEEDS_CONFIRMATION).
- 56 kandidat field OCR dari 7 dokumen.
- Seluruhnya berada di staging/review; tidak ada perubahan canonical Umat/KK/Peristiwa.

**Gap peristiwa KUB 1**
- 78 Umat, 417 baris peristiwa.
- 311 baris tanpa tanggal dan 311 tanpa keterangan.
- Baptis: 32/78 tanggal kosong; Komuni Pertama: 59/78; Krisma: 58/78; Kematian: 78/78; Perminyakan Suci: 78/78; Perkawinan Gerejani: 6/25 tanggal kosong.
- Baris Kematian/Perminyakan Suci yang kosong tidak boleh diartikan sebagai peristiwa terjadi atau tidak terjadi; perlu bukti/konfirmasi.
- Laporan gap terpisah: `audit/KUB1-DATA-EVENT-GAP-REPORT-2026-11-21.md`.

**Batas status**
- Inventaris metadata 178 file selesai.
- OCR visual penuh 178 file belum selesai.
- Arsip RAR belum diekstrak.
- Proposal belum disahkan; promosi ke tabel canonical belum dilakukan.


### Addendum 1.16.3 — OCR visual tambahan KUB 1 dan pemulihan akses repository privat

- Repository saintmi/APPMI telah terverifikasi Private dan dapat dibaca oleh koneksi GitHub aktif.
- Branch kerja develop/production-readiness HEAD saat pemulihan: 848eef104af54f1d70c79cb32d32470f0bd5121f.
- Uji fetch gambar biner melalui fetch_file base64 berhasil; OCR visual dapat dilanjutkan tanpa mengubah visibility repository.
- Batch tambahan: 5 Surat Baptis + 4 KTP; 71 kandidat field baru.
- Akumulasi KUB 1: 178 dokumen terdaftar; 127 kandidat OCR field; 24 kandidat match dokumen–Umat (17 pending, 7 needs confirmation); 21 proposal peristiwa (10 pending, 11 needs confirmation).
- Status dokumen: 161 DISCOVERED, 14 NEEDS_REVIEW, 3 CATEGORY_MISMATCH.
- Baseline canonical tetap 78 Umat dan 417 Peristiwa; tidak ada perubahan canonical.
- Laporan gap terbarui: audit/KUB1-DATA-EVENT-GAP-REPORT-2026-11-21.md.
- OCR visual penuh 178 gambar belum selesai; arsip KK.rar belum diekstrak; seluruh proposal tetap menunggu review.


### Addendum 1.16.4 — batch OCR Komuni dan Krisma KUB 1

- OCR visual tambahan: 4 sertifikat Komuni Pertama dan 3 sertifikat Krisma.
- Akumulasi Neon Development KUB 1: 178 dokumen terdaftar, 155 kandidat field OCR, 30 kandidat relasi dokumen–Umat, 28 proposal peristiwa.
- Proposal peristiwa: 14 PENDING dan 14 NEEDS_CONFIRMATION.
- Status dokumen: 155 DISCOVERED, 20 NEEDS_REVIEW, 3 CATEGORY_MISMATCH.
- Data canonical tetap 78 Umat dan 417 Peristiwa; tidak ada promosi kandidat ke canonical.
- Gap peristiwa: Baptis 32 tanggal kosong; Komuni 59; Krisma 58; Perkawinan Gerejani 6; Kematian 78; Perminyakan Suci 78. Total baris tanpa tanggal dan keterangan: 311 masing-masing.
- Laporan terperbarui: audit/KUB1-DATA-EVENT-GAP-REPORT-2026-11-21.md.
- OCR penuh, pemeriksaan arsip KK.rar, dan penyelesaian review masih belum tuntas.


### Addendum 1.16.5 — aturan pemilik data untuk auto-approval tanggal peristiwa

- Aturan baru: tanggal peristiwa dapat disahkan otomatis bila hasil baca visual >80%; identitas vital selalu DB-wins dari master Umat hasil OCR KK yang telah diverifikasi manual.
- Perbedaan nama/nama tambahan, tanggal atau tempat lahir, orang tua, pasangan, dan atribut identitas lain wajib NEEDS_REVIEW; tidak ada perubahan otomatis terhadap master Umat.
- Auto-link tidak boleh hanya berdasarkan nama. Hindari event duplikat jika baris canonical sudah ada.
- Confidence 95% disimpan pada 12 field tanggal dari batch Baptis, Komuni Pertama, dan Krisma.
- Dua proposal Baptis yang cocok identitas dan tanggal dengan master disetujui otomatis: Leonardus 24/07/2011 dan Laurentius 10/12/2017. Tanggal canonical sudah sama, sehingga tidak diperlukan insert/update event canonical.
- Proposal lainnya tetap menunggu review identitas/relasi. Gap report: audit/KUB1-DATA-EVENT-GAP-REPORT-2026-11-21.md.


### Addendum 1.16.6 — pembukaan pekerjaan OCR KUB 2

- Inventaris GitHub KUB 2: 272 gambar/dokumen + 1 arsip KKKUB2.rar (33.19 MB). Semua 272 gambar telah masuk registry Neon Development.
- Kategori: KK 36; KTP 67; Baptis 83; Kematian 1; Komuni 18; Krisma 19; Nikah Gereja 13; Nikah Sipil 7; folder tambahan belum klasifikasi 28.
- Status registry awal: 268 DISCOVERED, 3 NEEDS_REVIEW, 1 CATEGORY_MISMATCH.
- Pilot OCR visual: 29 field; 3 kandidat relasi dokumen–Umat; 2 proposal peristiwa (1 pending, 1 approved). Satu proposal perkawinan disetujui tanpa duplikasi karena canonical event sudah ada.
- Temuan kategori: satu file pada folder Baptis ternyata Sertifikat Komuni Pertama.
- Konflik vital pada dokumen Christian Hadiyanto (tanggal lahir sertifikat vs master) tetap NEEDS_REVIEW sesuai DB-wins; tidak mengubah master.
- Canonical KUB 2: 109 Umat, 576 baris Peristiwa. Gap peristiwa dan rencana batch: audit/KUB2-OCR-DATA-EVENT-GAP-REPORT-2026-11-21.md.
- OCR 268 dokumen tersisa, ekstraksi arsip KK, dan review belum selesai. Tidak ada perubahan Production.


## Catatan revisi 1.16.7 — 21 November 2026 (implementasi OCR review dan ekspor)

**Status fase: BERJALAN — belum final acceptance.** Seluruh perubahan tetap pada `develop/production-readiness`; `main`, deployment, dan database Production tidak disentuh.

### Implementasi yang sudah masuk repository

- Snapshot API: pembersihan Umat stale kini mengecualikan Umat yang masih dirujuk oleh `dokumen_umat_match` atau `dokumen_peristiwa_proposal`; tes regresi ditambahkan.
- OCR review API: endpoint `api/ocr-review.js` menyediakan antrean terautentikasi, koreksi field, keputusan review, pengaitan Umat, dan persetujuan proposal peristiwa. Pemetaan field canonical memakai whitelist.
- OCR review UI: layar `OCR — Needs Review` ditambahkan ke navigasi; mencakup koreksi field, pemilihan Umat, pengaitan pasangan, dan tindakan review.
- Audit trail: migrasi `0007_ocr_review_audit.sql` menambahkan ledger review terpisah.
- Relasi pasangan: migrasi `0008_marriage_link_and_immutable_review_audit.sql` menambahkan FK pasangan pada peristiwa canonical dan trigger append-only untuk ledger audit.
- Ekspor: `patchTemplate` menerima data peristiwa dan mengisi worksheet peristiwa berdasarkan header aktual, tanpa menulis sel formula; layar ekspor meneruskan seluruh peristiwa. Tes untuk sheet BAPTIS ditambahkan.
- Schema gate: API mensyaratkan tabel OCR review dan kolom pasangan/audit agar tidak berjalan pada skema yang belum dimigrasikan.

### Commit implementasi

- `1ab0c925f9cd12cb7d119e646a4e9e95c03c183b` — test snapshot OCR reference preservation.
- `f396da0adf0747ab7aed2d2fb6dd7869e85b3594` — migration audit ledger.
- `4a00fd5939f0c19f461314b52747258e5ef67e19` — OCR review API.
- `deafa900ae63769d868cd3782936b3087a0952e5` — Needs Review UI.
- `bea4341ca41c12a255c74e8dd59d8e15344e09d8` — navigation.
- `ad5fd52d4afe6e812081e665ab36afbd30e2f256` — route.
- `6c31006a988db113eaf7e1fc0aa14c3ab35dfda6` — AppShell integration.
- `ee9fdd5ced2b176cdf0099b76245e58183eec11b` — spouse link and immutable audit migration.
- `6720ebec777b300d2b41e8a4dcd8c0662b6b88b3` — schema readiness gate.
- `5f8e9cd83277d36934ca8e00cc308f7003b765b8`, `407b6c6d98b42c769724cd9cbed8fca32752a0cc`, `0f127a42e406fa2488118f309846867db63acea1`, `7ff30725b2e25463d4c172c7c8705b13f5dacb0a` — canonical event spouse relation mapping/persistence.
- `4e5d63d56b003e1b127ce3a73d40ed82ccd30dcc`, `6d1c8049d4cc7e88974e735c2cdda480cedaa5e5`, `738a5f6a393a66451f6f12e95fe72d9cc743d2a2`, `b7b3fc512a5dc2023647f6d56feb027d46489811` — event-sheet export, UI wiring, spouse mapping, and export regression test.

### Bukti CI dan tes pada revisi ini

- Run `44914136464` dan beberapa run antara dibatalkan otomatis ketika commit baru masuk; status dibatalkan **bukan** hasil PASS maupun FAIL.
- Run terbaru pada commit `b7b3fc512a5dc2023647f6d56feb027d46489811`: `44914973972`; ketika catatan ini dibuat masih berjalan pada tahap instalasi dependensi. Belum ada hasil final build/lint/test untuk SHA ini.
- Tidak ada klaim bahwa API, UI, ekspor seluruh sheet, atau backtest sudah lulus hanya berdasarkan file/commit.

### Blocker dan verifikasi wajib yang masih terbuka

1. Jalankan seluruh CI sampai selesai pada satu SHA final; perbaiki seluruh build, lint, dependency gate, dan regression test yang gagal.
2. Jalankan migrasi 0007–0008 melalui guarded migration runner pada Neon Development yang ditetapkan; verifikasi ledger checksum, schema, FK, trigger audit, dan data count. Jangan jalankan di Production.
3. Audit ulang API review untuk memastikan setiap mutasi status + audit + promosi canonical atomik dalam transaksi; uji idempotency, status final, concurrency, CSRF/session, role, dan rollback. Jangan menerima hasil parsial.
4. Uji persetujuan field: hanya nilai canonical kosong yang dapat diisi; nilai sama tidak membuat perubahan; nilai berbeda harus tetap `NEEDS_CONFIRMATION`. Uji relasi Umat tunggal dan pasangan nikah.
5. Uji seluruh sheet relevan pada workbook asli, bukan hanya BAPTIS: pemetaan header per sheet, semua jenis peristiwa, batas kapasitas, formula, table, named range, drawing/chart, relasi OOXML, dan buka/round-trip workbook tanpa repair.
6. Jalankan end-to-end Development: review -> canonical -> reload -> ekspor; cocokkan jumlah dan relasi, tanpa overwrite dan tanpa orphan.
7. Perbarui dokumen ini lagi dengan SHA final, jumlah tes aktual, bukti CI, hasil migrasi Development, dan daftar blocker tersisa.

**Batas data:** belum ada persetujuan OCR massal atau promosi otomatis. Proposal yang belum direview tetap non-canonical. Tidak ada perubahan database Production atau deployment.



## Catatan revisi 1.16.8 — 22 November 2026 (atomic OCR review dan checksum migrasi)

### Implementasi transaksi OCR review

- Migrasi `0009_atomic_ocr_review.sql` membuat `dokumen_review_requests` dan fungsi PostgreSQL `apply_dokumen_review(...)`.
- Seluruh PATCH OCR review kini memanggil satu fungsi database dalam satu statement. Lock objek, pemeriksaan status final, validasi relasi, mutasi canonical/proposal, audit append-only, dan pencatatan idempotensi terjadi dalam transaksi PostgreSQL yang sama.
- API tidak lagi mengandalkan `SELECT ... FOR UPDATE` pada panggilan HTTP terpisah. PATCH wajib membawa `X-Request-Id`; request yang sama diputar ulang dengan respons terdahulu tanpa membuat audit atau mutasi kedua. Penggunaan ulang key untuk objek berbeda ditolak.
- Promosi FIELD hanya mengisi kolom canonical yang kosong. Nilai identik disetujui tanpa mengubah canonical. Nilai berbeda mempertahankan canonical dan mengalihkan proposal ke `NEEDS_CONFIRMATION`.
- MATCH dan DOCUMENT diproses atomik bersama audit. EVENT_PROPOSAL mengunci proposal dan subjek, memvalidasi pasangan, menghindari event duplikat, serta menulis pasangan pada `peristiwa.id_umat_pasangan`.
- Migrasi `0010_marriage_pair_review_guard.sql` mewajibkan kedua pihak untuk persetujuan perkawinan dan membuat deteksi duplikat mempertimbangkan pasangan, termasuk urutan subjek yang terbalik.
- Schema readiness gate kini memeriksa tabel request-idempotency, kolomnya, dan fungsi `apply_dokumen_review`.
- UI sudah mengirim UUID melalui `X-Request-Id`; API membatasi action yang sah berdasarkan jenis objek.

### Backtest Development

Pengujian langsung pada Neon Development menggunakan fixture sintetis di dalam blok rollback:
- FIELD canonical kosong berhasil diisi dan audit tercatat.
- Replay request yang sama mengembalikan respons sebelumnya; jumlah audit tidak bertambah.
- Konflik terhadap nama canonical yang telah terisi mempertahankan nilai lama dan menghasilkan `NEEDS_CONFIRMATION`.
- Trigger menolak UPDATE pada audit.
- EVENT_PROPOSAL membuat event dengan pasangan yang benar.
- Proposal event yang sama tidak membuat event duplikat.
- MATCH LINK dan DOCUMENT NEEDS_CONFIRMATION berhasil.
- Persetujuan perkawinan tanpa pasangan ditolak.
- Duplikat perkawinan dengan pasangan dalam urutan terbalik dikenali sebagai event yang sama.
- Semua fixture dibatalkan melalui rollback; pemeriksaan pascates menemukan 0 record sintetis tertinggal.

### Migrasi dan ledger Development

- Migrasi `0007`–`0010` tercatat pada ledger Development.
- Checksum SHA-256 diverifikasi dari isi file migrasi yang berada pada branch kerja.
- Ditemukan ledger `0006` menyimpan commit SHA lama, bukan checksum isi migrasi. Runner diperbaiki agar hanya mengadopsi nilai legacy yang tepat bila checksum SHA-256 isi file sama dengan nilai yang sudah diverifikasi; nilai lain tetap menyebabkan runner berhenti.
- Ledger Development untuk `0006` dinormalisasi ke SHA-256 isi file. Tidak ada data Umat/KK/Peristiwa canonical yang diubah oleh normalisasi ledger.
- Migrasi `0010` diterapkan pada Development saja. Production, `main`, dan deployment tidak disentuh.

### CI dan status

- CI sebelumnya pada commit `c2abf683dead14079f408f4fd971a1a959dd2f7a`: success.
- Perubahan atomic review, migrasi, schema gate, checksum runner, dan tes API berada pada branch `develop/production-readiness`.
- CI terbaru setelah perubahan schema gate berjalan pada run `44966635550`, commit `bf74a05932ba6d2d888c3fa8685def1909845af6`; status final wajib diperiksa sebelum acceptance fase ini.
- Tes database sintetis di atas lulus. Belum ada klaim concurrency load-test paralel atau full E2E UI→review→reload→ekspor pada catatan ini.

### Batas status fase

- Atomicity review, audit satu transaksi, idempotency, perlindungan canonical, dan validasi pasangan: **diimplementasikan; backtest DB sintetis lulus**.
- CI pada SHA akhir: **menunggu hasil run 44966635550**.
- Concurrency load-test paralel dan E2E UI→canonical→reload→ekspor: **masih perlu acceptance terpisah**.
- Fase P0–P6 keseluruhan, OCR massal KUB 1–4, rekonsiliasi seluruh dokumen, ekspor seluruh 17 sheet, backup/restore, dan final acceptance aplikasi: **tetap terbuka**.
- Tidak ada perubahan Production atau deployment.


### Addendum 1.16.9 — 22 November 2026 (race-condition idempotency)

- Audit lanjutan menemukan retry identik yang datang bersamaan dapat sama-sama melewati pemeriksaan idempotency sebelum lock objek diperoleh.
- Migrasi `0011_ocr_review_concurrent_idempotency.sql` menambahkan pemeriksaan ulang request-id setelah advisory lock per objek didapat. Retry yang menunggu transaksi pertama kini membaca respons yang sudah committed, bukan menjalankan mutasi ulang.
- Migrasi 0011 telah diterapkan pada Neon Development dan checksum SHA-256 dicatat pada ledger.
- Backtest sebelumnya untuk promosi FIELD, replay, konflik canonical, immutable audit, pasangan perkawinan, dan pencegahan duplikat tetap berlaku. Uji langsung tambahan khusus interleaving paralel belum berhasil dijalankan; karena itu klaim concurrency di sini didasarkan pada kontrol lock + recheck yang telah diimplementasikan, bukan load-test paralel.
- Tes parser migrasi ditambah untuk file 0009, 0010, dan 0011 agar function body PL/pgSQL tidak terpecah saat runner memproses migrasi.
- CI terbaru pada commit `99b247c1a3864b0cb4533e03179ed3a2a5b3ed95`, run `44966856957`, menunggu hasil final.

## Catatan revisi 1.17.0 — 22 November 2026 (keputusan final: aplikasi dahulu, OCR tindak lanjut)

- Atas instruksi eksplisit pemilik aplikasi, urutan kerja dibalik dari prioritas OCR menjadi prioritas penyelesaian aplikasi P0–P6 non-deployment agar petugas dapat segera bekerja.
- OCR massal KUB 1–4, ekstraksi arsip, kelengkapan hasil OCR, rekonsiliasi OCR, dan penutupan gap OCR **bukan blocker aplikasi dan bukan acceptance gate aplikasi**.
- Workflow audit manual melalui aplikasi wajib berfungsi tanpa bergantung pada hasil OCR. Petugas dapat membuka dokumen sumber, memeriksa/mengoreksi data, mengaitkan identitas, menyetujui/menolak, menandai konflik, dan melihat audit trail.
- Hasil OCR yang tersedia/menyusul menjadi item antrean tindak lanjut. Petugas melakukan audit dan keputusan melalui aplikasi. OCR boleh berjalan paralel hanya bila tidak menghambat penyelesaian aplikasi.
- Urutan utama: fondasi dan model data; workflow manual dan seluruh role; ekspor 17 sheet; integrasi; regression/security/E2E; backup/restore; UAT dan kesiapan operasional. P6 dibatasi pada release candidate/serah terima di branch pengembangan; tidak ada merge, deployment, atau perubahan Production.
- Aturan DB-wins, non-overwrite, NEEDS_CONFIRMATION, persetujuan manusia, dan audit trail tetap mengikat.
- Dokumen ini menjadi acuan utama yang mengesampingkan catatan sebelumnya yang menempatkan OCR massal sebagai prasyarat operasional.
- Implementasi dan acceptance fase tetap **belum dinyatakan selesai** hanya karena rencana ini diperbarui; setiap hasil harus dibuktikan pada commit dan tes aktual.

## Addendum 1.17.1 — 22 November 2026 (akses bukti scan dari profil Umat dan peristiwa)

### Keputusan UX wajib

- Profil/detail setiap Umat adalah titik akses utama bagi petugas untuk memeriksa bukti dokumen yang terkait dengan orang tersebut.
- Pada linimasa peristiwa di profil Umat, setiap peristiwa yang memerlukan bukti harus menampilkan dokumen scan terkait dan aksi **Buka/Lihat dokumen** secara langsung. Contoh: pada peristiwa BAPTIS, petugas dapat membuka scan Surat Baptis milik Umat yang bersangkutan tanpa mencari file secara terpisah.
- Kategori bukti dipetakan ke jenis peristiwa: BAPTIS → KARTU_BAPTIS; KOMUNI PERTAMA → KOMUNI_PERTAMA; KRISMA → KRISMA; PERKAWINAN GEREJANI/PEMBUBARAN → PERKAWINAN. Pemetaan ini adalah filter awal; petugas tetap dapat membuka seluruh Lampiran pada bagian Lampiran profil Umat.
- Dokumen harus dapat ditinjau inline/tab baru untuk PDF/gambar, dengan fallback unduh bila browser memblokir pembukaan tab. Jangan mengubah file sumber ketika membuka atau melihatnya.
- Jika bukti belum tersedia, tampilkan status yang jelas dan sediakan alur untuk menambahkan/mengaitkan scan ke Umat/peristiwa. Jangan membuat tautan palsu atau menganggap nama file sebagai bukti cocok.
- Dokumen sumber OCR yang berada di registry (dokumen_sumber) harus dapat dikaitkan ke Umat dan/atau peristiwa melalui relasi yang eksplisit dan dapat diaudit. Setelah relasi disahkan, dokumen tersebut harus muncul pada profil Umat dan peristiwa yang tepat. Matching nama otomatis hanya kandidat; hubungan ambigu wajib konfirmasi manusia.
- Akses file privat harus melewati otorisasi aplikasi dan URL akses sementara/stream terproteksi. Jangan menaruh credential atau URL object storage permanen di browser; verifikasi kepemilikan/relasi Umat dan role sebelum mengeluarkan akses.
- Review dari layar profil Umat/peristiwa harus mencatat aktor, waktu, status verifikasi, dan catatan. Keputusan review dokumen tidak otomatis mengubah nilai canonical kecuali melalui alur persetujuan yang sudah ditetapkan.

### Implementasi UI awal

- src/ui/screens/KartuUmat.tsx menampilkan bukti scan yang sudah terlampir pada Umat tepat di bawah setiap peristiwa yang relevan.
- Tombol membuka dokumen berdasarkan kategori lampiran: Baptis, Komuni Pertama, Krisma, dan Perkawinan. File dibuka dari data lampiran yang tersimpan pada Umat; bila popup diblokir, UI mengunduh file sebagai fallback.
- Implementasi ini baru mencakup lampiran yang sudah tersimpan pada u.lampiran. Registry dokumen_sumber dan file sumber yang masih berada di repositori/penyimpanan eksternal belum otomatis tersedia pada profil Umat; relasi registry-to-canonical dan secure document viewer tetap menjadi pekerjaan berikutnya sebelum UX bukti dinyatakan lengkap.
- Tidak ada perubahan data canonical, migrasi, Production, merge main, atau deployment pada perubahan UI ini.



## Addendum 1.17.2 — Petugas wajib dapat melihat scan asli pada UX verifikasi

Keputusan implementasi:
- Antrean OCR menampilkan pratinjau scan asli (gambar/PDF) langsung pada kartu dokumen, sebelum petugas menyetujui field, pencocokan Umat, atau proposal peristiwa.
- Detail Umat menampilkan tautan scan arsip untuk peristiwa terkait setelah relasi Umat dan proposal peristiwa berstatus APPROVED.
- Akses file harus melalui API terautentikasi dan URL object-storage sementara; jangan menampilkan bucket/object key atau URL permanen.
- Berkas sumber tetap immutable. Membuka/pratinjau scan tidak mengubah data canonical atau status review.
- Source scan disinkronkan dari source_path registry ke private object storage. Metadata sinkronisasi dicatat di storage_objects dengan owner_type='dokumen_sumber' dan owner_id=dokumen_sumber.id.
- Sinkronisasi dijalankan secara eksplisit pada Development dengan guard MIGRATION_TARGET=development dan EXPECTED_NEON_BRANCH_ID yang sesuai. Tidak boleh berjalan otomatis saat deployment dan tidak boleh mengarah ke Production.
- Dokumen hanya muncul pada timeline peristiwa jika match Umat dan proposal peristiwa telah disetujui, serta jenis/tanggal peristiwa cocok. Ambiguitas tetap perlu konfirmasi manusia.
- Jangan bundel seluruh folder scan ke serverless function. Inventory repository menunjukkan 789 berkas sekitar 1,06 GB; registry Development memuat 450 scan gambar sekitar 595 MB. Gunakan private object storage.

Implementasi branch:
- API GET /api/source-documents memeriksa sesi/role dan membuat signed URL 120 detik.
- OCR review UX menyediakan pratinjau gambar/PDF sumber.
- Kartu Umat menampilkan scan yang telah memiliki relasi Umat dan peristiwa yang disetujui.
- scripts/sync-source-documents-storage.js dan npm run storage:sync-source-docs menyiapkan sinkronisasi metadata/file ke object storage.
- Sinkronisasi arsip belum dijalankan; sampai selesai, pratinjau akan menampilkan status belum tersinkron. Ini tidak boleh ditutupi dengan fallback ke URL publik.


## Addendum 1.17.3 — 22 November 2026 (batas kapasitas Neon dan arsitektur storage scan)

### Keputusan kapasitas yang mengikat

**Total penggunaan storage database Neon untuk APPMI dibatasi maksimum 350 MB.** Batas ini berlaku untuk keseluruhan database, bukan hanya tabel metadata atau data aplikasi tertentu. Perhitungan kapasitas wajib memperhitungkan tabel, indeks, TOAST, dan overhead penyimpanan database yang dilaporkan oleh Neon. File scan asli tidak boleh dihitung sebagai bagian dari kapasitas database karena file tersebut wajib disimpan di object storage eksternal.

- Target operasional database: maksimum 300 MB.
- Peringatan kapasitas: mulai 280 MB.
- Status kritis: mulai 315 MB; hentikan pekerjaan yang menambah beban data non-esensial dan lakukan analisis kapasitas.
- Batas keras: 350 MB. Tidak boleh melanjutkan proses ingest/migrasi yang berpotensi melampaui batas ini sebelum optimasi atau keputusan kapasitas disetujui.
- Ambang ini adalah kebijakan internal proyek APPMI, bukan pernyataan tentang kuota paket Neon.
- Monitoring harus menggunakan ukuran database aktual (termasuk indeks/TOAST) dan metrik storage yang dilaporkan provider; jangan hanya menjumlahkan ukuran kolom atau tabel utama.
- Tidak boleh menghapus data kanonis, histori, atau audit trail untuk mengejar batas kapasitas. Optimasi harus melalui analisis indeks, duplikasi non-kanonis, retensi yang memang diizinkan, dan desain penyimpanan.

### Pemisahan database dan file scan

**Neon PostgreSQL hanya menyimpan data terstruktur dan metadata.** Contoh yang boleh disimpan di Neon:
- Data Umat, KK, peristiwa, relasi, hasil ekstraksi OCR, proposal, status review, dan audit trail.
- Metadata file: ID dokumen, owner type/ID, nama file, MIME type, ukuran byte, checksum bila tersedia, bucket, object key, status sinkronisasi, dan timestamp.
- Relasi eksplisit dan hasil persetujuan manusia yang menentukan dokumen boleh ditampilkan pada profil Umat/peristiwa.

**Binary file scan wajib berada di private object storage eksternal yang terpisah dari Neon.** Ini mencakup JPG/JPEG/PNG/PDF dari arsip KUB. Dilarang menyimpan binary scan di PostgreSQL melalui BYTEA, large objects, base64/JSONB, atau kolom lain. Dilarang pula mengunggah arsip scan sebagai bagian dari bundle Vercel/serverless function atau Git repository sebagai mekanisme runtime delivery.

### Pola penyimpanan dan akses

1. Object storage harus private-by-default; akses publik/anonymous dilarang.
2. API APPMI mengautentikasi petugas, memeriksa role dan relasi/izin dokumen, lalu memberikan signed URL berumur pendek atau melakukan streaming terproteksi. Bucket dan object key tidak boleh menjadi URL permanen yang terekspos ke UI.
3. Setiap objek memiliki object key deterministik berbasis ID dokumen, bukan nama file pengguna. Metadata storage_objects menghubungkan owner_type='dokumen_sumber' dan owner_id=dokumen_sumber.id.
4. File sumber diperlakukan immutable. Koreksi hasil OCR atau keputusan review tidak boleh mengganti binary sumber.
5. Sinkronisasi harus idempotent: verifikasi ukuran dan checksum sumber/objek; tulis atau perbarui metadata Neon hanya setelah upload dan verifikasi objek berhasil. Kegagalan upload tidak boleh menghasilkan metadata seolah-olah file tersedia.
6. Proses rekonsiliasi harus dapat mendeteksi (a) registry tanpa objek, (b) objek tanpa metadata, (c) ukuran/checksum berbeda, dan (d) source path hilang. Jangan menghapus objek otomatis saat rekonsiliasi.
7. Semua akses scan wajib tunduk pada autentikasi dan otorisasi. Preview tidak mengubah canonical data. Aktivitas akses/review harus dapat diaudit sesuai kebijakan audit aplikasi.
8. Jangan menjalankan sinkronisasi arsip massal sebelum konfigurasi bucket, credential, akses, kapasitas object storage, dan dry-run diverifikasi pada Development.

### Implementasi metadata dan monitoring

- Tabel storage_objects yang telah ada pada migration 0001_runtime_schema_reconciliation.sql menyimpan metadata objek (id, owner_type, owner_id, bucket, object_key, file_name, content_type, size, created_at); tabel ini tidak menyimpan isi file.
- Registry dokumen_sumber tetap menjadi sumber metadata dokumen dan source_path hanya menjadi lokasi sumber untuk proses sinkronisasi terkendali, bukan URL untuk browser.
- Tambahkan pemeriksaan kapasitas berkala yang mencatat pg_database_size(current_database()), ukuran tabel+indeks, dan metrik provider. Dashboard/health report harus menampilkan angka byte aktual, persentase terhadap 350 MB, dan status normal/peringatan/kritis.
- Monitoring tidak boleh menulis snapshot berulang tanpa batas ke database yang sedang dibatasi; gunakan metrik eksternal atau agregasi ber-retensi terbatas.
- Object storage mempunyai anggaran, lifecycle, backup/versioning, dan biaya tersendiri; kapasitas object storage tidak boleh disamakan dengan kapasitas Neon.

### Status dan batas acceptance

- Arsitektur pemisahan metadata Neon dan binary object storage ditetapkan sebagai keputusan wajib.
- Implementasi sinkronisasi file yang ada masih perlu ditingkatkan dengan checksum/HEAD verification dan rekonsiliasi sebelum dinyatakan aman untuk batch penuh.
- Pemeriksaan ukuran aktual Neon Development dan kapasitas object storage belum dapat dinyatakan selesai pada addendum ini; keduanya harus dibuktikan melalui pemeriksaan runtime dan konfigurasi provider tanpa menampilkan credential.
- Tidak ada binary scan yang boleh dimasukkan ke Neon untuk memenuhi UX pratinjau.
- Seluruh perubahan tetap pada branch pengembangan. Tidak ada merge ke main, deployment, atau perubahan Production.


### Implementasi lanjutan Addendum 1.17.3

- Migration 0012 menambahkan checksum SHA-256, waktu verifikasi, dan status sinkronisasi pada metadata storage_objects. Migration ini additive; tidak memindahkan atau menghapus data.
- Sinkronisasi scan menghitung SHA-256 lokal, mengunggah objek dengan metadata checksum, memeriksa ulang ukuran dan checksum melalui HEAD object, lalu baru menulis metadata berstatus VERIFIED ke Neon.
- API pratinjau hanya menyajikan objek yang berstatus VERIFIED; objek yang belum diverifikasi tidak boleh dianggap tersedia.
- Perintah pemeriksaan kapasitas read-only tersedia melalui npm run db:storage-budget. Perintah ini dibatasi untuk konfigurasi Development dan melaporkan ukuran database, persentase dari anggaran 350 MiB, status ambang, serta 20 relasi terbesar.
- Migration 0012 belum diterapkan pada Neon Development karena koneksi Neon dari sesi eksekusi ini ditolak autentikasi (HTTP 401). CI dan pemeriksaan runtime wajib selesai sebelum penerapan dan acceptance; Production tetap tidak disentuh.


## Addendum 1.17.4 — 22 November 2026 — Rekonsiliasi Neon Development, object storage, dan CI

### Bukti runtime Neon Development

Target pemeriksaan: project `tiny-band-97639755`, branch `br-billowing-cherry-a11u5dsk`, database `neondb`. Pemeriksaan hanya dilakukan pada branch Development tersebut.

- Branch berstatus `ready`; branch induk adalah `br-quiet-tooth-a1qh85gb`, tetapi tidak ada query tulis ke branch induk/Production.
- Ukuran database saat pemeriksaan: **23.101.440 byte / 22,03 MiB**, sekitar 6,29% dari batas internal 350 MiB; status NORMAL.
- Registry `dokumen_sumber`: 450 baris, 450 memiliki `source_path`.
- Sebelum penyiapan bucket: `storage_objects` memiliki 0 baris.
- Neon Object Storage tersedia pada branch Development. Bucket `appmi-source-documents` telah dibuat dengan akses **private**.
- Setelah verifikasi: kolom `checksum_sha256`, `verified_at`, `sync_status` tersedia; kedua constraint dan indeks owner/status terpasang.
- Migration ledger mencatat `0012_external_storage_integrity` dengan checksum SHA-256 `20021872396dbf026c490088b61903b102d1387febbdd5efcb7e2b5a129d8d93`.
- Belum ada objek yang diunggah dan belum ada row `storage_objects` berstatus VERIFIED. Sinkronisasi massal **belum dijalankan**.

### CI dan regression

- GitHub Actions run `44973073696`, commit `c3b93abcc7659ca385d38ca4ab17e9bf18b2201f`: **success**.
- TypeScript/production build, ESLint, dependency gate, workbook manifest artifact, unit/regression: lulus.
- Vitest: **30 test files, 168 tests passed, 0 failed**.
- Audit dependency pada run tersebut: **14 temuan (1 low, 13 moderate, 0 high, 0 critical)**. Gate saat ini hanya memblokir high/critical; temuan low/moderate tetap merupakan pekerjaan mitigasi, bukan dianggap hilang.
- Warning CI: beberapa GitHub Actions yang digunakan masih menargetkan Node.js 20 dan dipaksa ke Node.js 24 oleh runner. Perlu pembaruan versi action terpisah setelah kompatibilitas diuji.

### Blocker integrasi dan mitigasi berikutnya

1. Bucket private sudah ada, tetapi credential S3-compatible dan konfigurasi runtime belum dipasang/diuji. Jangan mengunggah scan sebelum jalur credential, endpoint, bucket, dan akses baca/tulis diuji pada Development.
2. API `source-documents` masih bergantung pada environment S3 dan belum memiliki bukti integration test terhadap bucket Neon baru. Pastikan API, script sync, dan presigned URL menggunakan konfigurasi/credential yang sama.
3. Lakukan dry-run inventory: jumlah registry, file lokal tersedia/hilang, ukuran aktual vs `file_size_bytes`, SHA-256, dan deteksi path traversal. Perbaiki mismatch sebelum upload.
4. Tambahkan rekonsiliasi objek dua arah (registry tanpa objek dan objek tanpa metadata), uji missing/mismatch/failure, dan jangan menghapus objek otomatis.
5. Tambahkan audit event saat scan dibuka, dengan actor, document ID, waktu, dan konteks relasi; jangan mencatat signed URL atau credential.
6. P0–P6 tetap belum final: request-time DDL/isolasi Preview, conflict resolution dan persistensi atomik, workflow dokumen manual, acceptance ekspor 17 sheet, UAT seluruh role, security/dependency review, backup/restore, E2E dan final acceptance masih perlu bukti terpisah.
7. Dependency triage dilakukan secara terisolasi: perbarui paket yang memiliki fix non-major, lalu backtest; untuk perubahan major `vite-plugin-pwa` jangan dilakukan tanpa audit kompatibilitas PWA/workbox dan regression khusus.

### Keputusan status

- Migration 0012: **diterapkan dan diverifikasi pada Neon Development**.
- Batas database 350 MiB: **terpenuhi pada pemeriksaan saat ini (22,03 MiB)**.
- Bucket private: **dibuat**, tetapi belum ada sinkronisasi objek.
- CI pada SHA `c3b93ab`: **lulus**; dependency low/moderate dan warning action masih terbuka.
- P0–P6: **BERJALAN / belum final acceptance**.
- OCR massal: tetap tindak lanjut non-blocking.
- `main`, deployment, dan Neon Production: **tidak diubah**.


## Addendum 1.17.5 — 22 November 2026 — Mitigasi paralel: rekonsiliasi konflik dan audit penyimpanan

### Implementasi rekonsiliasi konflik

- Ditambahkan layar `#/rekonsiliasi` dan navigasi **Rekonsiliasi Konflik**.
- Layar membaca snapshot lokal dari Dexie dan snapshot server beserta revision terbaru tanpa mengubah keduanya.
- Petugas dapat memilih snapshot server atau mengirim snapshot lokal menggunakan compare-and-swap (CAS). Tidak ada auto-merge.
- Pemilihan snapshot lokal tetap tunduk pada revision server; bila ada writer lain, server menolak CAS dan konflik harus diperiksa ulang.
- Pemilihan snapshot server memperbarui store dan salinan Dexie lokal setelah pilihan eksplisit.
- Regression navigation ditambah untuk memastikan route terdaftar dan judul halaman benar.
- Implementasi ini adalah mitigasi UI awal. UAT multi-tab, tes race dua writer nyata pada PostgreSQL, serta pengujian kegagalan IndexedDB/browser masih diperlukan.

### Temuan penyimpanan binary yang wajib ditangani

Audit source pada `api/state.js` menemukan bahwa jalur snapshot masih menghapus lalu memasukkan ulang tabel `lampiran`, termasuk kolom `data_base64`. Ini berpotensi menaruh binary scan di Neon dan bertentangan dengan batas kapasitas serta keputusan object storage Addendum 1.17.3.

- Temuan diklasifikasikan sebagai **BLOCKER P0/P2** untuk acceptance penyimpanan lampiran.
- Jangan melakukan ingest lampiran binary besar melalui snapshot API.
- Migrasi aman memerlukan alur unggah ke private object storage, metadata-only di Neon, validasi owner/role, checksum/size verification, serta kompatibilitas baca untuk data lampiran yang sudah ada.
- Jangan menghapus atau mengubah lampiran lama secara otomatis. Inventarisasi jumlah, ukuran, dan relasi terlebih dahulu; setiap migrasi harus mempertahankan akses dan audit.
- Credential bucket belum dipasang ke runtime dan belum ada objek VERIFIED; karena itu integrasi upload/download belum dapat dinyatakan siap.

### Audit P0/P1/P3 paralel

- Pemeriksaan source pada `api/state.js` dan `api/emergency.js` menunjukkan keduanya memanggil `assertSchemaReady()` yang bersifat read-only; tidak ditemukan request-time CREATE/ALTER pada dua endpoint tersebut. Audit seluruh API route dan seluruh jalur database tetap diperlukan sebelum blocker request-time DDL dinyatakan tertutup.
- Persistensi Dexie menggunakan satu transaksi read-write untuk seluruh object store dan telah memiliki tes rollback runtime berbasis fake IndexedDB. Ini belum menggantikan tes browser nyata lintas tab.
- `api/state.js` memakai transaksi SQL dan row lock revision untuk CAS. Tes API menguji stale revision melalui error simulasi; real PostgreSQL concurrency/backtest dua writer masih terbuka.
- Dokumen ekspor menyatakan call-path saat ini baru memetakan DATA UMAT, DATA KK, dan REKAP LINGKUNGAN; 17-sheet export dan workbook round-trip tetap blocker P3 sampai fixture biner authoritative tersedia.

### Status

- Rekonsiliasi konflik: **UI awal diimplementasikan; menunggu CI dan UAT**.
- Binary lampiran di Neon: **blocker terkonfirmasi; belum diperbaiki**.
- P0/P1/P3: **masih berjalan**; tidak ada klaim acceptance.
- Neon Development tetap 22 MB-an pada pemeriksaan terakhir; tidak ada binary scan baru yang diunggah.
- Production, main, dan deployment tidak disentuh.


## Addendum 1.17.6 — 22 November 2026 — Mitigasi persistensi lampiran, audit akses scan, workbook round-trip, dan CAS runtime

### CI dan baseline

- CI run 44976247127, SHA 02ad55fdb5e7e119a5a4ab95c051327842e788ed: **success** untuk seluruh quality gates (TypeScript/build, ESLint, dependency gate, workbook manifest, dan unit/regression).
- Setelah baseline tersebut, ditambahkan test round-trip 17 sheet, audit akses dokumen sumber, dan jalur metadata-only lampiran. CI untuk rangkaian perubahan terbaru masih berjalan; status lulus belum boleh diklaim sampai run pada SHA terbaru selesai.

### Lampiran — mitigasi binary Neon

- toRemoteSerializable() sekarang mengirim metadata lampiran tanpa ArrayBuffer; serializer lokal tetap lossless.
- Autosave menulis snapshot lengkap ke Dexie terlebih dahulu, baru menyinkronkan snapshot metadata-only ke Neon.
- Saat pemuatan, binary lokal hanya dipasangkan kembali ke metadata remote dengan ID lampiran dan pemilik yang sama. Tidak ada penggabungan record atau resurrect metadata lokal yang telah dihapus di server.
- API state menulis data_base64 = NULL untuk lampiran Umat dan KK dan menandai sumber remote sebagai metadata-only. API emergency juga menghilangkan binary sebelum menyimpan JSONB.
- Validasi snapshot menerima metadata-only tanpa payload; sumber lokal tetap wajib memiliki payload lengkap dan ukuran yang cocok.
- UI menonaktifkan tombol unduh bila binary tidak tersedia pada perangkat dan memberi tahu operator. File yang belum diunggah ke object storage tidak diklaim tersedia lintas perangkat.
- Verifikasi runtime Development pada saat audit: tabel lampiran 0 baris, binary lampiran 0, storage_objects VERIFIED 0. Tidak ada file lama yang dihapus atau dipindahkan.
- **Batasan tersisa:** integrasi unggah/unduh lampiran ke private object storage belum selesai karena credential dan konfigurasi runtime belum tersedia/teruji. Lampiran baru saat ini tetap lokal pada perangkat pengunggah; metadata dapat tersinkron, tetapi file tidak tersedia di perangkat lain. Ini masih blocker acceptance P0/P2.

### Audit akses dokumen sumber

- Ditemukan jalur fileId langsung tanpa konteks Umat/peristiwa yang dapat melewati pemeriksaan relasi review. Jalur itu dihapus; permintaan membuka scan wajib membawa umatId dan eventId, lalu lolos relasi APPROVED untuk Umat dan peristiwa serta objek storage VERIFIED.
- Ditambahkan migration 0013_source_document_access_audit, tabel append-only source_document_access_audit, dan indeks actor/document berdasarkan waktu.
- Migration 0013 diterapkan pada Neon Development br-billowing-cherry-a11u5dsk; ledger diverifikasi dengan checksum SHA-256 7ca3788e75a3874871531992a9aaa802b26b63297efe8108620263259bb66c0e.
- API mencatat actor, document ID, Umat ID, event ID, dan waktu sebelum mengirim redirect signed URL 120 detik. Jika audit insert gagal, URL tidak dilepas.
- Regression test mencakup akses tanpa konteks, role, skema, objek belum tersinkron, daftar hasil review approved, dan audit sebelum redirect.
- Tabel audit kosong saat verifikasi runtime karena belum ada akses scan yang dilakukan melalui jalur baru.

### Rekonsiliasi konflik — concurrency runtime

- Pada Neon Development dibuat tabel probe sementara khusus pengujian dengan revision awal 0.
- Dua operasi CAS PostgreSQL dijalankan serentak menggunakan pola SELECT ... FOR UPDATE dan update bersyarat revision 0.
- Hasil: satu writer berhasil mengubah revision menjadi 1; writer kedua menerima SQLSTATE 22012 (division by zero), sesuai pemetaan API menjadi HTTP 409.
- Revision akhir diverifikasi 1 dan tabel probe sementara dihapus setelah pengujian.
- Ini membuktikan perilaku row-lock/CAS PostgreSQL pada pola yang digunakan, bukan pengganti UAT browser multi-tab atau tes end-to-end dua request melalui deployment runtime.

### Workbook 17 sheet

- Ditambahkan regression round-trip yang membandingkan manifest sebelum/sesudah ekspor.
- Test memeriksa jumlah/nama/visibilitas 17 sheet, tabel/chart/drawing, jumlah formula setiap sheet, serta memastikan XML sheet di luar daftar sheet data yang memang diubah tetap identik.
- Fixture authoritative yang digunakan adalah public/template/Form_Statistik_Umat.xlsx; hasil test menunggu CI terbaru.

### Status acceptance

- CI baseline sebelum perubahan terbaru: **lulus**; CI rangkaian terbaru: **menunggu**.
- CAS PostgreSQL primitive: **lulus uji serentak Development**; UAT multi-tab/browser masih terbuka.
- Source document access: **akses langsung tanpa konteks ditutup; audit table dan migration aktif di Development**.
- Binary lampiran di Neon: **jalur sinkronisasi baru metadata-only; binary tidak lagi ditulis oleh API state/emergency**. Object storage upload/download belum terintegrasi; cross-device file availability belum terpenuhi.
- Workbook round-trip 17 sheet: **test ditambahkan; menunggu CI**.
- P0–P6: **belum final acceptance**.
- Branch pengembangan tetap develop/production-readiness; main, Production, dan deployment tidak disentuh.


## Addendum 1.17.7 — 22 November 2026

### Perubahan kode dan database pada develop/production-readiness

1. **Pratinjau dokumen sumber**
   - Endpoint source-documents mendukung pratinjau fileId-only hanya untuk admin yang terautentikasi.
   - File harus terdaftar dan memiliki storage object berstatus VERIFIED.
   - Akses pratinjau dicatat dengan access_context REVIEW_PREVIEW sebelum URL sementara dilepas.
   - Akses bukti peristiwa yang telah disetujui tetap menggunakan access_context APPROVED_EVENT.
   - Migration 0015 membuat konteks audit eksplisit dan memperbolehkan pasangan Umat/peristiwa bernilai NULL hanya untuk konteks pratinjau.

2. **Konsistensi review OCR**
   - Migration 0016 menambahkan unique index untuk membatasi satu pengaitan Umat berstatus APPROVED per dokumen.
   - Migration 0016 juga menambahkan unique index identitas peristiwa OCR berdasarkan jenis, pasangan Umat yang dinormalisasi, dan tanggal.
   - API memetakan pelanggaran unique constraint sebagai konflik 409; tidak ada data canonical yang ditimpa.
   - Migration 0017 menambahkan indeks created_at/id dan API/UI memakai cursor pagination 100 dokumen per halaman; batas API 1–250.
   - Pemeriksaan schema readiness kini mensyaratkan constraint audit dan indeks concurrency/pagination tersebut.

3. **Lampiran dan sinkronisasi storage**
   - Serializer snapshot menghapus payload biner untuk lampiran Umat maupun KK, tetapi mempertahankan metadata.
   - Script migrasi dan sinkronisasi memverifikasi identitas Neon branch dan nama database dari koneksi aktual; label environment saja tidak cukup.
   - Status MISSING, FAILED, dan MISMATCH dicatat secara eksplisit. Status MISMATCH tidak ditimpa menjadi FAILED oleh penanganan error umum.
   - Tidak ada source scan yang diunggah pada sesi ini.

4. **Ekspor workbook**
   - Workbook resmi memiliki 17 worksheet dan 13 defined-name FilterData.
   - Pengujian ekspor mempertahankan 13 defined names serta memverifikasi perluasan rentang DATA UMAT ke AA2001 dan DATA KK ke L501.
   - Jenis legacy MUTASI dimasukkan ke pemetaan sheet MUTASI.
   - KRISMA dan PINDAH ALAMAT belum mempunyai tujuan yang terverifikasi pada kontrak workbook 17-sheet. Ekspor dihentikan dengan pesan eksplisit jika jenis yang belum dipetakan ditemukan; data tidak boleh dihilangkan diam-diam.

### Rekonsiliasi Neon Development

- dokumen_sumber: 450; pipeline DISCOVERED 423, NEEDS_REVIEW 23, CATEGORY_MISMATCH 4.
- review_status: 450 PENDING.
- dokumen_ocr_field: 184 baris pada 26 dokumen.
- dokumen_umat_match: 33 kandidat pada 27 dokumen.
- dokumen_peristiwa_proposal: 30 proposal pada 21 dokumen.
- dokumen_review_requests: 0; dokumen_review_audit: 0; source_document_access_audit: 0.
- storage_objects: 0. Bucket appmi-source-documents tersedia dan private, tetapi belum berisi objek.
- Tabel peristiwa memuat 312 KRISMA, 82 MUTASI, dan 1 PINDAH ALAMAT. MUTASI telah dipetakan; 313 peristiwa KRISMA/PINDAH ALAMAT masih menjadi blocker pemetaan ekspor.
- Repository tree memuat 789 file di bawah direktori sumber KUB; keberadaan file di GitHub belum berarti file sudah tersinkron ke object storage.

### Guardrail dan status acceptance

- Migration 0015, 0016, dan 0017 telah diterapkan pada Neon Development dan checksum ledger diverifikasi.
- Append-only triggers pada source_document_access_audit tetap aktif.
- Production database dan main tidak diubah.
- Vercel/deployment dilewati sesuai instruksi; tidak ada deployment yang dijalankan.
- Pada commit kode 7a8800cc, TypeScript/build, ESLint, dependency vulnerability gate, dan workbook manifest telah lulus. Unit/regression suite masih berjalan saat addendum ini dicatat; hasil akhirnya wajib diperiksa sebelum acceptance.
- APPMI tetap berstatus aktif. P0–P6 belum dinyatakan final acceptance. Pratinjau scan, OCR massal, dan rekonsiliasi seluruh dokumen masih bergantung pada sinkronisasi object storage Development dan penyelesaian pemetaan workbook.



## Addendum 1.17.8 — 22 November 2026
### Penutupan struktur workbook dan ekspor Excel

**Status implementasi:** selesai pada branch `develop/production-readiness`, commit `6ac807814ecfba40598b71cbbfc3725586f62265`. Tidak mengubah `main`, Neon Production, atau menjalankan deployment.

#### 1. Kontrak struktur workbook

- Mempertahankan tepat **17 worksheet**, **13 Excel Tables**, dan **13 defined names** dari template resmi.
- Menambahkan skema kanonis `src/export/workbook-schema.ts` untuk urutan sheet dan header tabel. Audit manifest sekarang merekam header sel, nama kolom Table, referensi tabel, formula, validasi, drawing, defined names, dan preview baris.
- CI menguji kesesuaian setiap kolom Excel Table terhadap skema kanonis.

**DATA UMAT — 27 kolom (A:AA)**

A ID Umat; B ID KK; C Nama Lengkap; D Jenis Kelamin; E Tanggal Lahir; F Umur 31/12/2026; G Agama; H Lingkungan; I Basis/Stasi; J Daerah/Desa; K Status Umat; L Tanggal Baptis; M Paroki/Gereja Baptis; N No Buku Baptis; O Tanggal Komuni I; P Paroki/Gereja Komuni I; Q Tanggal Krisma; R Paroki/Gereja Krisma; S Pendidikan Terakhir; T Profesi; U Golongan Darah; V NIK; W No KK; X Telp/HP; Y Email; Z Keterangan; AA KUB.

**DATA KK — 12 kolom (A:L)**

A ID KK; B Nama KK; C Alamat; D Kelurahan; E Lingkungan; F Basis/Stasi; G Telp/HP; H Email; I Status Perkawinan; J Tanggal Input; K Keterangan; L KUB.

KUB menjadi kolom tabel sungguhan, termasuk filter, header, style, dan validasi dropdown; bukan sekadar sel tambahan di luar Table.

#### 2. Pemetaan peristiwa

| Sumber peristiwa | Tujuan ekspor |
|---|---|
| BAPTIS | Sheet BAPTIS dan ringkasan tanggal, paroki, nomor buku pada DATA UMAT L:N |
| KOMUNI PERTAMA | Sheet KOMUNI PERTAMA dan ringkasan DATA UMAT O:P |
| KRISMA | Ringkasan DATA UMAT Q:R; template resmi tidak memiliki sheet KRISMA tersendiri |
| DITERIMA MASUK | Sheet DITERIMA MASUK, termasuk asal gereja dan status tanpa baptis |
| MUTASI / MUTASI_KELUAR / MUTASI_MASUK | Sheet MUTASI, termasuk arah, rute, asal/tujuan, paroki/keuskupan |
| PINDAH ALAMAT | Sheet MUTASI; riwayat alamat lama/baru dan KUB lama/baru dipertahankan |
| PINDAH AGAMA | Sheet PINDAH AGAMA, termasuk agama baru |
| PERKAWINAN GEREJANI | Sheet PERKAWINAN GEREJANI, termasuk pasangan dan kategori agama pasangan |
| PEMBUBARAN | Sheet PEMBUBARAN, termasuk pasangan dan pelaksanaan lewat |
| PERMINYAKAN SUCI | Sheet PERMINYAKAN SUCI |
| KEMATIAN | Sheet KEMATIAN |
| SEMINARI BIARA | Sheet SEMINARI BIARA, termasuk jalur, status, dan tanggal mulai/status |

Semua jenis peristiwa yang dikenal mempunyai tujuan eksplisit. Jenis yang tidak dikenal membuat ekspor gagal secara aman; tidak ada lagi penghilangan diam-diam. Jenis MUTASI legacy dipetakan ke sheet MUTASI dan pilihan dropdown Pindah Alamat ditambahkan.

#### 3. Dropdown dan relasi

- Jenis kelamin dinormalisasi ke nilai workbook Pria/Laki-laki atau Wanita/Perempuan.
- Status Perkawinan DATA KK menggunakan daftar kategori pasangan yang benar, bukan daftar agama.
- Daftar Lingkungan disesuaikan dengan Settings; nama lingkungan khusus ditambahkan ke LIST bila belum ada.
- Daftar KUB dibangun dari Settings.daftarKUB pada kolom tersembunyi LIST dan menjadi sumber dropdown DATA UMAT AA serta DATA KK L.
- Validasi juga mencakup Agama, Status Umat, rute/jenis mutasi, agama baru, kategori agama pasangan, pelaksanaan pembubaran, serta jalur/status seminari.
- Form Umat, KK, dan Peristiwa diperluas agar petugas dapat memasukkan data yang memang mempunyai kolom pada workbook.

#### 4. Integritas dan ketepatan workbook

- Tanggal ditulis sebagai Excel date serial, bukan teks bebas; cache formula umur, rekap, dan status diperbarui serta workbook meminta full recalculation.
- Formula template dipertahankan; kolom KUB, filter, Table references, defined names, dan style diperluas secara konsisten.
- Ekspansi sheet peristiwa membuat baris baru dengan style baris contoh. Penulisan juga menangani baris OOXML self-closing tanpa membuat nomor baris ganda.
- ID Umat/KK dipetakan berdasarkan suffix ID yang stabil. Duplikasi suffix, foreign key yatim, pasangan kosong/sama dengan dirinya sendiri, duplikasi ringkasan sakramen, nilai dropdown invalid, dan kapasitas tabel yang terlampaui ditolak.
- Ekspor tidak memotong data ketika sheet penuh. Kapasitas KOMUNI PERTAMA diuji hingga 221 baris dan overflow 1.001 peristiwa ditolak terhadap kapasitas 1.000.
- REKAP LINGKUNGAN memperbarui nama lingkungan dan cache jumlah KK/umat aktif.
- PETUNJUK menjelaskan lokasi ringkasan KRISMA dan riwayat PINDAH ALAMAT.

#### 5. Batas kontrak yang tetap eksplisit

Workbook statistik resmi tidak mempunyai kolom untuk seluruh atribut internal APPMI. Field seperti RT/RW, kode pos, kecamatan, kabupaten/provinsi, tempat lahir, beberapa atribut keluarga, dan payload lampiran bukan bagian dari kontrak 17-sheet. Field di luar kontrak ditampilkan sebagai peringatan pemetaan; lampiran dokumen tidak disisipkan ke workbook statistik. Data tersebut tetap berada pada model/sumber dokumen APPMI dan tidak boleh dianggap sudah diekspor oleh workbook ini.

#### 6. Hasil verifikasi

CI GitHub Actions run `44995626534` — **success**:
- TypeScript dan production build: PASS.
- ESLint: PASS.
- Dependency vulnerability gate: PASS.
- Workbook manifest generation dan upload: PASS.
- Unit/regression: **30 test files, 196 tests, seluruhnya PASS**.
- Seluruh test ekspor dan manifest lulus, termasuk 17-sheet round-trip, pemetaan semua event sheet, KUB/lingkungan dropdown, style row expansion, self-closing row, validasi foreign key, duplikasi, dan overflow.

**Batas operasional:** perubahan hanya pada branch kerja. Vercel/deployment tetap dilewati untuk pemulihan kuota. Neon tidak diubah dalam tahap ekspor ini; Production dan `main` tidak disentuh. Final acceptance keseluruhan APPMI P0–P6 tetap terpisah dari keberhasilan ekspor Excel.

## Addendum 1.17.9 — 22 November 2026 — Runtime audit read-only setelah penutupan ekspor

### Lingkup dan keselamatan
- Audit dilakukan read-only pada Neon Development project `tiny-band-97639755`, branch `appmi-development-2026-11-20` / `br-billowing-cherry-a11u5dsk`, database `neondb`.
- Tidak ada INSERT, UPDATE, DELETE, DDL, migrasi, upload dokumen, atau perubahan bucket yang dilakukan dalam audit ini.
- `main`, Neon Production, dan deployment tidak disentuh.

### Hasil runtime yang terverifikasi
- Identitas koneksi: database `neondb`, branch ID tepat `br-billowing-cherry-a11u5dsk`.
- Ukuran database: **23.306.240 byte (sekitar 22,23 MiB)**; masih di bawah anggaran internal 350 MiB.
- Data canonical: **314 Umat, 95 KK, 2.001 Peristiwa, 0 riwayat pindah alamat**.
- Pemeriksaan integritas: **0 ID duplikat** pada Umat/KK/Peristiwa; **0 FK yatim** untuk relasi Umat→KK, Peristiwa→Umat, dan Peristiwa→pasangan.
- Migration ledger memuat seluruh versi **0001–0017** dengan checksum dan waktu penerapan.
- Dokumen sumber: **450** baris; seluruhnya memiliki `source_path`. Distribusi pipeline: DISCOVERED 423, NEEDS_REVIEW 23, CATEGORY_MISMATCH 4; seluruh 450 masih berstatus review PENDING.
- OCR/review: 184 field OCR, 33 kandidat relasi Umat, 30 proposal peristiwa; 0 relasi Umat APPROVED, 3 proposal peristiwa APPROVED. `dokumen_review_audit` dan `source_document_access_audit` masing-masing masih 0 baris pada saat pemeriksaan.
- Object storage: layanan Neon Object Storage aktif dan bucket `appmi-source-documents` tersedia dengan akses **private**; namun `storage_objects` = **0**, termasuk objek VERIFIED = **0**.
- Lampiran aplikasi: 0 baris dan 0 payload `data_base64` pada tabel `lampiran`; tidak ditemukan binary lampiran di Neon.
- Akun/sesi: `app_users` = 0 dan `user_sessions` = 0 pada saat pemeriksaan. Ini bukan bukti kegagalan autentikasi, karena akun dibuat pada alur login yang berhasil; namun login dan UAT dengan konfigurasi runtime yang sebenarnya belum dibuktikan.
- Riwayat peristiwa tetap memuat tanggal kosong pada sejumlah jenis event. Ini adalah fakta data existing yang harus dipertahankan; tanggal tidak boleh ditebak atau diisi massal tanpa bukti.

### Penilaian blocker dan status fase
1. **P0 — integritas database:** pemeriksaan jumlah, ID, dan FK dasar lulus pada snapshot Development ini. Backup/restore masih belum terbukti melalui uji pemulihan. Jalur penyimpanan dokumen juga belum operasional lintas perangkat.
2. **P2 — review manual dokumen:** API review OCR dan fungsi transaksi database tersedia, tetapi pratinjau dokumen sumber hanya mengizinkan objek VERIFIED. Karena belum ada satu pun objek pada bucket/registry, petugas belum dapat memeriksa scan melalui jalur pratinjau aplikasi. Ini blocker operasional yang harus ditutup; tidak menjadikan OCR massal sebagai prasyarat.
3. **P3 — ekspor Excel:** implementasi dan regression CI pada Addendum 1.17.8 lulus. Pemeriksaan visual membuka hasil ekspor dengan Excel/LibreOffice, memeriksa layout/cetak, dan memastikan tidak ada repair warning tetap **belum dilakukan**; P3 belum final accepted.
4. **P4–P6:** integrasi lintas role, E2E, security, restore, UAT, dan serah terima belum boleh dinyatakan lulus hanya dari CI ekspor.

### Langkah kerja berikutnya
- Selesaikan jalur upload → verifikasi HEAD ukuran/SHA-256 → registrasi VERIFIED → preview/download private untuk dokumen sumber pada Development; lakukan dry-run inventory terhadap seluruh 450 source path terlebih dahulu dan jangan mengunggah file yang tidak lolos validasi.
- Buktikan alur review manual end-to-end untuk dokumen tanpa OCR, termasuk koreksi metadata, link Umat, konflik, approval/rejection, dan audit trail.
- Verifikasi login dan role dengan konfigurasi Development yang sebenarnya; kemudian lakukan UAT.
- Lakukan restore drill yang aman pada target non-production yang diizinkan, tanpa mengganti branch Development aktif atau menyentuh Production.
- Selesaikan pemeriksaan visual workbook 17 sheet menggunakan file ekspor nyata; bila runtime lokal/artefak workbook tidak tersedia, jangan menyatakan pemeriksaan ini lulus.
- Lanjutkan full regression/security/E2E pada satu HEAD final setelah blocker operasional ditutup.

**Kesimpulan:** integritas relasi database dasar pada Development terverifikasi, tetapi APPMI belum final acceptance. Blocker nyata saat ini adalah penyimpanan/pratinjau dokumen sumber yang belum mempunyai objek VERIFIED, bukti login/UAT, restore drill, dan pemeriksaan visual workbook. OCR massal tetap tindak lanjut non-blocking.

## Addendum 1.17.10 — 22 November 2026 — Review manual tanpa OCR, recovery clone, dan kesiapan sinkronisasi private storage

### Implementasi
- `scripts/sync-source-documents-storage.js` diperketat:
  - koneksi harus mengidentifikasi Neon Development branch `br-billowing-cherry-a11u5dsk` dan database `neondb`;
  - bucket dipatok ke `appmi-source-documents` dan endpoint S3 Development yang terverifikasi;
  - ukuran file harus sama dengan `file_size_bytes`;
  - Git blob SHA-1 harus sama dengan `source_file_sha` pada registry sebelum upload;
  - SHA-256 lokal dibandingkan dengan metadata SHA-256 dan Content-Length hasil HEAD setelah upload;
  - hanya setelah seluruh verifikasi berhasil, record `storage_objects` ditulis sebagai `VERIFIED`;
  - mismatch tidak boleh diturunkan menjadi FAILED oleh error handler; mismatch tetap terlihat dan batch berakhir non-zero;
  - log tidak lagi menampilkan source_path yang berisi nama pribadi.
- Workflow `.github/workflows/sync-source-documents-storage.yml` ditambahkan untuk menjalankan dry-run inventory, lalu upload ke bucket private Development. Workflow tidak memakai Vercel dan tidak memiliki akses untuk mengubah Production.
- `OcrNeedsReview.tsx` menampilkan tindakan review tingkat dokumen: approve, reject, atau needs confirmation. Tindakan ini secara eksplisit tidak menyetujui field OCR dan tidak mengubah canonical Umat; sehingga dokumen yang tidak memiliki hasil OCR tetap dapat diperiksa manusia.
- Regression test API ditambahkan untuk aksi `DOCUMENT/APPROVE` tanpa field OCR.

### Rekonsiliasi inventory sumber — dry-run read-only
- Registry Development: **450 dokumen** dengan source_path di direktori sumber KUB.
- File GitHub tree: **1.053 blob**.
- Cocok sempurna antara source_file_sha Git blob dan file_size_bytes: **449/450 (99,78%)**.
- Missing path: **0**.
- Mismatch SHA/ukuran: **1**.
- Satu mismatch tidak diubah otomatis dan tidak boleh diunggah sebagai VERIFIED sampai sumber diperiksa. Data registry dan berkas repo tetap dipertahankan.
- Pembagian registry: KUB 1 = 178, KUB 2 = 272. Inventory ini tidak mengubah status OCR/review.

### Status workflow upload
- Workflow run `45000408637` berhenti aman pada preflight sebelum upload karena GitHub Actions tidak menerima nilai `DATABASE_URL`, `AWS_ACCESS_KEY_ID`, dan `AWS_SECRET_ACCESS_KEY`; ketiganya kosong pada environment run.
- Langkah upload/HEAD/registrasi VERIFIED **tidak dijalankan**. Tidak ada objek storage yang ditulis, tidak ada record `storage_objects` yang dibuat, dan tidak ada kredensial yang ditebak.
- Agar workflow dapat dijalankan, environment/repository GitHub harus menyediakan secrets `APPMI_DEV_DATABASE_URL`, `NEON_STORAGE_ACCESS_KEY_ID`, dan `NEON_STORAGE_SECRET_ACCESS_KEY` (atau nama fallback yang didefinisikan workflow). DATABASE_URL harus menunjuk tepat ke Development branch yang dipatok; guard runtime menolak branch/database lain.
- Setelah secrets tersedia, jalankan workflow `Sync APPMI source documents to private Neon storage` secara manual. Dry-run wajib menyelesaikan inventory; upload hanya dapat menandai VERIFIED setelah verifikasi HEAD ukuran dan SHA-256 berhasil. Satu mismatch yang ditemukan harus tetap non-VERIFIED.

### Review manual tanpa OCR — bukti transaksi Development
- Fungsi `apply_dokumen_review` diuji pada Neon Development menggunakan dokumen probe sementara tanpa baris OCR.
- Aksi DOCUMENT/APPROVE mengembalikan status APPROVED, `canonicalChanged=false`, dan membuat satu audit row dalam transaksi uji.
- Seluruh probe document, audit, dan idempotency request di-rollback; pemeriksaan pasca-uji memastikan ketiganya **0**. Tidak ada data umat atau dokumen asli yang dimodifikasi.
- API test untuk DOCUMENT/APPROVE tanpa OCR ikut lulus pada CI.

### Recovery / restore drill
- Dibuat clone branch `appmi-development-recovery-drill-2026-11-22` dari Development. Clone READY dan dibandingkan dengan Development melalui row count serta digest konten terurut.
- Sembilan tabel cocok persis: `umat` 314, `kk` 95, `peristiwa` 2.001, `dokumen_sumber` 450, `dokumen_ocr_field` 184, `dokumen_umat_match` 33, `dokumen_peristiwa_proposal` 30, `schema_migrations` 17, dan `storage_objects` 0.
- Snapshot restore terpisah dari snapshot root 20 Nov juga berhasil membuat branch isolasi, tetapi snapshot tersebut lebih tua dari rangkaian OCR migrations dan tidak memiliki tabel `dokumen_sumber`. Ini hanya membuktikan layanan restore snapshot dan pemulihan tabel inti; bukan PITR snapshot penuh dari Development terbaru.
- Tidak ada branch aktif, Production, atau main yang diganti. Clone recovery dipertahankan sebagai bukti sampai review akhir.

### Security / regression
- Audit statis terhadap **15 API JavaScript files** tidak menemukan request-time CREATE/ALTER/DROP TABLE/INDEX/TYPE/FUNCTION/TRIGGER/SCHEMA.
- CI run `45000646066`, commit `4d3be667028019b6eacfed92648834045369e927`: **success**; 30 test files, **197/197 tests PASS**, TypeScript/build PASS, ESLint PASS, dependency gate high/critical PASS, workbook manifest artifact PASS.
- npm install melaporkan 14 advisory low/moderate; gate high/critical lulus. Advisory low/moderate tetap perlu triage terpisah sebelum sign-off keamanan final.
- Tidak ada deployment, merge ke main, atau perubahan Neon Production.

### Status acceptance setelah Addendum 1.17.10
- P0: integritas data dan recovery clone Development lulus; full PITR snapshot dari Development terbaru belum terbukti.
- P1: regression Dexie tersedia; browser multi-tab UAT masih terbuka.
- P2: manual document review tanpa OCR terimplementasi dan diuji pada fungsi database; upload 449 sumber yang cocok belum berjalan karena secrets belum tersedia; 1 mismatch dikarantina; preview/download nyata belum teruji.
- P3: workbook contract dan 17-sheet regression CI lulus; pemeriksaan visual Excel/LibreOffice masih terbuka.
- P4: import/navigation unit acceptance lulus; UAT seluruh layar dan role belum dilakukan.
- P5: auth/session/security gates pada CI lulus untuk high/critical; live login/role UAT dan triage low/moderate masih terbuka.
- P6: CI full regression pada HEAD ini lulus; final acceptance keseluruhan tetap BLOCKED oleh upload/preview dokumen, mismatch sumber, PITR penuh, visual workbook, dan UAT/E2E browser.

## Addendum 1.17.11 — 22 November 2026 — LibreOffice workbook smoke and source mismatch root-cause refinement

### Generated workbook visual / round-trip evidence
- CI run `45001942865` generated synthetic workbook artifact `appmi-workbook-manifest` (artifact ID `14745864159`) from the current 17-sheet patcher using synthetic-only records: 1 KK, 1 Umat, 1 BAPTIS event. No parish personal data was used in this smoke fixture.
- LibreOffice 25.2.3.2 opened the generated XLSX and converted it to PDF without repair/error output.
- The generated workbook contains exactly **17 worksheets**, **13 Excel Tables**, and **8,414 formulas**; DATA UMAT has 27 headers and DATA KK 12 headers. The synthetic Umat and KUB values survived.
- LibreOffice round-trip save to XLSX was reopened with openpyxl: **17 sheets, 13 tables**, Umat/KUB values preserved, and REKAP LINGKUNGAN formula preserved.
- PDF pagination is **81 pages**, identical to the official source template's 81 pages. Blank print pages and the dense/overlapping REKAP DETAIL heading layout are also present in the unmodified template; they are inherited template print-layout issues, not introduced by the exporter. This confirms file readability and structural round-trip, not a redesign of the official print layout.
- Visual smoke therefore closes the basic P3 open/read/round-trip gate for a synthetic workbook. Actual data-volume workbook and Excel desktop cross-check remain useful follow-up evidence.

### Source SHA mismatch root cause
- The single source mismatch is in KUB 1 / KOMUNI_PERTAMA. Two registry records with different source paths share the same stored Git blob SHA-1 and expected size; that SHA-1 actually resolves to the second-communion scan, while the first-communion path currently resolves to a different Git blob and size.
- This is a source identity/path association conflict, not a missing file. The matching record is eligible for upload; the mismatched path is excluded. No automatic source_path or source_file_sha rewrite was made because doing so would alter document provenance without human inspection.
- Inventory remains 449/450 exact path+Git SHA+size matches, 0 missing paths, 1 mismatch. Twenty-one SHA groups contain duplicate registry hashes; duplicates are not automatically treated as errors because identical scan copies may be intentional.

### Additional storage and audit evidence
- Neon generated short-lived signed PUT and GET URLs for a synthetic object key in the private Development bucket; this proves URL signing is available but **does not** prove an upload or a successful GET of a real object.
- The private bucket remains empty; `storage_objects` remains 0. No source-document preview/download has been exercised against a real VERIFIED object.
- Source document access audit table has enabled no-UPDATE/DELETE and no-TRUNCATE triggers; audit rows remain 0 because no real object preview was possible.
- GitHub `main` was restored to its exact pre-test head `2b4218c55a1dbbd2f0766e8070e987d1b17d8755`; the temporary smoke-test commit is not present on main. All retained source changes remain on `develop/production-readiness`.

### Remaining blockers unchanged
- Actual source upload still requires the three missing Development-only GitHub Actions secrets. The failed workflow stopped before transfer; 0 objects and 0 VERIFIED rows remain.
- The one KUB 1 Communion source identity mismatch requires manual evidence review.
- Browser UAT/live login, real object preview/download, latest-Development PITR, and final P0–P6 sign-off remain open.

## Addendum 1.17.12 — 22 November 2026 — Dependency remediation and final regression refresh

- Compatible lockfile-only remediation committed by GitHub Actions as `6ebaa8d76efd54a5619993e27d6597a036a37952` (`security: apply compatible dependency audit fixes`). No application source code changed in this remediation.
- Before remediation: 14 advisories (1 low, 13 moderate, 0 high, 0 critical). After remediation: **4 moderate, 0 low, 0 high, 0 critical**. npm audit fix could not remove the remaining 4 moderate advisories without a semver-major upgrade to `vite-plugin-pwa`; this major upgrade was intentionally not forced.
- Quality gate run `45002481395` on pre-lockfile commit `fb9136e2137278a0dbf748bd6cbe6ff4d51661aa`: SUCCESS. TypeScript/build, ESLint, high/critical dependency gate, generated workbook smoke, manifest artifact, and **32 test files / 199 tests** all passed.
- Security remediation workflow run `45002481422`: SUCCESS. Lockfile commit pushed to `develop/production-readiness`. The final post-remediation HEAD still needs its own complete quality run; the previous green CI predates the lockfile-only commit.
- Private storage workflow remains blocked by absent GitHub Actions Development-only DB and S3 secrets. No object upload has occurred: bucket object count 0 and `storage_objects` count 0. Signed URL generation works, but no real source object has yet been PUT/HEAD/GET tested.
- A daily snapshot schedule could not be enabled: Neon returned `backup schedule creation is not enabled for this project`. The manual isolated clone comparison remains the recovery evidence; automatic scheduled backup is not available on this project configuration.
- Full P0–P6 acceptance remains blocked by real storage transfer/preview, the one source path/hash mismatch, latest-state PITR, live browser UAT/E2E, and remaining 4 moderate dependency advisories.

## Addendum 1.17.13 — 22 November 2026 — Neon and Vercel credential discovery

### Neon Development
- Confirmed Development branch `br-billowing-cherry-a11u5dsk`, project `tiny-band-97639755`, database `neondb`.
- Neon Storage is enabled in `ap-southeast-1`; S3-compatible endpoint is `https://br-billowing-cherry-a11u5dsk.storage.c-1.ap-southeast-1.aws.neon.tech`, path-style addressing enabled.
- Neon connection-string API successfully returned the Development database connection for role `neondb_owner`. The secret is deliberately not copied into this document or chat. This proves the database URL can be obtained directly from Neon; no manual copy from the console is needed when the connection tool has write access.
- Existing Neon branch credential inventory includes a default object-storage credential with `storage:read` and `storage:write` scopes. The list API exposes its short ID and scopes only, not the original secret; the secret cannot be recovered from the listing.
- Storage bucket `appmi-source-documents` still contains **0 objects**. No new credential was issued and no storage object was written during this inspection.

### Vercel project `appmi`
- Confirmed project ID `prj_33KNEiiaP2omrKScndYTqY2duj57`, team `team_hnnqWs4hrgfkrgt6hAZZs0Mo`.
- The Preview variables specifically scoped to Git branch `develop/production-readiness` include `DATABASE_URL`, `AUTH_SECRET`, `APP_USERNAME`, `APP_PASSWORD`, `FRONTEND_ORIGIN`, and `VITE_USE_NEON`. Vercel's API returned metadata for the sensitive DATABASE_URL but not its decrypted value. No Preview AWS S3 access-key ID or secret was present in that branch-scoped variable list.
- The project has separate Production variables named `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`; these are Production-scoped and must not be reused for Development uploads. No Production values were read or used.
- The Vercel project also contains integration-managed S3 metadata variables (bucket/region/role/resource identifiers) shared with Preview and Production, but these are not equivalent to a Development Neon S3 access-key pair.
- The Vercel connector can list environment-variable metadata and retrieve individual decrypted values in some cases; this particular sensitive Preview DATABASE_URL retrieval returned metadata only (`decrypted=false`, no value). Neon itself supplied the Development DB URL independently.

### Consequence for transfer
- The prior statement that all three missing secrets must be manually copied is too broad: the Development database URL is obtainable directly from Neon.
- The remaining transfer blocker is the lack of a usable Development storage credential in the GitHub Actions runtime. Existing Neon credential secrets are not recoverable from credential listings, and the Vercel branch-scoped Preview environment has no AWS access key pair.
- Do not repurpose Production-scoped AWS credentials. To proceed safely, issue a new Neon storage credential scoped to the Development branch, then provide it to a Development-only execution path with a protected secret channel. No secret should be committed to Git, written to this document, or printed in workflow logs.
- Latest CI run `45002897796` on HEAD `019d9a5bfe582d1c42d58b64f8831fc95325bb56` completed SUCCESS: TypeScript/build, ESLint, high/critical dependency gate, generated workbook, manifest, and 32 test files / 199 tests passed. Remaining dependency findings: 4 moderate, 0 low/high/critical.

## Addendum 1.17.14 — 22 November 2026 — Non-destructive compression budget audit

- Neon Development registry inventory for `docs/BERKAS UMAT MARIA IMMACULATA TIAP KUB/`: 450 documents, 595,726,211 bytes (595.73 MB decimal / 568.13 MiB); 436 JPEG and 14 PNG. No PDF or archive files in this registry set.
- A 250 MB cap requires at least 58.0% reduction. To retain safety margin, the feasibility audit targets 225 MiB rather than operating at the hard limit.
- Added `scripts/audit-source-document-compression.js` and workflow `.github/workflows/source-document-compression-audit.yml`. Three profiles are compared (2400px/q74, 2200px/q70, 2000px/q66) using Sharp. The audit creates temporary derivatives only, validates that outputs decode, reports total bytes/reduction, then removes its temporary files. It does not write back to source documents, access Neon, or upload anything.
- Added the same audit to the regular CI workflow and included the source document folder in sparse checkout so the compression measurement sees the real inventory.
- Compression audit run: `45004209354` (commit `8ea96d7dade95be90834d5f621c334878679aab6`); last inspected state was in progress. CI run after wiring the audit: `45004277746` (commit `610fa54492e6393dceb3c64c642a4b6c05d648c0`); last inspected state was in progress.
- No source file has been modified, no compressed derivative has been uploaded, no storage object has been registered, and no new Neon credential has been issued. Do not treat compression as complete until the profile totals prove the budget and visual/text readability is checked.
- Upload implementation must preserve the original registry `source_file_sha` as source provenance while storing the derivative's own byte size and SHA-256 in `storage_objects`. Never overwrite original source files or silently replace the registry source hash with a derivative hash.

## Addendum 1.17.15 — 22 November 2026 — Pendaftaran umat baru dan kompresi scan

### Kebutuhan produk baru
- APPMI harus melayani umat yang sudah ada maupun umat baru. Pada alur **Tambah Umat Baru**, petugas data umat harus dapat mengambil foto/scan atau memilih dokumen, melihat pratinjau, mengoreksi data hasil OCR secara manual, lalu menyimpan identitas umat beserta dokumen dalam satu alur.
- Lampiran juga tetap dapat ditambahkan ke profil umat yang sudah ada. Jalur untuk KK existing/baru tidak boleh rusak.
- OCR bersifat bantuan, bukan prasyarat penyimpanan. Jika OCR gagal, petugas tetap dapat mengisi data manual dan menyimpan scan.
- Kompresi gambar dilakukan otomatis sebelum lampiran masuk ke state/persistensi. Terima scan asli berukuran lebih besar dari batas lampiran hasil akhir, lalu hasilkan turunan yang memenuhi batas aplikasi. PDF tidak boleh sekadar diganti ekstensi atau diubah menjadi gambar; PDF dipertahankan apa adanya kecuali kelak ada pipeline optimasi PDF yang tervalidasi.
- Hasil kompresi harus dapat dibuka/pratinjau dan teks identitas tetap terbaca. Untuk dokumen identitas, kompresi tidak boleh menghilangkan nomor, foto, tanda tangan, cap, atau detail penting. Bila hasil tidak memenuhi batas ukuran dengan profil aman, minta petugas melakukan scan ulang/pilih resolusi lebih baik; jangan menyimpan turunan yang tidak terbaca.
- Simpan metadata file sumber dan turunan secara terpisah: nama/MIME/ukuran/hash sumber serta nama/MIME/ukuran/hash turunan, profil kompresi, waktu, petugas, kategori dokumen, dan status verifikasi. Hash turunan tidak boleh menggantikan hash sumber. Dokumen tetap MENUNGGU sampai diperiksa petugas.
- Alur penyimpanan harus tahan gagal: identitas umat tidak boleh terlanjur dianggap selesai bila lampiran wajib gagal disimpan; bila penyimpanan lampiran opsional gagal, tampilkan status parsial yang jelas dan sediakan retry tanpa membuat duplikat umat.

### Temuan audit yang relevan
- Layar `src/ui/screens/Umat.tsx` saat ini menambah umat melalui formulir identitas saja; belum ada pemilihan/pemindaian dokumen pada alur umat baru.
- Komponen `src/ui/components/KkScanEntry.tsx` menangani scan KK, bukan dokumen identitas pada alur pendaftaran umat baru.
- `unggahLampiran` di `src/state/store.ts` saat ini menolak file lebih dari 2 MiB dan membatasi total payload lampiran lokal 2.5 MiB. Tidak ada kompresi gambar otomatis sebelum penyimpanan. `Lampiran` saat ini hanya memiliki satu `sha256` dan satu `ukuran`, sehingga metadata sumber dan turunan belum dapat dibedakan.
- Karena itu fitur ini **belum diimplementasikan** dan menjadi acceptance gate P1/P2; jangan menyebut pendaftaran scan umat baru atau kompresi scan selesai sebelum UI, persistensi, audit metadata, dan regresinya lulus.

### Koreksi hasil compression audit
- Workflow `45004209354` gagal karena satu JPEG (`BERKAS UMAT KUB 1/Surat Baptis/IGNASIUS SUYATO-SURAT BAPTIS.jpg`) melampaui pixel limit Sharp yang dipasang script. Tiga profil tetap berhasil memproses 783 file lain: balanced 198.31 MiB, compact 156.78 MiB, compact-2000 126.17 MiB; angka ini **belum dapat diterima** karena satu file gagal diproses.
- Audit script menemukan 784 JPEG/PNG dengan total 909,900,081 bytes (867.75 MiB), bukan hanya 450 record registry yang dihitung pada audit SQL sebelumnya. Ini adalah dua cakupan inventaris berbeda: 450 record registry versus 784 file gambar di folder repository. Sebelum kompresi massal, buat pemetaan path-to-registry dan tentukan cakupan yang memang akan diunggah; jangan menganggap angka 784 sama dengan jumlah dokumen registry.
- Perbaiki pixel-limit handling secara aman, audit ulang semua file tanpa kegagalan, dan ukur ulang hanya cakupan yang disetujui. Belum ada file sumber berubah, belum ada turunan final, belum ada upload, dan bucket tetap tidak boleh diisi sebelum audit keterbacaan dan checksum selesai.
- Quality CI run `45004376281` gagal pada step audit kompresi, sehingga build/lint/test tidak dijalankan pada commit tersebut. Wajib rerun full CI setelah audit diperbaiki.


## Addendum 1.17.16 — 22 November 2026 — P0–P2 runtime reconciliation and Preview configuration

### Safety boundary
- Seluruh pemeriksaan database dilakukan read-only pada Neon Development project `tiny-band-97639755`, branch `br-billowing-cherry-a11u5dsk`, database `neondb`.
- Tidak ada query INSERT/UPDATE/DELETE/DDL, migrasi, upload dokumen, merge, atau deployment pada pembaruan ini.
- `main`, Neon Production, dan environment Production tidak disentuh.

### P0 — database, migrasi, dan integritas
- Migration ledger Development memuat 17 migrasi, versi `0001`–`0017`.
- Data canonical tetap 314 Umat, 95 KK, 2.001 Peristiwa.
- Pemeriksaan ID Umat kosong/duplikat: 0; FK Umat→KK yatim: 0; Peristiwa→Umat yatim: 0; relasi kandidat dokumen→Umat dan proposal→Umat/pasangan yatim: 0.
- Recovery clone `appmi-development-recovery-drill-2026-11-22` sebelumnya cocok pada sembilan tabel yang dibandingkan. Ini membuktikan clone/recovery rehearsal dari Development, bukan PITR restore terbaru atau pemulihan seluruh object-storage binary.
- Vercel Preview branch `develop/production-readiness` kini memiliki konfigurasi branch-scoped untuk Neon Development: DATABASE_URL, AUTH_SECRET, APP_USERNAME/APP_PASSWORD, Neon S3 access key pair, bucket, region, endpoint, EXPECTED_NEON_BRANCH_ID, MIGRATION_TARGET, FRONTEND_ORIGIN, dan VITE_USE_NEON. Database URL diperoleh langsung dari Neon; storage credential baru dibatasi ke Development dengan scope storage:read/storage:write dan masa berlaku sampai 22 Desember 2026.
- Tidak ada nilai secret yang ditulis ke repository/dokumen. Konfigurasi environment belum diterapkan ke runtime karena tidak ada deployment yang dijalankan; login Preview dan koneksi S3 dari runtime tetap perlu smoke test setelah deployment Preview yang diotorisasi.

### P1 — model canonical dan status
- Relasi dasar Umat/KK dan relasi pasangan peristiwa tersedia dan lolos pemeriksaan FK.
- Schema/model Umat yang diperiksa belum memiliki kolom atau tabel status administratif terpisah (alasan, tanggal efektif, aktor, nilai sebelumnya, riwayat). Status saat ini masih berupa status hasil engine/peristiwa.
- Karena pemisahan status peristiwa dan status administratif belum dibuktikan pada model/database, P1 belum boleh dinyatakan selesai. Jangan menambahkan status atau mengubah nilai canonical secara spekulatif tanpa migrasi, aturan transisi, dan tes histori/reaktivasi.

### P2 — workflow manual dan dokumen
- Registry: 450 dokumen, 595,726,211 byte (595.73 MB desimal / 568.13 MiB); 450 source SHA format-valid.
- Inventaris repository yang lebih luas: 784 gambar, 909,900,081 byte (867.75 MiB). Cakupan ini berbeda dari 450 record registry dan tidak boleh dicampur.
- Pemetaan source path/Git blob SHA/ukuran terakhir yang tercatat: 449/450 cocok; 0 path hilang; 1 mismatch KUB 1/KOMUNI PERTAMA tetap dikarantina dan tidak boleh diunggah VERIFIED.
- `storage_objects` = 0; 450 dokumen belum mempunyai object VERIFIED. Bucket private ada, tetapi tidak ada binary sumber yang telah diunggah dan diuji preview/download.
- Pipeline dokumen: 423 DISCOVERED, 23 NEEDS_REVIEW, 4 CATEGORY_MISMATCH; 450 review_status PENDING.
- OCR/review: 184 field OCR (seluruhnya PENDING), 33 kandidat match Umat (23 PENDING, 10 NEEDS_CONFIRMATION), 30 proposal peristiwa (13 PENDING, 14 NEEDS_CONFIRMATION, 3 APPROVED). Audit review dan access audit masih 0 pada pemeriksaan ini.
- `app_users` dan `user_sessions` masing-masing 0. Endpoint review/source-document saat ini membatasi operasi ke role admin; belum ada bukti seluruh role operasional dan live login/UAT.
- Form Tambah Umat Baru masih menyimpan identitas saja; scan/lampiran belum menjadi bagian alur pendaftaran. Lampiran pada profil existing tersedia, tetapi store masih menolak file >2 MiB dan total lampiran lokal >2.5 MiB; tidak ada kompresi otomatis dan metadata sumber/turunan belum dipisahkan.
- Dengan demikian P2 belum selesai: upload/preview dokumen, alur scan umat baru, kompresi dan provenance, live login, seluruh role, serta UAT manual masih terbuka. OCR massal tetap non-blocking; review manual harus dapat berfungsi tanpa OCR.

### Regression evidence and remaining blockers
- CI terakhir yang tercatat pada source HEAD `019d9a5bfe582d1c42d58b64f8831fc95325bb56`, run `45002897796`, SUCCESS: TypeScript/build, ESLint, high/critical dependency gate, workbook smoke/manifest, 32 test files dan 199 tests PASS. Ini bukti kode pada SHA tersebut, bukan bukti environment Preview baru atau runtime storage.
- Compression audit terakhir tetap gagal pada satu gambar beresolusi sangat tinggi; hasil profil untuk 783 file bukan acceptance karena satu file gagal. Tidak ada derivative final atau upload.
- GitHub Actions storage workflow masih memerlukan secrets Development-only `APPMI_DEV_DATABASE_URL`, `NEON_STORAGE_ACCESS_KEY_ID`, dan `NEON_STORAGE_SECRET_ACCESS_KEY`. Preview Vercel variables yang baru dikonfigurasi tidak otomatis menjadi GitHub Actions secrets.
- P0–P2: **belum final accepted**. P0 integritas/ledger dasar lulus, tetapi full PITR terbaru dan runtime Preview belum dibuktikan; P1 status administratif belum ada; P2 penyimpanan dokumen dan workflow scan umat baru belum operasional.

### Batas tindakan berikutnya
1. Perbaiki pixel-limit audit dengan tetap menjaga batas memori, hasilkan turunan untuk cakupan 450 registry yang telah direkonsiliasi, dan inspeksi keterbacaan; jangan mengubah sumber.
2. Selesaikan penyediaan secret Development-only ke GitHub Actions melalui kanal secret yang didukung, lalu upload hanya 449 dokumen yang cocok; mismatch tetap dikarantina. Verifikasi setiap objek dengan HEAD ukuran dan SHA-256 sebelum VERIFIED.
3. Implementasikan kompresi browser/server yang menyimpan metadata hash sumber dan turunan terpisah; tambahkan scan/pratinjau pada formulir umat baru serta upload profil umat existing, dengan OCR non-blocking dan retry idempotent.
4. Implementasikan status administratif dan histori secara terpisah dari status peristiwa dengan migrasi serta regression.
5. Lakukan smoke login, role, review manual tanpa OCR, preview/download dokumen nyata, backup/restore terbaru, dan UAT setelah Preview runtime dapat diuji.
6. Jalankan full CI pada satu SHA final setelah perubahan kode; tidak ada merge/deployment/Production tanpa otorisasi eksplisit.


## Addendum 1.17.17 — 23 November 2026 — P1 status administratif dan P2 kompresi scan umat baru

### P1 — status administratif terpisah dari status peristiwa

- Migration `0022_umat_administrative_status.sql` diterapkan pada Neon Development `br-billowing-cherry-a11u5dsk`; checksum SHA-256 tercatat di ledger.
- Tabel `umat_status_administratif` menyimpan status AKTIF/NONAKTIF, kategori alasan, alasan, tanggal efektif, aktor, dan waktu perubahan. Tabel `umat_status_administratif_history` menyimpan before/after, aktor, request ID idempotensi, dan aksi SET/CHANGE.
- Trigger menolak UPDATE/DELETE pada riwayat. Fungsi database `apply_umat_admin_status` mengunci baris Umat, menerapkan perubahan secara atomik, dan menolak pemakaian ulang request ID dengan payload berbeda.
- API `/api/umat-status` membatasi akses ke admin; GET menampilkan status dan histori, PATCH memanggil fungsi transaksi.
- Detail Umat kini menampilkan status hasil peristiwa dan status administratif sebagai dua hal terpisah. Tidak ada status administratif yang dipraisi atau diterapkan massal pada 314 Umat; tabel status administratif saat penerapan tetap kosong.
- Uji fungsi database dilakukan dengan probe di dalam subtransaksi yang di-rollback: SET, idempotent retry, dan penolakan mutasi histori berhasil; setelah rollback tidak ada baris probe tersisa.
- P1 belum final accepted: pengaruh status administratif terhadap status efektif/rekap/export, aturan transisi, serta UAT perubahan dan reaktivasi masih perlu diselesaikan.

### P2 — scan umat baru dan kompresi lampiran

- Helper `src/utils/attachment-compression.ts` menerima gambar hingga 100 MB dan menghasilkan turunan JPEG maksimal 2 MB melalui profil resolusi/kualitas bertahap. PDF tidak diubah dan tetap dibatasi 2 MB; tidak ada pemalsuan ekstensi atau konversi PDF ke gambar.
- Metadata sumber dan turunan dipisahkan: nama/MIME/ukuran/SHA-256 sumber serta nama/MIME/ukuran/SHA-256 turunan, profil kompresi, dan waktu kompresi.
- Migration `0023_attachment_compression_provenance.sql` diterapkan pada Neon Development dan checksum SHA-256 dicatat di ledger.
- Store lampiran menggunakan hasil turunan, tetap berstatus MENUNGGU, menghitung hash sumber dan turunan, serta mempertahankan batas total payload lokal 2,5 MiB.
- Form Tambah Umat Baru menerima scan opsional (KTP/KK/sertifikat), menyimpan identitas dan metadata/lampiran dalam satu snapshot, dan tidak mewajibkan OCR. Komponen scan KK juga menerima gambar sumber lebih besar; PDF tetap dibatasi 2 MB.
- Belum ada binary lampiran yang diunggah ke object storage dalam perubahan ini. Penyimpanan lokal/metadata bukan pengganti upload dan verifikasi object storage; preview/download lintas perangkat tetap menunggu jalur storage Development yang tervalidasi.
- Hasil kompresi masih berstatus MENUNGGU dan wajib diperiksa petugas agar teks identitas, nomor, foto, tanda tangan, dan cap tetap terbaca. Jika profil aman tidak mencapai 2 MB, sistem menolak hasil dan meminta scan ulang.

### Bukti, keselamatan, dan sisa pekerjaan

- Commit implementasi status administratif: `674d1894867c0ca8eea8f836a9a122e04928c0bb` dan `30a20b9557f93d89ef7db97c44ea18ec742f80cd`.
- Commit kompresi scan/provenance: `e3ea728f9ef3192d619bad4634fba00351ce2034`; guard schema dan regression tambahan: `9d0361b1ca5aead555a86fddaabfc0c0019b2b7e`.
- CI run `45053206975` pada commit `e3ea728f9ef3192d619bad4634fba00351ce2034`: SUCCESS — TypeScript/build, ESLint, dependency high/critical gate, workbook smoke/manifest, 36 test files dan 221 tests PASS.
- CI pada commit `9d0361b1ca5aead555a86fddaabfc0c0019b2b7e` masih berjalan saat catatan ini ditulis; hasilnya wajib diperiksa sebelum status regression diperbarui.
- Semua migrasi diterapkan hanya pada Neon Development. Tidak ada perubahan pada main, Neon Production, atau deployment.
- P0 masih membutuhkan PITR/restore terkini dan runtime Preview. P1 masih membutuhkan integrasi status efektif dan UAT. P2 masih membutuhkan object storage nyata, preview/download, review manual end-to-end, dan validasi keterbacaan hasil kompresi. P3 visual workbook dan P4–P6 full integration/security/E2E/UAT/final acceptance tetap terbuka.


---

## Catatan revisi 1.17.18 — 23 November 2026

### P0 — checksum dan pemulihan Development
- Memverifikasi ulang 23 file migrasi terhadap ledger Neon Development: **23/23 SHA-256 cocok**, hingga 0023_attachment_compression_provenance.
- Logical restore rehearsal pada branch recovery yang sudah ada (branch ID br-broad-union-a1y2u6tt), schema appmi_restore_poc_20261123: **29 tabel, 8 routine/function, 5 sequence, 59 index, 275 constraint, 11 trigger**. Row count dan digest seluruh tabel cocok dengan Development.
- Restore dilakukan pada schema terisolasi; destructive restore terhadap schema public yang dikelola Neon tidak dilakukan.
- **PITR provider-level tetap terbuka**: Neon menolak snapshot manual pada branch Development non-root. Logical restore bukan bukti PITR.

### P1 — intake multi-scan dan retry
- Form Umat baru menerima hingga 20 scan per batch dengan total turunan maksimal 40 MiB; gambar sumber maksimal 100 MB per file, turunan gambar maksimal 2 MB, PDF dipertahankan maksimal 2 MB.
- Identitas Umat disimpan terlebih dahulu. Dokumen lalu diunggah berurutan melalui private source-document intake, dengan deterministic per-document idempotency, HEAD/GET SHA-256 verification, status review PENDING, dan OCR opsional.
- Jika sebagian unggahan gagal, scan gagal tetap tersimpan lokal dan dapat di-retry dari Kartu Umat. Hasil submit tetap terlihat setelah form ditutup; pengguna tidak diminta membuat ulang Umat.
- Registrasi setiap dokumen (dokumen sumber, storage object, relasi Umat, dan OCR run opsional) berada dalam satu transaksi database. Transaksi keseluruhan Umat + semua objek tetap staged, bukan satu transaksi lintas object storage.
- Snapshot validation menerima provenance private-storage dan metadata-only; total binary lokal dibatasi 225 MiB per snapshot. Regression tests mencakup multi-file, partial failure, retry, dan provenance.

### P2 — private storage dan review manual
- API generic private attachment kini memverifikasi metadata HEAD dan membaca ulang objek melalui GET untuk menghitung SHA-256 aktual sebelum mengembalikan VERIFIED.
- Neon private bucket appmi-source-documents lulus probe sintetis 44 byte melalui presigned PUT → HEAD → GET; SHA-256 cocok dan objek probe langsung dihapus.
- Review dokumen tanpa OCR tetap didukung; keputusan approve/reject/needs-confirmation tidak otomatis mempromosikan OCR atau menimpa nilai canonical.
- Arsip lama 784 scan telah berhasil dikemas sebagai source artifact, tetapi belum bulk-synced ke object storage. Sesuai keputusan pemilik, mass OCR dan arsip lama adalah tindak lanjut non-blocking, bukan gerbang operasional aplikasi.

### P3 — ekspor volume Development
- Regression export menghasilkan workbook 17 sheet dengan volume setara Development: **314 Umat, 95 KK, 2.001 Peristiwa**.
- Semua sheet diperiksa; structural manifest/smoke 17 sheet tetap lulus.
- Microsoft Excel desktop visual acceptance masih diperlukan sebelum go/no-go akhir.

### P4–P6 — UI, keamanan, dan operasional
- Automated UI tests mencakup intake multi-scan Umat, partial failure/retry, manual review tanpa OCR, navigasi, dan status administratif.
- Regression CI terbaru: run **45091865215**, implementation SHA **c6aaba544424c9eaa47e96f2f44a093a70582b95**, **42 test files / 248 tests lulus**, termasuk TypeScript/build, ESLint, dependency gate, workbook smoke/manifest dan full-volume export.
- Dependency audit: 4 moderate, 0 low/high/critical. Saran downgrade vite-plugin-pwa ke 1.1.0 tidak kompatibel dengan Vite 8; tidak dilakukan downgrade spekulatif.
- Panduan operasional dan pemulihan dibuat di docs/APP-MASTER-OPERATIONS-RUNBOOK.md. Acceptance matrix diperbarui di docs/APP-MASTER-ACCEPTANCE-MATRIX.md.
- Authenticated browser UAT/E2E belum dapat dijalankan melalui Vercel Preview karena endpoint API dilindungi deployment authentication. Tidak dibuat public share/bypass link karena aplikasi memuat data pribadi umat.
- Merge ke main, deployment Production, dan mutasi Neon Production tidak dilakukan.

### Status akhir sesi
- Implementasi dan regression otomatis P0–P6 telah diperkuat; OCR massal tidak menghalangi operasional manual.
- Belum boleh menyatakan final production acceptance karena masih ada empat bukti eksternal: PITR provider-level, authenticated browser UAT/E2E, Excel desktop visual acceptance, serta keputusan atas empat moderate dependency findings.
- Arsip lama dan mass OCR tetap non-blocking; dokumen baru dapat masuk melalui private intake dan antrean review manual.


---

## Catatan revisi 1.17.20 — 23 November 2026 — koreksi status gate dan instruksi konsolidasi Production

- Mengoreksi catatan sebelumnya: pemilik tidak memberikan waiver eksplisit untuk PITR, Excel desktop, atau authenticated browser UAT/E2E. Semua yang belum dijalankan tetap OPEN.
- P0 provider-level PITR belum dilakukan. Neon menolak snapshot manual baru karena batas snapshot tercapai; snapshot root yang tersedia dibuat 20 November 2026.
- P3 Microsoft Excel desktop visual/pagination belum diperiksa; automated workbook export 17 sheet dan full-volume regression bukan pengganti pemeriksaan desktop.
- P4/P6 authenticated browser UAT/E2E belum dilakukan. Preview terbaru pada branch kerja berstatus READY, tetapi sesi terautentikasi belum diuji.
- P5 CI policy gate lulus dengan 0 high/critical; 4 moderate masih residual dan tidak boleh disebut selesai.
- Instruksi pemilik 23 November 2026: setelah pekerjaan lain selesai, backend/database Development wajib dikonsolidasikan ke Neon Production. Pemeriksaan read-only mendapati Production: 314 Umat, 95 KK, 2.001 Peristiwa, 450 dokumen sumber, 184 OCR fields; Development: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields. Production belum memiliki ledger `schema_migrations`; Development memiliki 23 migrasi.
- Konsolidasi belum dijalankan karena snapshot Production baru ditolak Neon (batas snapshot tercapai), snapshot lama 20 Nov bukan backup pra-konsolidasi terkini, dan runner `scripts/db-migrate.js` masih mengunci target ke Development. Mengganti/menimpa Production tanpa backup terkini dan rekonsiliasi data dokumen akan berisiko kehilangan data.
- Tidak ada mutasi data Production dalam audit ini. Konsolidasi Production tetap blocker terbuka sampai jalur backup/restore dan migrasi data yang aman tersedia.


## Catatan revisi 1.17.21 — 23 November 2026 — rehearsal migrasi dan rekonsiliasi Neon Production

- Backup branch clone dari Production dibuat: `br-red-sea-a1p4l5cf`, parent LSN `0/3E789140`, timestamp `2026-11-23T01:54:05Z`. Ini adalah clone branch, bukan PITR provider-level.
- Rehearsal pada child branch `br-sweet-lab-a1f7vd1w`: seluruh migrasi `0001`–`0023` berhasil diterapkan; ledger 23/23 checksum identik dengan Development.
- Schema compare terhadap Development hanya menunjukkan variasi formatting pada tiga function body; objek schema substantif tidak berbeda. Struktur rehearsal: 29 tabel, 59 index, 275 constraints, 7 trigger public, 8 function; 0 invalid constraint/index.
- Data merge rehearsal berhasil menyamakan jumlah: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields, 85 identity matches, 46 event proposals. Seluruh orphan checks = 0.
- Data Production asli tidak ditimpa: Umat/KK/Peristiwa sama secara isi (timestamp dikecualikan). Dokumen sumber yang overlap diselaraskan hanya pada metadata pipeline (`status_pipeline`, `ocr_method`, keberadaan `ocr_completed_at`); nilai `notes` Production dipertahankan, termasuk satu perbedaan yang tersisa.
- Rehearsal tidak menulis ke branch Production. Final migration/data merge ke Production tetap harus menjadi tahap terakhir setelah gate aplikasi lain selesai dan backup/restore provider-level yang didukung tersedia.


## Catatan revisi 1.17.22 — 23 November 2026 — guarded Production migration runner dan CI

- `scripts/db-migrate.js` kini memilih target melalui `scripts/migration-target.js`. Hanya dua branch ID yang diterima: Development `br-billowing-cherry-a11u5dsk` dan Production `br-quiet-tooth-a1qh85gb`.
- Target Production memerlukan env gate exact `ALLOW_PRODUCTION_MIGRATIONS=I_HAVE_VERIFIED_BACKUP_AND_REHEARSAL`. Runner tetap memvalidasi `neon.branch_id`, nama database `neondb`, dan menolak migrasi otomatis di Vercel.
- Lima unit tests ditambahkan untuk memastikan allowlist, mismatch, dan approval gate.
- CI exact commit `2a352d22ec460b89a06023e66125624d5d6859e4` lulus pada run `45099429533`; semua job steps sukses termasuk TypeScript/build, lint, dependency gate, workbook, dan tests.
- Workbook manifest artifact `14784956501`, SHA-256 `ddd66e7224f363b04fb8002cc4d4f038646befc89d4c65fdfc56bf7295120214`.
- Tidak ada migrasi Production yang dijalankan. Vercel build check berikutnya terkendala build-rate limit; deployment Production tidak dilakukan.


## Catatan revisi 1.17.23 — 23 November 2026 — konsolidasi Neon Production selesai

- Setelah backup clone `br-red-sea-a1p4l5cf` dan rehearsal branch `br-sweet-lab-a1f7vd1w` lulus, Production branch `br-quiet-tooth-a1qh85gb` menerima migrasi `0001`–`0023`; ledger 23/23 checksum identik dengan Development.
- Data Production disamakan dengan Development tanpa menimpa canonical Umat/KK/Peristiwa. Row counts final: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields, 85 matches, 46 proposals.
- Ditambahkan 334 dokumen sumber, 1.052 OCR runs, 1.321 OCR fields, 52 matches, 16 proposals. Pipeline metadata dokumen overlap diselaraskan; nilai notes Production dipertahankan (1 perbedaan tersisa).
- Final integrity: duplicate ID 0, orphan Umat/KK/Peristiwa/OCR/match/proposal 0, invalid constraints 0, invalid indexes 0. Schema compare hanya menemukan perbedaan formatting function body.
- `storage_objects=0`: binary arsip lama belum disinkronkan ke private bucket sesuai pemisahan pekerjaan non-blocking. Jangan menganggap metadata registry berarti binary sudah ada.
- PITR provider-level, authenticated browser UAT, Excel desktop visual acceptance, dan empat moderate dependency findings masih OPEN/PARTIAL. Tidak ada deployment aplikasi Production atau merge ke main.


## Catatan revisi 1.17.24 — 23 November 2026 — security hardening, dependency closure, dan storage Production

### Database dan Neon security
- Migration `0024_restrict_public_data_api_roles.sql` diterapkan pada Development dan Production. Kedua ledger berisi 24 migrasi dengan checksum identik.
- Neon Data API dinonaktifkan pada Development dan Production. Rehearsal, recovery, serta branch lama lain yang sebelumnya masih memiliki Data API endpoint juga dinonaktifkan.
- Hak `PUBLIC`, `anonymous`, dan `authenticated` dicabut dari schema/tables/sequences/functions `public`, termasuk default privileges agar objek baru tidak kembali terbuka. Verifikasi: grants aktif/default = 0; akses `neondb_owner` tetap berfungsi.
- Neon Auth sign-up dimatikan dan localhost ditolak pada branch yang memiliki Neon Auth. Jumlah akun Neon Auth Development dan Production sebelum penutupan = 0. Login APPMI tetap menggunakan custom API/session dan server-side `DATABASE_URL`.
- Readiness gate `api/_lib/db.js` sekarang menolak schema bila grant publik atau default ACL muncul kembali; regression test ditambahkan.

### Dependency dan CI
- Overrides dependency: `glob@14.0.2` dan `minimatch@11.0.9`. npm audit terbaru: 0 info/low/moderate/high/critical.
- CI policy diperketat: moderate, high, dan critical vulnerability akan menggagalkan acceptance.
- Exact implementation SHA `a314b9e2806617e8dc7a9c68b0f077655a19e9a8`, CI run `45110280670`: SUCCESS; TypeScript/build, ESLint, dependency gate, workbook 17-sheet smoke/manifest, 43 test files / 254 tests lulus.

### Private storage dan remaining gates
- Bucket private `appmi-source-documents` telah dibuat pada Neon Production. Probe sintetis presigned PUT→GET 50 byte berhasil, ukuran dan SHA-256 cocok, objek langsung dihapus. HEAD menggunakan kredensial aplikasi dan authenticated API upload/verify masih OPEN; jangan menandai objek VERIFIED sebelum semua pemeriksaan itu lulus.
- `storage_objects=0` untuk arsip lama tetap non-blocking sesuai keputusan pemilik; mass OCR dan bulk archive transfer bukan prasyarat operasional intake baru.
- Provider-level PITR tetap OPEN karena kuota snapshot Neon; backup clone Production `br-red-sea-a1p4l5cf` tetap dipertahankan, tetapi bukan PITR provider-level.
- Authenticated browser UAT dan full E2E belum dilakukan karena Vercel Preview dilindungi deployment authentication; tidak dibuat public share/bypass link untuk data umat.
- Excel desktop visual/pagination acceptance belum dilakukan. CI/LibreOffice structural checks bukan pengganti pemeriksaan Microsoft Excel desktop.
- Tidak ada merge ke `main` atau deployment aplikasi Production.


## Catatan revisi 1.17.25 — 23 November 2026 — PITR Production berhasil dan acceptance matrix direkonsiliasi

- Snapshot Neon Production pascakonsolidasi `snap-damp-block-a1iwu3vb` dibuat dari branch `br-quiet-tooth-a1qh85gb` pada 23 November 2026 04:35:40Z.
- Snapshot dipulihkan dengan `finalize=false` ke branch `br-cool-mouse-a1do18xa`. Restore status `restored`, branch `ready`; Production tidak di-swap atau ditimpa.
- Perbandingan Production dan restored branch: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields, 85 matches, 46 proposals, ledger 24 migrasi; invalid constraints/indexes = 0. Development dan Production checksum parity 24/24.
- Production private bucket `appmi-source-documents` lulus probe sintetis 50-byte presigned PUT→GET, size/SHA-256 cocok, object dihapus. Ini bukan authenticated API UAT; aplikasi-credential HEAD/GET dan alur login/upload/preview tetap OPEN.
- Dependency audit 0 moderate/high/critical; overrides `glob@14.0.2`, `minimatch@11.0.9`. Exact implementation CI `45110280670` pada SHA `a314b9e2806617e8dc7a9c68b0f077655a19e9a8`: 43 test files / 254 tests lulus. CI dokumentasi pada SHA `6b0407951d92aff648fb2bf81dea8dd85842880c`, run `45113020542`, SUCCESS.
- Acceptance matrix dibersihkan agar status PITR PASS dan remaining gates yang belum dilakukan tetap OPEN: authenticated browser UAT, app-level storage verification, Microsoft Excel desktop visual/pagination, dan integrated browser E2E.
- Runbook diperbarui untuk mencerminkan PITR restore evidence; Production tidak di-finalize/swap. Tidak ada merge ke `main` atau deployment aplikasi Production.


## Catatan revisi 1.17.26 — 23 November 2026 — batas pemulihan object storage dan gate CI

- Diperjelas bahwa snapshot/restore Neon yang berhasil menguji pemulihan PostgreSQL branch, bukan pemulihan Neon Object Storage bucket. Bucket tidak muncul pada branch PITR hasil restore dan harus memiliki mekanisme backup/retensi terpisah.
- Pada verifikasi saat ini `storage_objects=0` untuk arsip lama; karena itu tidak ada binary arsip terdaftar yang perlu dipulihkan dari bucket. Bucket Production private tetap lulus probe sintetis PUT→GET, tetapi aplikasi-credential HEAD/GET dan authenticated upload/preview UAT tetap OPEN.
- Label step CI dependency gate dikoreksi agar akurat menyebut moderate/high/critical. Kebijakan gate sudah menolak ketiganya; audit terakhir 0 moderate/high/critical.
- PITR PostgreSQL Production tetap PASS: snapshot `snap-damp-block-a1iwu3vb` berhasil direstore tanpa finalize ke `br-cool-mouse-a1do18xa`; 24 migrasi/checksum dan data counts cocok, invalid constraints/indexes 0. Production tidak disentuh saat drill.
- Remaining acceptance: authenticated browser UAT (login/role, multi-tab/offline-online, scan/upload, preview/download, manual review), application-credential storage verification, dan Microsoft Excel desktop visual/pagination. Tidak ada Production app deployment atau merge ke `main`.


## Catatan revisi 1.17.27 — 23 November 2026 — APPMI intake scan mendukung Neon Production dengan branch guard

- Audit source menemukan `api/source-documents-intake.js` sebelumnya masih mengunci branch Development, sehingga intake scan Umat pada Production akan ditolak walaupun bucket dan environment Production tersedia.
- Diperbaiki menjadi allowlist tepat dua branch: Development `br-billowing-cherry-a11u5dsk` dan Production `br-quiet-tooth-a1qh85gb`. Setiap branch dipetakan ke bucket dan endpoint S3 yang sesuai; API membaca `neon.branch_id` + database `neondb`, lalu fail-closed bila bucket/endpoint env tidak cocok. Branch lain tidak diizinkan.
- Ditambahkan 2 regression tests: Production dengan endpoint Production diterima untuk prepare; Production dengan endpoint Development ditolak HTTP 503 tanpa membuat signed URL.
- CI [45132325949](https://github.com/saintmi/APPMI/actions/runs/45132325949) pada SHA `016d696ed0e1584e78035ad7ec97faa2aa74887d`: SUCCESS; 43 test files / 256 tests, build, lint, dependency audit 0 vulnerabilities, workbook smoke/manifest.
- Perbaikan ini menutup blocker konfigurasi kode untuk intake scan Production, tetapi bukan bukti runtime: authenticated upload, application-credential HEAD/GET, private preview/download, dan manual review tetap OPEN karena Production app tidak dideploy dan tidak ada authenticated browser UAT.


## Catatan revisi 1.17.28 — 23 November 2026 — runtime Neon branch identity guard

- Menambahkan `assertExpectedNeonBranch()` pada `api/_lib/db.js` dan menggunakannya sebelum database-backed authentication/session operations. API readiness juga memverifikasi branch ID exact dan database `neondb`.
- Vercel runtime fail-closed jika `EXPECTED_NEON_BRANCH_ID` tidak disetel atau koneksi menunjuk branch/database yang salah. Preview telah memiliki `br-billowing-cherry-a11u5dsk`; Production environment kini ditambahkan `br-quiet-tooth-a1qh85gb`.
- Tidak ada nilai secret yang diambil atau diubah; yang ditambahkan hanya branch ID non-secret. Tidak ada Production deployment.
- CI [45133225055](https://github.com/saintmi/APPMI/actions/runs/45133225055) pada SHA `9ea7ba5d93ad8f64f4d9f501ad8d322a52fea409`: SUCCESS; 43 test files / 260 tests; build, lint, workbook 17-sheet smoke/manifest, dan npm audit 0 vulnerabilities.
- Authenticated browser UAT, app-level Production storage upload/preview, dan Excel desktop visual acceptance tetap open. Production DB dan PITR PostgreSQL sudah PASS; object-storage backup tetap terpisah dari database PITR.


## Catatan revisi 1.17.29 — 26 November 2026 — otorisasi pemilik untuk rilis main

### Keputusan rilis dan konsolidasi branch
- Pada 26 November 2026 pemilik secara eksplisit menginstruksikan penyelesaian repository APPMI dan deployment Production menggunakan branch `main` pada GitHub, Vercel, dan NeonDB. Instruksi ini menggantikan larangan merge/deployment terdahulu yang berlaku sebelum otorisasi tersebut.
- Repository tetap `saintmi/APPMI`, privat, default branch `main`. Perbandingan `main` terhadap `develop/production-readiness` menunjukkan `main` sudah 5 commit lebih maju; tidak ada perubahan unik pada branch pengembangan yang perlu digabung. Tidak dibuat branch GitHub baru.
- Workflow `.github/workflows/ci.yml` diperbarui agar quality gate berjalan pada push dan pull request ke `main`, selain branch kerja historis. Commit workflow: `6abfad5b1d97f5bfa16d999a79df77138bea2f84`.
- Neon project `tiny-band-97639755`: branch default/primary yang sebelumnya bernama `production` diganti nama menjadi `main` tanpa mengganti branch ID `br-quiet-tooth-a1qh85gb`, tanpa membuat branch baru, dan tanpa menjalankan migrasi atau mengubah data. Branch tetap default/primary. Upaya mengaktifkan protection ditolak oleh batas maksimum protected branches pada paket Neon saat ini; status protection tetap tidak aktif.
- Neon identity sesudah rename tetap `br-quiet-tooth-a1qh85gb/neondb`; ledger tetap 24 migrasi (`0001`–`0024`). Pemeriksaan read-only: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 0 objek pada `storage_objects`; tidak ada data yang diubah dalam sesi rilis ini.
- Vercel project `appmi` tetap terhubung ke GitHub `saintmi/APPMI`. Environment Production tetap menunjuk Neon branch ID yang sama; seluruh variabel storage Production yang diperlukan terdaftar. Nilai secret tidak dibaca atau diubah.

### Hasil deployment Production
- Commit `6abfad5b1d97f5bfa16d999a79df77138bea2f84` pada branch `main` berhasil dibangun dan dideploy oleh Vercel sebagai Production.
- Deployment: `dpl_6U4WVYNREvxN1pWVTc3LWWkGUmzy`; status `READY`; alias `appmi.vercel.app`, `appmi-appmi.vercel.app`, dan `appmi-git-main-appmi.vercel.app`.
- TypeScript + Vite production build berhasil; 111 modul ditransformasikan dan PWA service worker berhasil dibuat. Peringatan non-blocking: bundle JavaScript sekitar 694 kB (204.59 kB gzip), melebihi ambang peringatan 500 kB; tidak menyebabkan build gagal.
- Tidak ada migrasi database, penghapusan data, atau perubahan kredensial Production dalam deployment ini.

### Gerbang penerimaan yang masih harus ditutup
- **OPEN:** authenticated browser UAT end-to-end (login, role, multi-tab/offline-online, scan/upload, preview/download, manual review). Tidak ada transaksi aplikasi atau data umat yang dibuat untuk simulasi tanpa petugas.
- **OPEN:** verifikasi upload/HEAD/GET menggunakan kredensial aplikasi pada runtime Production. Build sukses dan konfigurasi environment tersedia bukan bukti bahwa alur autentikasi dan storage berhasil secara end-to-end.
- **OPEN:** pemeriksaan visual dan pagination file hasil ekspor menggunakan Microsoft Excel desktop. CI workbook smoke/manifest bukan pengganti pemeriksaan Excel desktop.
- **OPEN:** hasil eksekusi GitHub Actions pada push `main` belum dapat diverifikasi melalui status connector yang tersedia dalam sesi ini. Deployment Vercel Production sendiri sudah `READY`.
- OCR massal dan transfer arsip lama tetap bukan prasyarat operasional sesuai keputusan pemilik 22 November; `storage_objects=0` tidak diartikan sebagai arsip lama sudah dipindahkan.


## Catatan revisi 1.17.30 — 26 November 2026 — private source storage Production complete

### Migrasi 784 dokumen sumber ke private Neon Storage
- Target: Neon project `tiny-band-97639755`, branch `main` / `br-quiet-tooth-a1qh85gb`, database `neondb`.
- Bucket `appmi-source-documents` tetap `private`; object key menggunakan `source-documents/<dokumen_id>`.
- Inventaris Production: 784 dokumen sumber. Hasil akhir: **784 VERIFIED, 0 MISMATCH, 0 FAILED, 0 MISSING**.
- Total ukuran asli terdaftar: 910,188,690 byte. Total hasil kompresi dan upload: 208,062,944 byte (sekitar 198.4 MiB), di bawah anggaran 225 MiB. Pengurangan ukuran sekitar 77.14%.
- Profil kompresi: `balanced-2400-q74` (maksimum dimensi 2400 px; JPEG quality 74; PNG compression level 9). Berkas sumber di Git tidak diubah.
- Setiap objek berhasil melalui PutObject, HEAD metadata/size verification, GET read-back, dan SHA-256 read-back sebelum status `VERIFIED` dicatat.
- Satu record `doc_445dad7748395809` awalnya mismatch pada path yang terdaftar. Perbaikan menemukan file repository lain dengan Git blob SHA dan ukuran yang identik persis dengan nilai sumber kanonis; file tersebut dipakai untuk byte sumber yang sama, tanpa mengubah `source_file_sha` atau metadata OCR. Hasil akhir record tersebut `VERIFIED`.
- Contoh dokumen dari screenshot petugas: `doc_k4_ffa5842143086bc7` — `LAMBRITA TADIUS-SURAT BAPTIS ANAK PERTAMA.jpg` — status storage `VERIFIED`, ukuran hasil 334,287 byte, checksum SHA-256 tercatat. `LOW_QUALITY` dan `PENDING` tetap dipertahankan agar petugas melakukan pemeriksaan manual; migrasi storage tidak mengubah hasil OCR atau keputusan review.
- Deployment Production setelah repair: `dpl_7p26XLeB8UKreMNhWbQGJ6yR9j6Q`, branch `main`, commit `853f703204e65a8384086b9fa51ed50c13df1e01`, status `READY`, alias `appmi.vercel.app`.
- Variabel `RUN_SOURCE_STORAGE_SYNC` dikembalikan ke `false` setelah sinkronisasi agar build normal berikutnya tidak mengulang migrasi. `MIGRATION_TARGET=production` tetap menjadi guard target.
- Tidak ada perubahan pada status review umat, data umat, atau hasil OCR. Tidak ada objek yang dibuat public.

## Catatan revisi 1.17.31 — 26 November 2026 — audit snapshot, object storage, dan rehearsal migration 0025

### Audit snapshot Neon Production
- Project APPMI `tiny-band-97639755` hanya menampilkan satu snapshot manual: `snap-damp-block-a1iwu3vb` (`APPMI-production-post-consolidation-2026-11-23`), ukuran 50,200,576 byte. Snapshot ini dipertahankan sebagai satu-satunya recovery point manual; tidak ada snapshot lain yang aman dihapus.
- Branch recovery/rehearsal yang tercatat tidak dihapus karena bukan snapshot dan memiliki tujuan berbeda (backup pra-konsolidasi, PITR restore verification, migration rehearsal). Tidak dibuat branch baru.

### Rekonsiliasi object storage Production vs PITR restore
- Production `br-quiet-tooth-a1qh85gb`: 784 `dokumen_sumber`, 784 `storage_objects` berstatus VERIFIED, 85 person-match rows, migration ledger 24.
- Bucket Production private `appmi-source-documents` berisi 784 objek aktual, total 208,062,944 byte; semua key menggunakan prefix `source-documents/`, tidak ada objek kosong atau key di luar prefix.
- PITR restore branch `br-cool-mouse-a1do18xa` memiliki 784 dokumen PostgreSQL tetapi 0 objek storage. Ini sesuai batas PITR: Neon Object Storage tidak ikut dipulihkan bersama PostgreSQL. Backup/retensi bucket wajib diperlakukan terpisah.
- Temuan ini memperbaiki dokumentasi penerimaan/runbook lama yang masih menyatakan arsip 784 dokumen belum disinkronkan dan `storage_objects=0` pada Production. Angka 0 hanya benar untuk branch PITR restore, bukan bucket Production.

### Migration 0025 rehearsal
- Migration `db/migrations/0025_multi_person_document_links.sql` berhasil diterapkan pada branch rehearsal yang telah ada `br-sweet-lab-a1f7vd1w`; tidak dibuat branch baru dan tidak ada perubahan pada Production.
- Verifikasi: fungsi `apply_dokumen_review` memiliki sembilan argumen termasuk `p_id_umat`; indeks `dokumen_umat_match_single_approved_per_document` sudah tidak ada pada branch rehearsal; jumlah `dokumen_sumber` tetap 784 dan person-match rows tetap 85.
- Production kini pada migration 0025 (ledger 25 entri). SHA-256: `c7850ffbeabb008b2a35524d2845bd4c8d198654ab5093203fae4d8eed54da0c`. Snapshot baru pascamigrasi gagal dibuat karena `snapshots limit exceeded`; snapshot lama dan branch PITR restore dipertahankan.

### Status rilis saat audit
- Code HEAD yang diuji penuh: `6301978d17e599cf3ceb5fd62b05b0d08e266d7f`, CI `45797092029` SUCCESS. Dokumentasi sebelumnya juga lulus CI `45797575472`.
- Perubahan dokumentasi audit ini: acceptance matrix dan operations runbook diperbarui agar angka object storage Production dan PITR restore tidak tertukar. CI untuk commit dokumentasi audit terbaru harus diperiksa sebelum status dokumentasi dinyatakan final.
- Vercel project `appmi` saat audit melaporkan `live:false`; deployment Production terbaru berstatus CANCELED. Ignore Build Step tetap `exit 0` sebagai penahan deployment. Tidak ada Production deployment baru.
- Gate terbuka: authenticated browser UAT dan satu deployment Production terkontrol. Migration 0025 sudah diterapkan.


### Production recovery and migration 0025 closure — 26 November 2026
- PITR branch and Production matched on the 24-entry ledger/checksums and PostgreSQL row counts before migration; no restore swap was necessary.
- Migration 0025 is now applied on Production with ledger entry 25 and checksum `c7850ffbeabb008b2a35524d2845bd4c8d198654ab5093203fae4d8eed54da0c`.
- Production object storage inventory remains 784/784 objects and metadata VERIFIED. PITR does not restore object storage.
- Snapshot quota prevented a new post-migration snapshot; sole manual snapshot retained. Vercel still held pending authenticated UAT and final deployment.


### Deployment Production — 26 November 2026
- Vercel Ignore Build Step `exit 0` was removed; one Production deployment from `main` was created and reached `READY`.
- Deployment ID `dpl_2kFp7CuT83gonGMYMceFy4QbhqZX`, commit `82805de986c313cf3ceb5fd62c0279bead7b1d3c`, aliases include `appmi.vercel.app`.
- Production build passed TypeScript/Vite. Non-blocking warnings remain: npm cache-dir config, tesseract.js install-script allowlist, and JS chunk size 711.74 kB.
- Runtime log/error query showed no entries. Authenticated browser UAT and confirmation that the custom domain resolves to the READY deployment remain open; Vercel project metadata reports `live:false` despite deployment READY.


## Addendum 1.17.25 — Staff UX, identity, authorization and RLS baseline (26 November 2026)

The current working direction is recorded in [APP-MASTER-STAFF-UX-RLS-PLAN.md](./APP-MASTER-STAFF-UX-RLS-PLAN.md). This addendum supersedes older status statements that imply the application is already multi-staff ready.

Verified current source/Production facts:
- `api/auth/login.js` authenticates one environment credential pair (`APP_USERNAME`/`APP_PASSWORD`); it does not authenticate individual staff accounts from `app_users`.
- `api/_lib/auth.js` issues JWT with `role: 'admin'`; source-document APIs explicitly reject actors whose role is not admin.
- `src/auth/auth.ts` holds username/session state only; no client capability map or role-aware navigation has been evidenced.
- Neon Production catalog: 29/29 public tables have RLS disabled and zero policies. All are owned by `neondb_owner` with `BYPASSRLS=true`; `anonymous` and `authenticated` have no SELECT on the inspected public tables. Public Data API ACL closure is not equivalent to staff row isolation.
- Do not enable RLS en masse while application requests still use a shared owner/BYPASSRLS connection. First establish individual identities, server-side permission/scope resolution, a non-owner runtime DB role, transaction-bound trusted actor context, and positive/negative isolation tests.

No Production data/schema change and no Vercel deployment were performed for this baseline audit. Staff UX maturity, individual accounts, granular authorization, RLS, authenticated multi-role browser UAT remain OPEN/BLOCKERS as detailed in the living plan.


## Klarifikasi ruang lingkup 1.17.26 — 26 November 2026

Pemilik aplikasi menegaskan bahwa saat ini hanya ada satu petugas. Karena itu, kebutuhan multi-petugas, koordinasi antarpetugas, multi-role operator/reviewer/auditor, invitation, assignment/claim task, approval berjenjang, segregation-of-duties, dan isolasi row per petugas **tidak termasuk scope**. Gunakan satu akun operasional dengan akses yang diperlukan untuk seluruh workflow. Fokus keamanan adalah autentikasi dan lifecycle sesi, centralized API authorization, database least-privilege, private object storage, audit trail, backup/restore, serta proteksi operasi destruktif. RLS bukan acceptance target yang wajib; evaluasi hanya jika menambah defense-in-depth yang nyata untuk arsitektur single-operator. Rincian diperbarui pada `docs/APP-MASTER-STAFF-UX-RLS-PLAN.md`.


## UX-2 through UX-5 implementation — 26 November 2026

- Implemented on existing `main`; latest UX code commit `3ab06811d0a7c0236c58fc9f14f5339ceb13489a`.
- Document workspace deep-link and new-tab support; Document Center filter/session restoration; unsaved global-state unload warning; global search keyboard/combobox semantics; navigation aria-current; reduced-motion and narrow-screen refinements.
- CI run `45812230773` SUCCESS: build, ESLint, dependency vulnerability gate, 17-sheet export/manifest, 46 test files / 279 tests.
- No Vercel deployment; no Neon Production migration/data changes.
- Still open: form-local draft recovery before explicit save/import, manual accessibility/device audit, and authenticated browser UAT. These are not represented as PASS.


## Addendum 1.17.32 — Finalisasi sumber, otorisasi main, dan deployment Production (26 November 2026)

### Otorisasi pemilik dan alur rilis
- Pemilik meminta seluruh revisi APPMI difinalisasi dan mengizinkan deployment Vercel **setelah** revisi sumber dan regression final selesai. Otorisasi ini memperbarui larangan historis mengubah `main`/deploy tanpa persetujuan eksplisit; tidak mengubah aturan keselamatan data atau larangan membuat branch baru yang tidak diperlukan.
- Seluruh perubahan lanjutan dilakukan pada branch canonical `main`; tidak ada branch Git baru dibuat.
- CI quality workflow diselaraskan dengan runtime Vercel Node 24: `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`, `node-version: 24`. Trigger CI dibatasi ke `main`.
- CI [45827314566](https://github.com/saintmi/APPMI/actions/runs/45827314566) pada `43a3d4e7d5bc9147b87f7a1056fc2c3c01d24f5e` SUCCESS: TypeScript/Vite build, ESLint, dependency audit gate, workbook 17-sheet + manifest, 47 test files / 283 tests PASS; warning Node 20 tidak muncul.
- Acceptance matrix diperbarui di commit `b9b6676f42cc71cd8490b77562952a6b94cf5718`; CI untuk commit dokumentasi tersebut dijalankan terpisah.

### Neon Production dan storage
- Database canonical tetap Neon project `tiny-band-97639755`, branch `br-quiet-tooth-a1qh85gb`, database `neondb`, ledger 25 migrasi.
- Direct runtime role check sebagai `appmi_runtime`: tanpa superuser, BYPASSRLS, CREATE schema, role/database creation, atau replication; DML 29/29 tabel; sequence 5/5; hanya dua stored routine API yang dapat dieksekusi.
- Data Production dibaca tanpa perubahan: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 784 metadata storage, 25 migration entries.
- Bucket `appmi-source-documents` private: 784 objek aktual, 208,062,944 byte, 0 zero-byte; semua key memakai prefix `source-documents/`; metadata 784/784 VERIFIED.
- Environment Production diverifikasi cocok dengan kontrak kode: `DATABASE_URL`, `AUTH_SECRET`, `APP_USERNAME`, `APP_PASSWORD`, `AWS_BUCKET`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `EXPECTED_NEON_BRANCH_ID=br-quiet-tooth-a1qh85gb`, `MIGRATION_TARGET=production`, `RUN_SOURCE_STORAGE_SYNC=false`, dan `FRONTEND_ORIGIN=https://appmi.vercel.app`. Nilai secret tidak dibaca atau dicatat ke Git.
- Tidak ada perubahan schema, row data, role, bucket, atau objek Production pada audit final ini.

### Deployment Production
- Penyebab deployment sebelumnya CANCELED teridentifikasi sebagai ignored-build-step (Vercel errorLink mengarah ke dokumentasi ignored build step), bukan kegagalan aplikasi. Pengaturan `commandForIgnoringBuildStep` dibersihkan menjadi `null`.
- Vercel Production deployment `dpl_9sFgA7J5J25sWxQLHv6R4YFfGExU` mencapai **READY**, source commit `b9b6676f42cc71cd8490b77562952a6b94cf5718`, branch `main`.
- Alias `appmi.vercel.app`, `appmi-appmi.vercel.app`, dan `appmi-git-main-appmi.vercel.app` berhasil dipetakan ke deployment tersebut; domain `appmi.vercel.app` terdaftar dan verified.
- Vercel build TypeScript/Vite dan PWA berhasil. Peringatan non-blocking: JavaScript chunk 721.67 kB (gzip 210.51 kB) melewati ambang 500 kB; npm memberi peringatan konfigurasi `cache-dir` dan allowlist postinstall `tesseract.js`. Build tetap READY.
- Runtime log/error query pada jendela awal pascadeploy tidak menemukan error, tetapi belum ada authenticated request yang menghasilkan bukti E2E. Metadata project `live=false` masih dilaporkan walaupun deployment READY dan alias terpasang; jangan mengklaim traffic aplikasi telah teruji.

### Gerbang pascadeploy yang masih terbuka
1. Authenticated browser UAT: login/sesi, pendaftaran Umat baru dengan banyak scan, retry parsial, upload dan verifikasi HEAD/GET, private preview/download, review manual, audit trail, ekspor, offline/online, dan multi-tab.
2. Accessibility manual: keyboard-only, screen reader, perangkat fisik ponsel/tablet.
3. Microsoft Excel desktop: visual layout, formula, dropdown, named range, dan pagination.
4. Backup object storage independen di luar Neon dan restore rehearsal. PostgreSQL PITR tidak mencakup Neon Object Storage; inventaris 784/784 VERIFIED bukan pengganti backup/restore.
5. Optimasi chunk JavaScript dapat dilakukan sebagai peningkatan performa terpisah; warning ini tidak menggagalkan build/deployment.

**Status:** source + automated regression PASS; Production deployment READY. Jangan menandai final operational acceptance 100% sampai gerbang manual/runtime di atas memiliki bukti.
