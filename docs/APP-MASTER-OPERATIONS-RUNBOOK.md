# APPMI — Panduan Operasional Petugas dan Pemulihan

**Versi:** 1.3  
**Tanggal:** 26 November 2026  
**Repository:** saintmi/APPMI  
**Branch kerja saat ini:** main  
**Lingkup:** operasional backend/database Development dan Neon Production setelah konsolidasi 23 November 2026. Deployment aplikasi Production tetap terpisah.

## 1. Prinsip pengelolaan data

1. Database Umat/KK/Peristiwa adalah sumber data canonical. Workbook, scan, dan OCR adalah sumber pendukung.
2. Jangan menimpa nilai canonical yang sudah terisi hanya karena scan/OCR menunjukkan nilai berbeda. Tandai konflik sebagai **Perlu konfirmasi** dan minta keputusan petugas.
3. OCR adalah usulan, bukan keputusan. Petugas dapat meninjau dokumen tanpa OCR.
4. Dokumen baru berstatus **Menunggu** sampai petugas menyetujui, menolak, atau meminta konfirmasi.
5. Perubahan review harus melalui aplikasi agar audit trail tercatat. Jangan mengubah tabel canonical atau audit secara manual.
6. Perubahan status administratif tidak menghapus riwayat peristiwa.

## 2. Menambahkan Umat baru beserta scan

1. Masuk menggunakan akun petugas yang berwenang.
2. Buka **Umat → Tambah Umat** dan isi identitas minimum yang diwajibkan, termasuk KUB.
3. Pada bagian scan, pilih satu atau beberapa file. Pilihan dalam satu batch memakai kategori dokumen yang sama; pisahkan batch jika kategorinya berbeda.
4. Batas intake saat ini:
   - Maksimal 20 file per pendaftaran.
   - Gambar sumber maksimal 100 MB per file; gambar dikompresi sebelum disimpan.
   - Setiap turunan gambar maksimal 2 MB.
   - PDF tidak diubah dan maksimal 2 MB per file.
   - Total turunan dalam satu batch maksimal 40 MB.
5. Periksa pratinjau dan kategori sebelum menyimpan.
6. Simpan Umat. Identitas Umat dipersistenkan terlebih dahulu; scan kemudian diunggah berurutan ke private object storage dan diregistrasi ke antrean dokumen.
7. Setelah unggahan sukses, dokumen tetap **Menunggu verifikasi**. OCR tidak wajib.
8. Jika sebagian scan gagal, Umat tidak dibuat ulang. Buka Kartu Umat → Lampiran, lalu gunakan **Coba sinkronkan** untuk mengirim ulang scan yang tertunda. ID dokumen stabil terhadap Umat + SHA-256 sehingga retry tidak membuat salinan kedua.
9. Jika pesan menyatakan penyimpanan sesi belum terkonfirmasi, jangan mengirim formulir yang sama berulang kali. Cari ID Umat yang ditampilkan dan periksa status sinkronisasi terlebih dahulu.

## 3. Menambahkan scan ke Umat yang sudah ada

1. Buka Kartu Umat.
2. Pilih **Tambah Scan Dokumen Umat**.
3. Tentukan kategori, pilih file, lalu simpan.
4. Gambar dikompresi sebelum upload; PDF dipertahankan tanpa kompresi.
5. Server memverifikasi ukuran dan SHA-256 objek melalui HEAD dan read-back GET sebelum metadata diberi status **VERIFIED**.
6. Dokumen baru masuk antrean review. Mengunggah dokumen tidak otomatis mengubah data Umat.

## 4. Review dokumen secara manual (OCR tidak diperlukan)

1. Buka menu antrean dokumen **Needs Review**.
2. Pilih dokumen yang statusnya **PENDING** atau **NEEDS_CONFIRMATION**.
3. Pastikan pratinjau sumber tersedia. Hanya objek private yang berstatus **VERIFIED** yang dapat dipratinjau.
4. Periksa nama, tanggal, nomor dokumen, identitas, kategori, dan relasi Umat secara visual.
5. Pilih keputusan:
   - **Approve** jika dokumen dan relasinya benar.
   - **Reject** jika dokumen salah/tidak sah untuk tujuan tersebut.
   - **Needs confirmation** jika identitas, isi, atau relasi belum pasti.
