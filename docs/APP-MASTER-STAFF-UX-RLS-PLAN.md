# APPMI — UX Petugas Tunggal, Authorization & Database Security
**Living document — baseline audit 26 November 2026**

## Tujuan
Membuat APPMI benar-benar mendukung pekerjaan satu petugas operasional. Tidak diperlukan koordinasi antarpetugas, assignment, approval berjenjang, role matrix, atau isolasi antarpetugas. Fondasi tetap harus aman, dapat diaudit, dan mudah dikembangkan bila kebutuhan berubah.

## Batasan operasional yang wajib dipertahankan
- Repository: `saintmi/APPMI`, branch tunggal kerja `main`.
- Neon: project `tiny-band-97639755`, Production branch `br-quiet-tooth-a1qh85gb`, database `neondb`.
- Tidak membuat branch/database baru, tidak menghapus data, tidak melakukan migrasi massal, dan tidak melakukan deployment selama hardening/backtest belum lulus.
- Data canonical Umat/KK/Peristiwa tidak boleh ditimpa otomatis oleh OCR atau hasil impor.
- Dokumen sumber harus tetap private; akses scan harus melalui API terotorisasi dan dicatat.
- Prioritas: petugas dapat bekerja manual; OCR massal bukan prasyarat operasional.
- Batas Neon 350 MB; binary scan tetap di private object storage, metadata/relasi/audit di Neon.

## 1. Baseline audit aktual

### 1.1 UX yang sudah tersedia pada source
- Sidebar mengelompokkan Dashboard, Master Data, Dokumen & Bukti, Kualitas & Rekonsiliasi, Laporan, Administrasi.
- Rute tersedia untuk Beranda, Umat, KK, Peristiwa, Document Center, OCR Review, impor, konflik, duplikat, perubahan, rekap, ekspor, pengaturan, cadangan.
- Beranda menunjukkan ringkasan Umat/KK/Peristiwa, kelengkapan, antrean dokumen, relasi pending, scan belum terverifikasi, dan perubahan terkini.
- Document Center dan Workspace menyediakan pencarian/status/paginasi, preview private, serta pengaitan dokumen ke beberapa Umat sebagai usulan review.
- Kartu Umat dan Kartu KK telah menjadi editor canonical; penambahan Umat dapat menerima beberapa scan dan mempertahankan retry.
- UX harus dioptimalkan untuk satu petugas: satu antrean kerja pribadi, tanpa assignment/claim task/approval berjenjang.

### 1.2 Temuan autentikasi/otorisasi yang terbukti dari source
- `api/auth/login.js` memvalidasi satu pasangan credential dari environment (`APP_USERNAME`/`APP_PASSWORD`), bukan akun petugas individual dari `app_users`.
- `api/_lib/auth.js` menerbitkan JWT dengan `role: 'admin'` dan `createToken` memastikan baris `app_users` ber-role `admin`; sesi disimpan di `user_sessions`.
- `api/source-documents.js` dan `api/source-documents-intake.js` membatasi akses dokumen/intake dengan pemeriksaan `actor.role === 'admin'`. Ini menutup akses role lain, tetapi belum menyediakan role petugas yang dapat digunakan.
- `app_users.role` adalah kolom text; belum ada bukti skema akun multi-user, lifecycle undangan/nonaktif, scope KUB, atau permission granular.
- `src/auth/auth.ts` hanya menyimpan username di state runtime dan `/api/auth/me` mengembalikan username/role. UI belum memiliki capability map untuk menyembunyikan/menonaktifkan tindakan sesuai izin.
- Rute UI adalah navigasi hash; otorisasi wajib ditegakkan di API/server, bukan mengandalkan menu atau route guard.

### 1.3 Temuan Neon Production aktual
Audit katalog PostgreSQL read-only pada 26 Nov 2026:
- 29 tabel `public` diperiksa.
- **29/29 tabel tidak mengaktifkan RLS; 0 policy RLS.**
- Semua tabel dimiliki `neondb_owner`, role ini memiliki `BYPASSRLS=true`.
- Role `anonymous` dan `authenticated` tidak memiliki SELECT pada tabel yang diperiksa.
- Production telah menutup akses langsung Neon Data API / PUBLIC / anonymous / authenticated melalui ACL dan readiness gate yang ada.
- Kesimpulan: permukaan akses publik telah dikunci, tetapi ini **bukan** bukti RLS petugas. Karena aplikasi menggunakan shared server-side database owner connection, menambahkan policy saja tidak akan mengisolasi request. Owner/BYPASSRLS melewati RLS; bahkan FORCE ROW LEVEL SECURITY pada tabel tidak menggantikan desain koneksi non-owner dan konteks actor yang tidak dapat dipalsukan.
- **Jangan mengaktifkan RLS secara massal pada Production** sebelum koneksi runtime non-owner, transaksi actor context, migration rehearsal, serta negative/positive backtests tersedia.

