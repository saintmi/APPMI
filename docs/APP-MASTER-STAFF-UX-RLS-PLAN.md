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
| Context recovery | Document Workspace deep links, open-in-new-tab, Document Center filter restore, beforeunload guard, and IndexedDB form-draft recovery implemented for Umat intake + compressed scans, Umat editor, KK create/edit, Peristiwa form/options, and Import workbook/sheet mapping |
| Multi-tab conflict | Existing CAS/version conflict flow retained; automated persistence/conflict tests in suite PASS; browser UAT open |
| Responsive/accessibility | Global search combobox semantics/empty state, nav aria-current, reduced-motion, and narrow-screen refinements implemented; automated lint/build PASS; manual screen-reader/device audit open |
| Authenticated browser UAT | Open — no new Vercel deployment or authenticated browser session used in this work; must be tested before release |
| RLS | Tidak dijadikan target default; review arsitektur terpisah |

## 10. Catatan perubahan
- 26 Nov 2026 — UX-2/UX-4 implementation: Document Workspace deep links and new-tab support; Document Center filters retained in sessionStorage; unload guard for changes currently being saved; global search keyboard/combobox semantics and empty state; responsive/reduced-motion refinements. CI run `45812230773` SUCCESS: TypeScript/Vite build, ESLint, dependency vulnerability gate, 17-sheet workbook export + manifest, 46 test files / 279 tests PASS. No Vercel deployment, Neon migration, or Production data change.
- Batasan UX-2 yang tetap eksplisit: form-local unsaved values (mis. draft Umat/KK/Peristiwa/Impor sebelum menekan Simpan/Impor) belum memiliki pemulihan lintas route. Browser unload guard hanya melindungi status perubahan global `ada-perubahan`/`menyimpan`; jangan menafsirkan ini sebagai full draft recovery.
- 26 Nov 2026 — Mengganti asumsi multi-petugas dengan desain satu operator multi-task. Pusat Kendali menjadi entry point operasional. RLS dinilai proporsional, bukan checklist wajib.

## 11. UX-6 through UX-8 and P2–P6 implementation audit — 26 November 2026