6. Sertakan catatan yang menjelaskan alasan keputusan.
7. Untuk mengaitkan dokumen ke Umat, pilih Umat secara eksplisit. Jangan mengandalkan pencocokan nama saja.
8. Akses pratinjau dan keputusan review dicatat dalam audit trail. Dokumen sumber tidak boleh diganti oleh hasil koreksi OCR.
9. Untuk konflik terhadap data canonical yang sudah terisi, pertahankan nilai canonical dan minta konfirmasi. Persetujuan dokumen tidak berarti semua nilai OCR otomatis dipromosikan.

## 5. Review field dan proposal peristiwa

- Koreksi field OCR hanya merupakan proposal.
- Nilai canonical kosong dapat diisi setelah petugas menyetujui.
- Nilai yang sama tidak perlu ditulis ulang.
- Nilai yang berbeda harus tetap menjadi konflik/Needs Confirmation; jangan overwrite.
- Proposal peristiwa harus diperiksa terhadap Umat yang benar, tanggal, jenis peristiwa, dan pasangan bila relevan.
- Perkawinan memerlukan relasi kedua pihak yang valid. Periksa pasangan sebelum menyetujui.
- Keputusan final dan perubahan canonical harus dilakukan melalui UI review agar satu transaksi menyimpan keputusan, perubahan yang diizinkan, dan audit.

## 6. Ekspor workbook statistik

1. Pastikan perubahan Umat, KK, dan Peristiwa sudah tersimpan.
2. Buka menu Ekspor dan pilih template resmi 17 sheet.
3. Periksa ringkasan peringatan sebelum mengunduh. Perbaiki ID duplikat, relasi orphan, KUB yang tidak dikenal, atau kapasitas sheet yang terlampaui.
4. Jangan menghapus atau mengubah formula, tabel, named range, validasi, dan struktur template.
5. Hasil ekspor adalah laporan, bukan sumber data canonical. Koreksi data dilakukan di aplikasi lalu ekspor ulang.

## 7. Koneksi terputus dan retry

- Data sesi lokal menggunakan IndexedDB/Dexie. Jangan menutup browser sebelum indikator penyimpanan lokal selesai.
- Setelah jaringan pulih, jalankan sinkronisasi dan periksa status konflik.
- Jangan mengulang submit Umat hanya karena permintaan jaringan timeout. Cari ID Umat terlebih dahulu.
- Retry scan Umat dilakukan dari Kartu Umat → Lampiran. Retry menggunakan identitas konten yang stabil dan tidak membuat duplikasi.
- Jika konflik revisi remote terjadi, muat ulang state terbaru sebelum melakukan perubahan berikutnya. Jangan memaksa overwrite.

## 8. Batas database dan migrasi

Target database:
- Neon project: tiny-band-97639755
- Development branch: appmi-development-2026-11-20 (br-billowing-cherry-a11u5dsk)
- Production branch: production (br-quiet-tooth-a1qh85gb)

- Runtime branch identity guard: Vercel Preview `EXPECTED_NEON_BRANCH_ID=br-billowing-cherry-a11u5dsk`; Vercel Production `EXPECTED_NEON_BRANCH_ID=br-quiet-tooth-a1qh85gb`. API readiness and database-backed authentication fail closed if the connected Neon branch or database `neondb` differs, or if the Vercel expected-branch variable is absent.
- Database: neondb

Status konsolidasi:
- Migrasi 0001–0024 telah diterapkan pada Development dan Production.
- Ledger kedua branch: 24/24 checksum identik.
- Final row counts kedua branch: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields, 85 identity matches, 46 event proposals.
- Duplicate IDs, orphan relationships, invalid constraints, dan invalid indexes: 0.
- Canonical Umat/KK/Peristiwa tidak ditimpa. Metadata pipeline dokumen overlap diselaraskan; nilai notes Production dipertahankan.