## 2. UX target: berorientasi pekerjaan petugas

### 2.1 Kerangka navigasi
Pertahankan satu aplikasi dan menu utama yang sudah dikenal. Tingkatkan menjadi:
1. **Beranda / Tugas Saya** — antrean kerja yang actionable, bukan hanya angka statistik.
2. **Umat** — pencarian, daftar, Kartu Umat, riwayat, relasi keluarga, peristiwa, scan bukti.
3. **Keluarga (KK)** — kartu keluarga, kepala keluarga, anggota, perpindahan/relasi.
4. **Peristiwa & Sakramen** — pencatatan, verifikasi bukti, pasangan/relasi, timeline.
5. **Dokumen & Bukti** — Document Center, Workspace, scan, status verifikasi, relasi Umat/peristiwa.
6. **Review & Rekonsiliasi** — dokumen, field OCR, proposal peristiwa, konflik canonical, duplikat.
7. **Laporan** — rekap dan ekspor workbook.
8. **Administrasi** — akun/peran, pengaturan, audit, backup (khusus admin yang diotorisasi).

### 2.2 Beranda petugas
Tampilkan:
- Tugas saya: dialokasikan kepada petugas yang login; jika belum ada assignment, tampilkan antrean umum yang boleh diambil.
- Antrean per status: baru, sedang dikerjakan, menunggu bukti, menunggu konfirmasi, selesai, ditolak.
- Prioritas/umur antrean, KUB/scope, jenis tugas, dan alasan membutuhkan tindakan.
- Quick actions: tambah Umat, tambah scan, cari Umat/KK, review dokumen, selesaikan konflik.
- Indikator simpan lokal/sinkronisasi harus membedakan tersimpan lokal, menunggu sync, tersinkron, konflik, gagal; jangan menyebut tersimpan jika server belum mengonfirmasi.
- Perubahan terbaru harus menampilkan aktor, waktu, objek, dan ringkasan aksi sesuai izin.
- Statistik keseluruhan tidak boleh tercampur dengan tugas yang benar-benar menjadi tanggung jawab petugas.

### 2.3 Alur operasional wajib
**A. Umat baru**
1. Cari kemungkinan duplikat sebelum membuat identitas.
2. Buat profil dengan field minimum dan KUB yang valid.
3. Tambahkan satu atau beberapa scan; kategori harus bisa berbeda per file (bukan satu kategori untuk seluruh batch).
4. Tampilkan progress per file: dipilih, dikompresi, diunggah, diverifikasi, gagal/retry.
5. Persistenkan identitas sekali; retry scan tidak membuat Umat atau dokumen duplikat.
6. Tampilkan hasil akhir dan tugas verifikasi yang dihasilkan.

**B. Perubahan data Umat**
1. Buka Kartu Umat langsung dari nama di hasil pencarian/relasi.
2. Tampilkan ringkasan identitas, KUB, KK, status, kontak, timeline, dokumen bukti, audit.
3. Untuk field sensitif/berdampak, tampilkan sumber bukti dan status verifikasi.
4. Konflik tidak boleh overwrite; buat keputusan eksplisit dan catat alasan/aktor.

**C. Keluarga**
1. Buka Kartu KK dari Umat dan sebaliknya.
2. Tampilkan kepala keluarga dan anggota dengan relasi yang jelas.
3. Tambah/pindah anggota dengan konfirmasi dampak relasi.
4. Tolak nomor KK duplikat dan relasi orphan; perubahan tercatat di audit.

**D. Peristiwa/Sakramen**
1. Mulai dari Kartu Umat; pilih jenis, tanggal, pasangan bila relevan, lokasi/nomor register.
2. Bukti sumber wajib dapat dibuka sebelum keputusan final.
3. Deteksi kemungkinan duplikat; jangan membuat event canonical ganda.
4. Timeline menampilkan sumber bukti dan aktor yang menyetujui.

**E. Review dokumen**
1. Preview sumber private sebelum approve.
2. Hubungkan dokumen ke satu atau beberapa Umat dengan peran eksplisit.
3. Review dokumen, field, dan event proposal adalah keputusan terpisah.
4. OCR selalu proposal; nilai canonical terisi yang berbeda menjadi NEEDS_CONFIRMATION.
5. Tampilkan audit before/after, catatan, actor, waktu, request ID, dan status retry.

**F. Offline/sinkronisasi**
1. Tandai jelas perubahan lokal dan remote.
2. Tampilkan konflik CAS per record, jangan menimpa edit terbaru.
3. Retry aman/idempotent untuk upload dan submit.
4. Beri tindakan pemulihan yang jelas; jangan meminta petugas membuat ulang entitas yang mungkin sudah tersimpan.