**Verified source HEAD:** `7c87ebd7a298e2568d52bc8ca6f34110fa76086a` on `main`.  
**CI:** [45819812381](https://github.com/saintmi/APPMI/actions/runs/45819812381) — SUCCESS. TypeScript/Vite build, ESLint, dependency gate, 17-sheet workbook generation/manifest, and **47 test files / 283 tests PASS**.

### UX-6 — local draft recovery
- Dexie schema version 2 adds a dedicated `formDrafts` object store. Draft payloads stay in local IndexedDB and are excluded from canonical snapshots and Neon synchronization.
- Implemented draft save/restore for new Umat form and compressed scan bytes/category, Umat edit form, new KK form, KK editor, Peristiwa form and conditional options, and Import workbench (File object, parsed sheets, detected mappings, import mode, preview sheet).
- Draft is cleared only after successful canonical save/import, or when the operator explicitly cancels the KK editor. Failed canonical save/import keeps the draft.
- Import file bytes and compressed scan ArrayBuffers rely on browser IndexedDB structured-clone support. The operator is shown a recovery notice when a draft is restored.
- Automated tests cover draft isolation, read/write/delete lifecycle, storage API authorization, and the existing Umat/KK workflows.
- Limitation: local draft availability is per browser profile/device; it is not synchronized to another device. Browser-level crash/reopen and real-device quota behavior still need UAT.

### UX-7 — accessibility and responsive behavior
- Automated build/lint and UI regressions pass. Existing implementation includes skip link, labeled fields, combobox/listbox keyboard behavior, active navigation semantics, reduced-motion support, and narrow-screen table/layout handling.
- Manual screen-reader, keyboard-only walkthrough, and physical phone/tablet viewport audit remain OPEN; automated tests do not substitute for those observations.

### UX-8 — authenticated workflow UAT
- API/UI automated tests remain green.
- Live login → Umat multi-scan → upload/verify → private preview/download → manual review → audit → export, including offline/online and multi-tab conflict, remains OPEN. Vercel Production is now READY, but this environment has no authenticated browser session or operator credentials with which to execute and attest the complete workflow.

### P2–P6 status
| Gate | Current evidence | Status |
|---|---|---|
| P2 — registry/private storage/review | Production read-only inventory: 784 source documents, 784 VERIFIED private-object metadata rows, 85 person links; private storage presign endpoint now explicitly rejects a valid non-admin token before S3 access; authorization and checksum/read-back tests pass | Implementation + inventory PASS; authenticated runtime upload/HEAD/GET/preview/download UAT OPEN |
| P3 — 17-sheet workbook | CI workbook generation and manifest pass; existing full-volume synthetic workbook/LibreOffice structural smoke remains evidence | CI PASS; Microsoft Excel desktop visual/pagination inspection OPEN |
| P4 — backup/recovery | Existing PostgreSQL PITR restore evidence remains valid; Neon Object Storage is separate and was not restored with PITR | PostgreSQL restore PASS; independent object-storage backup/restore rehearsal OPEN |
| P5 — security | Session lifecycle, revocation, login throttle, CORS and API authorization tests pass; private-storage signer checks admin capability; Neon Production role `appmi_runtime` is scoped to `neondb/public`, has no BYPASSRLS/DDL/role-creation privileges, and has only the required API routine EXECUTE grants; Vercel Production `DATABASE_URL` is configured for this role | Automated and predeploy least-privilege checks PASS; deployed-runtime and authenticated UAT remain OPEN until a controlled deployment. RLS is not enabled indiscriminately. |
| P6 — release acceptance | Full CI run 45819812381 SUCCESS, 47 files / 283 tests; no Production data/schema change | Automated regression PASS; authenticated E2E, Excel desktop and final operational sign-off OPEN |

**Safety:** no Neon Production data/schema writes and no branch creation were performed. A controlled Vercel Production deployment is now READY. Do not describe UX-7/UX-8 or P2/P3/P4/P5/P6 as fully accepted until the explicitly open manual/runtime gates have evidence.

## 12. P5 least-privilege remediation follow-up — 26 November 2026

Neon Production now has a dedicated `appmi_runtime` login scoped to `neondb/public`. Direct connection checks confirmed no superuser, BYPASSRLS, CREATE, role-management, database-creation, or replication privileges; the role has DML on the 29 application tables, required sequence access, and EXECUTE only on the two stored routines invoked by the API. Vercel Production `DATABASE_URL` was updated as a sensitive variable. The owner credential remains outside the runtime environment for controlled migrations.

The role and environment configuration are predeploy-verified, and the latest available Production deployment uses `appmi_runtime` configuration. Actual runtime identity under authenticated API requests and browser workflow tests remain open. Never restore `neondb_owner` as the application runtime credential.

## 13. Finalization and Production deployment checkpoint — 26 November 2026

- Owner-authorized source branch: `main`; no new branch created.
- Current implementation and UX revisions remain the single-operator multi-task design; no multi-staff accounts, assignment, or approval hierarchy added.
- Latest source HEAD `855a1f450065bcbd5efdbc83d384914c919e29ff`; CI [45831231975](https://github.com/saintmi/APPMI/actions/runs/45831231975) SUCCESS: 47 files / 283 tests, Node 24, build/lint/dependency gate/workbook 17-sheet + manifest PASS. The final source change sets PWA manifest language to Indonesian.
- Vercel Production deployment `dpl_DE3uhky2uEpbZYaJzBcU51jW7CT5` READY from `main` commit `3bb88e7da671a6620e8151a16d6360eead66e2b4`; alias `appmi.vercel.app` assigned and root/assets respond HTTP 200. The latest `855a1f4` PWA manifest correction is not yet deployed because Vercel returned HTTP 402 deployment quota (100/day; retryAfter 24h).
- Post-deploy authenticated E2E, manual screen-reader/device audit, Microsoft Excel desktop acceptance, and independent object-storage backup/restore remain OPEN. These must not be marked accepted from CI alone.

## 14. Dokumen pendamping visual/layout/CSS — 26 November 2026

Dokumen tunggal yang mengikat untuk menerjemahkan rencana UX menjadi layout dan CSS adalah **[APP-MASTER-STAFF-UX-LAYOUT-CSS-SPEC.md](./APP-MASTER-STAFF-UX-LAYOUT-CSS-SPEC.md)**.

Dokumen pendamping tersebut memuat wireframe desktop/mobile, struktur App Shell dan navigasi, layout final Pusat Kendali, pola halaman domain, design tokens yang mengikuti `global.css`, CSS implementasi, breakpoint, pemetaan ke source, dan acceptance criteria visual/fungsional. Dokumen ini tidak menggantikan dokumen induk dan tidak memecah spesifikasi menjadi beberapa dokumen tambahan. Jika ada perbedaan, dokumen induk mengatur keputusan produk/workflow; dokumen pendamping mengatur visual/layout/CSS sesuai keputusan induk.


## 15. Implementasi revisi UX berdasarkan dokumen layout/CSS — 26 November 2026

Source checkpoint `e36b52397cce49f366d3245e2f1844a453d33a44` pada `main`. CI [45849208755](https://github.com/saintmi/APPMI/actions/runs/45849208755) SUCCESS: build, lint, dependency gate, workbook 17-sheet + manifest, 48 test files / 285 tests PASS.

Dashboard, App Shell, navigasi, Document Center, Document Workspace, dan lebar halaman domain sudah diimplementasikan mengikuti spesifikasi pendamping. Detail selector CSS dan layout aktual tercatat di [APP-MASTER-STAFF-UX-LAYOUT-CSS-SPEC.md](./APP-MASTER-STAFF-UX-LAYOUT-CSS-SPEC.md), bagian 14.

Panel resume dan job background tidak ditampilkan karena belum ada registry yang dapat membuktikan status dan rute pemulihannya. Tidak ada data dummy, perubahan schema/data Neon, atau branch baru. Authenticated UAT, keyboard/screen-reader audit, dan inspeksi visual perangkat nyata tetap terbuka; CI tidak boleh dianggap sebagai pengganti UAT.


## 16. UX-6/UX-7 final source hardening — 1 Desember 2026

- UX-2/UX-3/UX-4/UX-5: existing implementation retained after source audit; deep-link identity, Document Center filter persistence, unsaved-change warning, domain workflows, draft isolation, conflict checks, and the regression/security suites were not replaced or bypassed.
- UX-6: existing IndexedDB formDrafts recovery retained for Umat intake/scans, Umat edit, KK create/edit, Peristiwa form/options, and Import workbench. Drafts remain device/browser-profile scoped and are not synchronized to Neon or other devices.
- UX-7: hardened compact navigation as an accessible modal drawer. When closed on compact viewports it is removed from the accessibility/focus order (aria-hidden + inert); when opened it receives dialog semantics, initial focus, Tab/Shift+Tab focus containment, Escape close, and focus restoration to the menu trigger. Navigation controls and the menu trigger have 44px minimum touch targets on compact viewports.
- Added isolated focus-management regression coverage for initial focus, forward/backward boundary wrapping, Escape, and listener cleanup.
- Local verification on source HEAD f49e62143787fd516e926d2001a56a4374f7fdb0 plus working-tree changes: TypeScript/Vite production build PASS; ESLint PASS; full Vitest rerun: 49 test files / 288 tests PASS. Build continues to emit the existing >500 kB JavaScript chunk advisory; no build failure.
- UX-8: automated API/UI regression coverage is retained and rerun. Authenticated production browser acceptance (login through multi-scan, private preview/download, review, audit, export, offline/online, and multi-tab conflict) remains a separate operator-session gate; it must not be reported as passed without a valid authenticated browser session and recorded evidence.
- No Neon Production schema/data mutation, no storage-object mutation, and no production credential change were performed during this UX hardening.


## 17. Document Relationship UX 2.0 — 1 Desember 2026

Tujuan: mempercepat pencocokan dokumen dengan orang yang sudah terdaftar, tanpa dropdown panjang, tanpa asumsi pilihan harus kepala keluarga, dan tanpa perubahan master otomatis.

Keputusan UX:
- Label "Hubungkan dokumen dengan Umat"; jelaskan bahwa Umat terdaftar berarti individu dalam master APPMI, bukan sinonim kepala keluarga.
- Pencarian Umat/KK mendukung nama, ID Umat, NIK, KUB, alamat, nama kepala keluarga, nomor KK, dan ID KK.
- Hasil dikelompokkan per KK dengan metadata keluarga; orang tanpa KK tetap tampil.
- Pilih satu/beberapa orang, semua hasil, atau kosongkan pilihan.
- Label hubungan menyesuaikan kategori dokumen (KK, permandian/baptis, umum); kategori tidak membuat relasi otomatis.
- Orang yang sudah terhubung pada dokumen ini tidak ditawarkan kembali.
- Pengajuan multi-orang mengirim satu permintaan pending/audit per orang. Hasil parsial ditampilkan; kegagalan satu orang tidak membatalkan orang lain.
- API tetap memvalidasi admin, dokumen, Umat, allowlist peran, idempotensi, status PENDING, dan audit LINK. Tidak ada write ke tabel Umat/KK.
- Draft Umat/KK baru bukan bagian dari tombol pengaitan; gunakan workflow master yang berlaku untuk pemeriksaan duplikasi dan audit.

Batasan backend: master Umat/KK yang sudah dimuat aplikasi menjadi indeks pencarian sisi klien. Endpoint POST source-documents?action=link dipakai ulang per individu agar validasi dan audit tetap menjadi sumber kebenaran. Multi-orang adalah batch UX dengan hasil per item, bukan transaksi database all-or-nothing.

Acceptance: pencarian orang/keluarga; grouping KK; orang tanpa KK; no auto-select; multi-select; partial failure; duplicate protection; relasi baru tetap PENDING; tidak ada perubahan canonical.


## 18. Pengesahan langsung tautan dokumen oleh petugas berwenang — 1 Desember 2026

Keputusan operasional: akun admin yang digunakan petugas sensus adalah aktor berwenang untuk memvalidasi dan mengesahkan relasi dokumen-Umat. Pengaitan manual dari Document Workspace bukan proposal dan tidak masuk antrean konfirmasi.

Saat petugas menyimpan tautan, backend memverifikasi dokumen, checksum/storage VERIFIED, dan Umat canonical; kemudian dalam satu statement database atomik menyimpan relasi dengan status APPROVED, identitas/waktu pemeriksa, mengubah status dokumen menjadi APPROVED, serta mencatat audit MATCH/LINK dan DOCUMENT/APPROVE. Relasi yang sebelumnya PENDING dipromosikan; relasi APPROVED bersifat idempoten; relasi REJECTED tidak ditimpa dan menghasilkan konflik eksplisit. Data master Umat/KK tidak diubah.

Status NEEDS_CONFIRMATION tetap dipakai untuk kasus OCR atau konflik data yang memang belum dapat divalidasi; status tersebut bukan langkah lanjutan untuk tautan manual yang telah disahkan petugas di Document Workspace.


## 19. Pembaca scan non-destruktif dan cache perangkat — 1 Desember 2026

Preview gambar di Document Workspace menggunakan pembaca detail frontend. Zoom, rotasi, grayscale, kontras, dan kecerahan hanya memengaruhi tampilan browser. Petugas dapat menyimpan hasil peningkatan sebagai WebP ke IndexedDB lokal pada perangkat yang sedang digunakan. Hasil tersebut tidak dikirim ke API, Neon, maupun Object Storage dan tidak mengganti sumber asli.

Batas cache: 40 MB total, 8 MB per hasil, masa berlaku 7 hari; item kedaluwarsa dan item terlama dikeluarkan saat kapasitas perlu tersedia. Cache dapat dihapus per dokumen. File sumber, ukuran, checksum, metadata, dan proses verifikasi storage tetap tidak berubah. Jika browser menolak pemrosesan lokal (misalnya sumber lintas-origin tanpa izin CORS), scan asli tetap dapat dilihat dan fitur cache menampilkan pesan kegagalan tanpa mengubah file.