Aturan:
1. Development dan Production kini telah memiliki skema/data backend yang direkonsiliasi. Jangan melakukan overwrite seluruh branch atau mengganti branch Production.
2. Untuk migrasi berikutnya, gunakan `scripts/db-migrate.js` dan `scripts/migration-target.js` dengan project ID, branch ID, database, checksum, serta target eksplisit. Runner mendukung target Development dan Production.
3. Target Production hanya boleh dipilih dengan `MIGRATION_TARGET=production`, `EXPECTED_NEON_BRANCH_ID=br-quiet-tooth-a1qh85gb`, dan `ALLOW_PRODUCTION_MIGRATIONS=I_HAVE_VERIFIED_BACKUP_AND_REHEARSAL`. Gate ini hanya dipasang setelah backup terkini dan rehearsal versi migrasi yang sama diverifikasi.
4. Migrasi 0001–0024 pada konsolidasi ini dieksekusi dalam transaksi SQL terkontrol dan dicatat ke ledger setelah checksum diverifikasi; jangan menyatakan bahwa runner aplikasi yang mengeksekusinya.
5. Backup clone Production dipertahankan pada branch `br-red-sea-a1p4l5cf` (parent LSN `0/3E789140`; dibuat 23 November 2026). Branch ini tidak memiliki Data API endpoint. Jangan hapus sebelum ada backup provider-level pengganti yang telah diuji.
6. Neon Data API telah dinonaktifkan pada Development, Production, rehearsal, dan branch lama yang masih memilikinya. Hak akses `PUBLIC`, `anonymous`, dan `authenticated` pada schema `public` serta default privileges telah dicabut. Neon Auth signup dinonaktifkan dan localhost tidak diizinkan pada branch yang memiliki Neon Auth.
7. Bucket Production private `appmi-source-documents` telah dibuat dan kemudian diisi arsip 784 dokumen. Audit 26 Nov menemukan 784 objek aktual (208,062,944 byte), dan query Production menemukan 784/784 baris `storage_objects` berstatus VERIFIED. Probe sintetis 50 byte sebelumnya berhasil dan objek uji dihapus. Alur login→upload→API HEAD/GET→preview/download melalui browser Production tetap perlu UAT terautentikasi; jangan menyamakan inventaris bucket dengan penerimaan alur UI.
8. Arsip lama 784 dokumen telah disinkronkan ke bucket private Production. DB mencatat 784/784 VERIFIED dan inventaris bucket menunjukkan 784 objek dengan total 208,062,944 byte. OCR massal KUB 1–4 tetap pekerjaan non-blocking; jangan ubah status review OCR sebagai bagian dari sinkronisasi storage.
9. PITR provider-level Production telah diuji: snapshot pascakonsolidasi `snap-damp-block-a1iwu3vb` berhasil dipulihkan dan diverifikasi tanpa finalize/swap ke Production.
10. Periksa kapasitas dengan `npm run db:storage-budget` sebelum transfer massal.
11. Jangan menyimpan connection string, access key, secret, token, atau dump plaintext di repository, issue, atau log.

## 9. Backup dan pemulihan

- Logical restore rehearsal 23 November 2026 berhasil pada branch recovery yang sudah ada, branch ID br-broad-union-a1y2u6tt, schema appmi_restore_poc_20261123: 29 tabel, 8 routine/function, 5 sequence, 59 index, 275 constraint, dan 11 trigger. Seluruh row count serta digest tabel cocok dengan Development.
- Rehearsal tersebut adalah logical schema/data restore, **bukan** bukti PITR provider-level. Restore dilakukan ke schema terisolasi di branch recovery yang sudah ada; destructive pg_restore --clean pada schema public tidak digunakan karena schema tersebut dikelola provider dan berisi extension Neon.
- Clone backup Production `br-red-sea-a1p4l5cf` dibuat sebelum konsolidasi dan tetap tersedia. Ini salinan branch point-in-time, bukan restore dari snapshot provider.
- Snapshot lama 20 November (`snap-cold-leaf-a1hrmak9`) diganti dengan snapshot Production pascakonsolidasi (`snap-damp-block-a1iwu3vb`) karena kuota snapshot hanya mengizinkan satu snapshot. Clone branch pra-konsolidasi `br-red-sea-a1p4l5cf` tetap dipertahankan sebagai backup sebelum perubahan.
- Snapshot baru dipulihkan tanpa finalize ke branch `br-cool-mouse-a1do18xa` (`appmi-production-pitr-restore-check-20261123`). Restore branch siap, schema sama dengan Production, ledger 24/24 cocok, row counts identik, orphan/duplicate/invalid constraint/index = 0, dan Neon Data API nonaktif. Branch ini dipertahankan sebagai bukti pemulihan.
- Sebelum pemulihan apa pun, verifikasi neon.branch_id dan nama database dari koneksi yang digunakan. Hentikan proses jika identitas tidak tepat.
- Simpan backup dalam media terenkripsi dengan akses terbatas dan retensi yang jelas. Jangan mengunggah dump plaintext ke GitHub atau Vercel artifact.
- Uji pemulihan pada branch recovery/lingkungan terisolasi terlebih dahulu. Jangan melakukan eksperimen restore pada Production.
- Jangan menganggap keberhasilan pg_dump sebagai keberhasilan restore. Verifikasi schema, routine, sequence, constraints, row count, dan digest setelah restore.