## 3. Model akun dan permission yang harus dibangun

Gunakan akun individual, bukan satu shared password untuk seluruh petugas. Rekomendasi role baseline:
- **ADMIN**: kelola akun/role/scope, konfigurasi, pemulihan, seluruh data sesuai kebijakan.
- **OPERATOR**: buat/edit data operasional, unggah scan, ajukan relasi; tidak dapat menyetujui keputusan yang memerlukan reviewer bila segregation-of-duties diaktifkan.
- **REVIEWER**: review dokumen/field/event, menyetujui/menolak/minta konfirmasi; tidak mengelola akun atau rahasia sistem.
- **AUDITOR**: baca data dan audit sesuai scope; tidak mengubah canonical atau status review.
- **READ_ONLY** (opsional): baca data minimum sesuai scope; tanpa export sensitif kecuali diberi permission.

Permission harus granular dan diuji, bukan sekadar label role:
- `umat.read/create/update/status`
- `kk.read/create/update/membership`
- `peristiwa.read/create/update/approve`
- `document.read/upload/link/review/preview/download`
- `ocr.read/correct/approve/reject`
- `audit.read/export`
- `report.read/export`
- `users.read/invite/disable/role.assign`
- `settings.manage`, `backup.manage`

Scope data:
- Lingkungan/paroki dan KUB harus menjadi scope eksplisit.
- Default deny bila scope tidak ada.
- Admin global tidak otomatis berarti semua petugas dapat melihat semua data.
- Audit harus menyimpan actor ID immutable, bukan hanya username bebas dari request.
- Perubahan role/scope dan pencabutan sesi harus segera berlaku pada request berikutnya.

## 4. Arsitektur RLS — prasyarat sebelum implementasi Production

### Prinsip
RLS adalah lapisan pertahanan database, bukan pengganti API authorization. Implementasi hanya aman bila query aplikasi memakai role database non-owner/non-BYPASSRLS dan mengikat konteks actor pada transaksi yang sama dengan query data.

### Urutan desain yang diwajibkan
1. Buat tabel identitas petugas individual, role assignments, permissions, scope assignments, dan session revocation/versioning dengan FK/check constraints.
2. Token memuat immutable user ID dan session ID; role/permission authoritative dibaca server-side atau dicache dengan version invalidation. Jangan mempercayai role dari client.
3. API middleware: authenticate → resolve active user/session → authorize permission + scope → execute.
4. Siapkan role database runtime non-owner dengan hak minimum; credential hanya di Vercel environment secret, bukan repo. Owner tetap khusus migration/admin.
5. Query data berjalan melalui koneksi runtime non-owner. Actor context harus transaction-local dan tidak boleh bocor antar-request/connection pool. Jangan memakai `SET app.actor_id` session-wide tanpa jaminan reset.
6. Implementasi helper SQL/RPC yang memvalidasi actor/session server-side dan RLS policy fail-closed. Hindari policy yang mempercayai nilai GUC yang bisa diatur bebas oleh user database.
7. RLS scope diterapkan bertahap per domain: umat/kk/peristiwa, dokumen/storage metadata, review/audit, lalu konfigurasi/sesi. Tabel audit immutable.
8. Rehearsal semua migrasi di target yang sudah ada; tidak membuat branch baru. Bandingkan row counts/checksum dan jalankan negative tests sebelum Production.
9. Enable RLS pada Production hanya setelah koneksi runtime non-owner sudah dipakai, test matrix pass, dan rollback path diuji. Jangan mengaktifkan RLS pada 29 tabel sekaligus tanpa dependency map.

## 5. Backtest wajib

### 5.1 Authentication/session
- Akun aktif/nonaktif, password salah, rate limit, session expiry, logout/revoke, role change, scope change.
- Session milik petugas A tidak dapat dipakai sebagai B; token tampering dan stale session ditolak.
- Cookie HttpOnly/Secure/SameSite, CSRF/CORS, replay/idempotency, branch identity fail-closed.

### 5.2 Permission matrix
Untuk setiap role × endpoint × method × action:
- allow yang diharapkan (positive tests);
- 401 tanpa sesi;
- 403 role/permission kurang;
- 404 atau 403 untuk objek di luar scope tanpa membocorkan keberadaan data;
- 409 untuk stale/conflicting state;
- audit event harus ada untuk semua mutasi.
Uji direct API request, bukan hanya tombol/menu UI.