## 10. Private object storage dan dokumen arsip

- Bucket dokumen adalah private: appmi-source-documents.
- Browser tidak boleh menggunakan URL object permanen. API hanya menerbitkan akses singkat setelah otorisasi dan pemeriksaan status VERIFIED.
- `api/source-documents-intake.js` mengizinkan hanya Neon Development `br-billowing-cherry-a11u5dsk` dan Neon Production `br-quiet-tooth-a1qh85gb`; bucket dan endpoint S3 harus cocok dengan branch yang terdeteksi dari database. Branch lain atau endpoint yang tertukar ditolak sebelum URL upload diterbitkan.
- Vercel Preview menggunakan target Development. Environment Production memiliki variabel storage/database tersendiri; aplikasi Production belum dideploy dan belum menjalani authenticated upload/preview UAT. Jangan menganggap probe langsung bucket sebagai bukti alur aplikasi.
- Metadata registry dan binary object storage terpisah. storage_objects hanya menyatakan objek tersedia setelah verifikasi ukuran/checksum.
- Sinkronisasi arsip lama KUB 1–4 dan OCR massal adalah pekerjaan tindak lanjut non-blocking sesuai keputusan pemilik 22 November. Jangan menahan operasional petugas hanya karena OCR/arsip massal belum selesai.
- Production dan Development masing-masing memiliki bucket private `appmi-source-documents`. Bucket Production dibuat 23 November 2026; probe PUT/GET 50 byte berhasil dengan SHA-256 cocok, lalu objek dihapus. Development bucket juga telah lulus probe sintetis sebelumnya.
- Source archive 784 scan telah disinkronkan ke bucket private Production; audit 26 Nov memverifikasi 784 objek (208,062,944 byte) dan 784/784 metadata VERIFIED. PITR PostgreSQL restore branch tidak membawa object storage; backup/retensi bucket harus dikelola dan diuji terpisah.
- Probe sintetis 44 byte pada 23 November berhasil PUT, HEAD, dan GET read-back dengan SHA-256 cocok melalui presigned URL Neon; objek probe langsung dihapus. Ini membuktikan endpoint bucket, bukan pengujian login/API aplikasi end-to-end.
- Sebelum menjalankan sinkronisasi arsip, lakukan dry-run, pastikan target 225 MiB, cocokkan source hash/size, dan jangan mengunggah sumber yang mismatch sebagai VERIFIED.

## 11. Catatan risiko dan batas rilis