### 5.3 RLS isolation
Dengan role database runtime non-owner:
- A membaca record dalam scope: PASS.
- A membaca record di luar scope B: 0 rows/deny.
- A update/delete record di luar scope B: 0 rows/deny.
- A insert record dengan scope B dipalsukan: reject.
- Reviewer hanya dapat memutuskan task yang berada dalam scope/assignment.
- Auditor dapat membaca audit yang diizinkan, tetapi INSERT/UPDATE/DELETE/TRUNCATE audit ditolak.
- Role owner/migration bypass dibatasi pada operasi migrasi terkontrol.
- Pool reuse test: request A lalu B pada koneksi yang sama tidak membawa actor/scope A ke B.
- Missing/invalid actor context: default deny.
- Policy untuk SELECT/INSERT/UPDATE/DELETE diuji terpisah; FORCE RLS dan ownership diuji eksplisit.

### 5.4 Domain workflow
- Umat baru tanpa scan, dengan 1 scan, multi-scan kategori berbeda, upload partial failure, retry, checksum mismatch, duplicate bytes.
- KK duplicate number, membership add/remove/move, orphan prevention.
- Event duplicate, pasangan tidak valid, bukti tidak cocok, conflict canonical.
- Document link satu-ke-banyak, role relation, pending vs approved, preview/download authorization.
- OCR absent/manual review, low confidence, empty value, conflicting canonical, replay idempotency.
- Export sesuai permission/scope dan tidak bocor data lintas KUB.
- Audit immutable dan actor attribution.

### 5.5 UX/accessibility/resilience
- Desktop, tablet, mobile; keyboard-only, focus visibility, label/error association, empty/loading/error states.
- Search/filter/sort/pagination dan deep link.
- Unsaved changes warning, offline/online, multi-tab CAS, browser refresh/restore.
- Performa daftar besar, no duplicate submit, retry progress, readable error copy.
- PWA/cache tidak menyimpan response personal/private scan secara publik.

## 6. Acceptance gate
Jangan nyatakan siap operasional multi-petugas sebelum:
- akun individual dan role/scope assignment berfungsi;
- seluruh endpoint memakai centralized authorization;
- UI menampilkan capability sesuai permission;
- RLS berjalan pada koneksi runtime non-owner dan isolation tests pass;
- direct API bypass tests pass;
- private scan preview/download tests pass untuk sesi valid dan ditolak untuk sesi invalid;
- workflow end-to-end Umat→KK→Peristiwa→Bukti→Review→Audit→Ekspor pass;
- CI build, lint, unit, integration, security, migration rehearsal, dan browser UAT lulus;
- tidak ada regression pada 784 dokumen dan canonical records Production.

## 7. Status baseline dan batas bukti
| Area | Status 26 Nov 2026 | Catatan |
|---|---|---|
| Navigasi dan layar operasional dasar | IMPLEMENTED; UX MATURITY OPEN | Ada daftar/master data/dokumen/review/laporan, tetapi tugas petugas dan assignment belum terbukti. |
| Multi-user accounts | BLOCKER | Login masih memakai satu credential environment; JWT role selalu admin. |
| Granular permissions | BLOCKER | Belum ada authoritative permission/scope service. |
| RLS Production | NOT ENABLED | 29 tabel tanpa RLS; ACL public/API sudah ditutup. |
| Non-owner runtime DB role | BLOCKER | Runtime memakai shared owner connection; owner BYPASSRLS. |
| Private document API | ADMIN-ONLY | API menolak selain admin; belum ada role petugas terdefinisi. |
| Automated role/RLS backtests | NOT PROVEN | Harus dibuat sesudah arsitektur runtime role dan permission ditetapkan. |
| Authenticated multi-role browser UAT | OPEN | Tidak ada bukti sesi browser multi-petugas pada audit ini. |
| Production data integrity | PRESERVE | Jangan ubah canonical/data existing selama fase desain dan backtest. |

## 8. Catatan perubahan
- 26 Nov 2026 — Baseline audit source + Neon Production catalog. Mengidentifikasi 29/29 tabel RLS-off, owner BYPASSRLS, shared env credential login, JWT role admin-only, API dokumen admin-only. Setelah klarifikasi pemilik aplikasi, arsitektur disederhanakan untuk satu petugas: tidak ada koordinasi, multi-role, assignment, atau scope per-user. Menetapkan auth/API/database hardening dan backtest proporsional. Tidak ada perubahan database atau deployment pada audit ini.


## 9. Klarifikasi pemilik aplikasi — 26 November 2026

Saat ini hanya ada **satu petugas**. Karena itu, hapus dari ruang lingkup seluruh fitur koordinasi antarpetugas: multi-account, undangan, role operator/reviewer/auditor, assignment/claim tugas, approval berjenjang, segregation-of-duties, dan row-level scope per petugas. Satu akun operasional menjalankan seluruh workflow yang diperlukan. Keamanan tetap wajib pada autentikasi, session, API authorization, database grants, private object storage, audit trail, backup/restore, dan pengamanan operasi destruktif. RLS dinilai berdasarkan manfaat defense-in-depth untuk arsitektur single-principal; bukan target checklist yang dipaksakan.