- Dependency remediation: `glob` dipatok ke 14.0.2 dan `minimatch` ke 11.0.9 melalui overrides yang kompatibel dengan build saat ini. npm audit terbaru: 0 moderate, 0 high, 0 critical. CI kini menggagalkan build bila ada moderate/high/critical.
- CI exact implementation commit `a314b9e2806617e8dc7a9c68b0f077655a19e9a8`, run [45110280670](https://github.com/saintmi/APPMI/actions/runs/45110280670), SUCCESS: TypeScript/production build, ESLint, dependency gate (0 moderate/high/critical), 17-sheet workbook smoke/manifest, dan 43 test files / 254 tests lulus. CI dokumentasi terbaru pada HEAD `6b0407951d92aff648fb2bf81dea8dd85842880c`, run [45113020542](https://github.com/saintmi/APPMI/actions/runs/45113020542), juga SUCCESS.
- Neon Data API tidak digunakan oleh kode APPMI; backend menggunakan server-side `DATABASE_URL` dan endpoint `/api`. Data API dinonaktifkan untuk Development dan Production; role publik tidak lagi memiliki schema/table/sequence/function privileges. Readiness gate API juga fail-closed jika grant publik muncul kembali.
- Neon Auth tidak digunakan oleh login APPMI yang memakai custom API/session. Pendaftaran Neon Auth dimatikan dan localhost origin ditolak pada branch yang mengaktifkan Neon Auth. Jumlah Neon Auth user pada Development dan Production sebelum penutupan: 0.
- Vercel Preview API masih dilindungi deployment authentication. Tidak dibuat public share/bypass link karena aplikasi memuat data umat; authenticated runtime UAT login/role, upload, preview/download, manual review, multi-tab dan offline/online belum dilakukan.
- PITR provider-level Production telah diuji: snapshot `snap-damp-block-a1iwu3vb` pascakonsolidasi dipulihkan tanpa finalize ke `br-cool-mouse-a1do18xa`. Restore branch `ready`, ledger 24/24 dan seluruh row counts cocok dengan Production, invalid constraints/indexes = 0. Production tidak di-swap atau ditimpa. Backup clone pra-konsolidasi `br-red-sea-a1p4l5cf` tetap dipertahankan.
- Excel desktop visual/pagination acceptance belum dilakukan. LibreOffice structural smoke dan manifest CI tidak menggantikan pemeriksaan Microsoft Excel desktop.
- Production database telah dikonsolidasikan; merge ke main dan deployment aplikasi Production tetap terpisah dan belum dilakukan.

## 12. Checklist sebelum petugas mulai bekerja

- [ ] Akun petugas dapat login dan sesi aktif.
- [ ] Data Umat/KK/Peristiwa tampil sesuai database terbaru.
- [ ] Petugas memahami bahwa scan/OCR tidak menimpa nilai canonical.
- [ ] Upload scan baru berhasil dan statusnya Menunggu.
- [ ] Dokumen VERIFIED dapat dipratinjau dan aktivitas tercatat.
- [ ] Petugas dapat menyetujui/menolak/meminta konfirmasi tanpa OCR.
- [ ] Konflik identitas dan pasangan ditangani secara manual.
- [ ] Ekspor 17 sheet dapat diunduh dan peringatannya diperiksa.
- [ ] Prosedur retry dan larangan submit ulang setelah timeout dipahami.


## 13. Bukti PITR Production — verifikasi 23 November 2026

1. Snapshot pascakonsolidasi: `snap-damp-block-a1iwu3vb`, sumber Production `br-quiet-tooth-a1qh85gb`, dibuat 23 November 2026 pukul 04:35:40Z.
2. Snapshot dipulihkan dengan `finalize=false` ke branch `br-cool-mouse-a1do18xa` (`appmi-production-pitr-restore-check-20261123`). Status restore `restored`, branch `ready`; Production tetap menjadi branch utama dan tidak di-swap.
3. Verifikasi Production dan restored branch: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields, 85 matches, 46 proposals, 24 migration entries; invalid constraints/indexes = 0. Ledger checksum Production = Development = 24/24.
4. Branch restored dipertahankan sebagai bukti drill. Jangan finalize atau swap branch ini ke Production tanpa instruksi baru dan rencana cutover yang disetujui. PITR branch ini tidak memulihkan Neon Object Storage bucket; bucket harus dicadangkan dan diuji secara terpisah sebelum menyimpan dokumen operasional di sana.
5. Backup clone pra-konsolidasi `br-red-sea-a1p4l5cf` tetap tersedia terpisah dari snapshot pascakonsolidasi. PITR snapshot/restore ini memverifikasi PostgreSQL branch; Neon Object Storage bucket tidak muncul pada branch hasil restore dan harus diperlakukan sebagai media terpisah dengan backup/retensi sendiri. Saat pengujian PITR, bucket object storage tidak muncul pada branch restore (0 objek di branch restore), sementara audit terpisah pada Production 26 Nov menemukan 784 objek aktual. PITR PostgreSQL tidak membuktikan pemulihan bucket; siapkan backup/retensi object storage terpisah.


## 14. Production intake branch guard — 23 November 2026

- API intake scan Umat sekarang memetakan branch Development dan Production ke bucket `appmi-source-documents` serta endpoint branch-specific yang benar.
- Sebelum operasi upload/registrasi, API membaca `neon.branch_id` dan nama database; hanya dua branch allowlist dengan database `neondb` yang diterima. Nilai `AWS_BUCKET` dan `AWS_ENDPOINT_URL_S3` wajib cocok dengan branch. Mismatch menghasilkan 503 dan tidak menerbitkan signed upload URL.
- Regression tests mencakup Production target yang cocok dan Production database dengan Development endpoint yang salah; CI run `45132325949` lulus pada commit implementasi `016d696ed0e1584e78035ad7ec97faa2aa74887d` (43 files / 256 tests).
- Production runtime upload, HEAD/GET verification dengan application credential, preview/download, dan manual-review browser flow masih wajib diuji setelah sesi autentikasi tersedia. Tidak ada Production app deployment dalam fase ini.


## 15. Runtime database branch guard

- Preview must use `EXPECTED_NEON_BRANCH_ID=br-billowing-cherry-a11u5dsk` and Development `DATABASE_URL`.
- Production must use `EXPECTED_NEON_BRANCH_ID=br-quiet-tooth-a1qh85gb` and Production `DATABASE_URL`.
- API schema readiness verifies exact branch ID + database name. Authentication/session DB operations call the shared guard before reading or writing. On Vercel, missing expected branch ID is an error, not a permissive fallback.
- The Production expected branch ID environment variable has been configured. This does not deploy the application; a future Production deployment will pick up the guard and fail closed if its database URL is pointed elsewhere.


## 16. Production recovery and migration 0025 — 26 November 2026
- Production `br-quiet-tooth-a1qh85gb` was compared with PITR restore `br-cool-mouse-a1do18xa`: ledger/checksums 24/24 and PostgreSQL row counts identical. No swap/rollback was needed and none was performed.
- Production bucket `appmi-source-documents`: 784 private objects, 208,062,944 bytes; `storage_objects`: 784 VERIFIED rows. PITR restore branch has no object-storage objects; maintain separate bucket backup/retention.
- Migration 0025 rehearsed on existing rehearsal branch and applied transactionally to Production. Ledger 25 entries; checksum `c7850ffbeabb008b2a35524d2845bd4c8d198654ab5093203fae4d8eed54da0c`; old single-approved-person index absent, relation unique index retained, review function has nine arguments.
- Fresh post-migration snapshot attempt failed (`snapshots limit exceeded`). Preserve the sole manual snapshot and restored branch. Do not delete the only snapshot without an independently verified replacement.
- Remaining: authenticated browser UAT for login/roles, upload, app credential HEAD/GET, preview/download, multi-person mapping, audit, offline/online, multi-tab and export; then exactly one Production deployment. Ignore Build Step remains `exit 0` until release gates pass.


## 17. Production deployment — 26 November 2026
- Vercel Ignore Build Step `exit 0` dihapus (`commandForIgnoringBuildStep=null`) dan satu Production deployment dibuat dari GitHub `main` commit `82805de986c313cf3ceb5fd62c0279bead7b1d3c`.
- Deployment ID: `dpl_2kFp7CuT83gonGMYMceFy4QbhqZX`; final Vercel state `READY`; aliases include `appmi.vercel.app`.
- `npm run build` completed: TSC/Vite build succeeded. Non-blocking warnings: unknown npm `cache-dir` config, tesseract.js install-script allowlist warning, and 711.74 kB JS chunk warning.
- Runtime logs and runtime errors query returned no entries. Authenticated browser UAT has not been performed; zero logs is not proof of successful login or feature workflows.
- Vercel project metadata still reports `live:false` while deployment is READY. Confirm the domain alias resolves correctly and perform authenticated UAT before marking final operational acceptance.


## 12. Checkpoint rilis Production — 26 November 2026

- Source branch `main`; CI final [45827314566](https://github.com/saintmi/APPMI/actions/runs/45827314566) PASS, 47 test files / 283 tests, Node 24.
- Vercel deployment READY: `dpl_9sFgA7J5J25sWxQLHv6R4YFfGExU`, commit `b9b6676f42cc71cd8490b77562952a6b94cf5718`, alias `appmi.vercel.app`.
- Neon Production tetap `br-quiet-tooth-a1qh85gb/neondb`; runtime role `appmi_runtime` least-privilege. Jangan mengganti `DATABASE_URL` ke `neondb_owner`.
- Private storage: bucket `appmi-source-documents`, 784/784 objek VERIFIED. `RUN_SOURCE_STORAGE_SYNC=false` harus tetap dipertahankan pada build normal.
- Jangan melakukan migrasi atau perubahan data Production hanya untuk UAT. Gunakan data uji sintetis dan hapus melalui alur aplikasi yang diaudit jika ada transaksi pengujian yang dibuat.
- UAT autentikasi/storage, aksesibilitas manual, Excel desktop, dan backup object-storage independen belum dibuktikan. PostgreSQL PITR tidak mencakup object storage.
- Build Vercel memiliki warning chunk JavaScript 721.67 kB dan npm config/install-script warning; tidak menghalangi deployment READY.

**Aturan rilis:** jangan menganggap status READY sebagai bukti bahwa petugas sudah menyelesaikan UAT. Catat hasil login, upload/HEAD/GET, preview/download, review, export, offline/online, dan multi-tab secara terpisah.
