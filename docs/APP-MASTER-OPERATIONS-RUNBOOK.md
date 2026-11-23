# APPMI — Panduan Operasional Petugas dan Pemulihan

**Versi:** 1.0  
**Tanggal:** 23 November 2026  
**Repository:** saintmi/APPMI  
**Branch kerja:** develop/production-readiness  
**Lingkup:** operasional Development/Preview dan persiapan konsolidasi backend/database ke Neon Production sesuai instruksi pemilik 23 November 2026. Deployment aplikasi Production tetap terpisah.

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
- Database: neondb

Aturan:
1. Development adalah sumber implementasi backend terbaru; Production adalah target konsolidasi setelah prasyarat backup, rekonsiliasi, dan cutover terpenuhi.
2. Jangan menimpa Production dengan branch Development atau mengganti branch Production. Data canonical Production harus dipertahankan dan data OCR/dokumen Development direkonsiliasi record-by-record.
3. Migrasi harus berurutan dan dijalankan melalui runner yang memvalidasi project, branch ID, database, checksum, serta target yang eksplisit. Runner mendukung target Development dan Production, tetapi target Production hanya dapat dipilih dengan `MIGRATION_TARGET=production`, `EXPECTED_NEON_BRANCH_ID=br-quiet-tooth-a1qh85gb`, dan `ALLOW_PRODUCTION_MIGRATIONS=I_HAVE_VERIFIED_BACKUP_AND_REHEARSAL`. Jangan memasang gate tersebut sebelum backup dan rehearsal sudah diverifikasi ulang.
4. Ledger Development memuat migrasi 0001–0023; SHA-256 seluruh 23 file cocok pada pemeriksaan 23 November 2026. Production belum memiliki tabel schema_migrations.
5. Read-only inventory 23 November 2026: Production 314 Umat, 95 KK, 2.001 Peristiwa, 450 dokumen sumber, 184 OCR fields; Development 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields.
6. Konsolidasi Production selesai 23 November 2026 setelah backup clone dan rehearsal migrasi/data berhasil. Production branch br-quiet-tooth-a1qh85gb kini memuat migrasi 0001–0023; ledger 23/23 checksum cocok dengan Development.
7. Backup clone Production dipertahankan pada branch br-red-sea-a1p4l5cf (parent LSN 0/3E789140; timestamp 2026-11-23T01:54:05Z). Jangan hapus branch ini sebelum retensi backup pengganti disepakati.
8. Final row counts Production = Development: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields, 85 matches, 46 proposals. Duplicate/orphan checks = 0; invalid constraints/indexes = 0.
9. Canonical Umat/KK/Peristiwa tidak ditimpa; isinya sama dengan Development (timestamp dikecualikan). Dokumen sumber overlap diselaraskan hanya pada metadata pipeline; notes Production dipertahankan.
10. storage_objects tetap 0 untuk arsip lama. Metadata registry dan OCR evidence telah dikonsolidasikan; binary arsip lama masih non-blocking dan tidak boleh ditandai VERIFIED sebelum sinkronisasi serta checksum read-back berhasil.
11. PITR provider-level belum diuji karena Neon menolak snapshot baru akibat batas snapshot. Backup clone branch adalah salinan point-in-time, bukan PITR provider-level. Lakukan snapshot/restore provider-level ketika kuota snapshot tersedia.
11. Periksa kapasitas dengan npm run db:storage-budget sebelum pekerjaan transfer massal.
12. Jangan menyimpan connection string, access key, secret, token, atau dump plaintext di repository, issue, atau log.

## 9. Backup dan pemulihan

- Logical restore rehearsal 23 November 2026 berhasil pada branch recovery yang sudah ada, branch ID br-broad-union-a1y2u6tt, schema appmi_restore_poc_20261123: 29 tabel, 8 routine/function, 5 sequence, 59 index, 275 constraint, dan 11 trigger. Seluruh row count serta digest tabel cocok dengan Development.
- Rehearsal tersebut adalah logical schema/data restore, **bukan** bukti PITR provider-level. Restore dilakukan ke schema terisolasi di branch recovery yang sudah ada; destructive pg_restore --clean pada schema public tidak digunakan karena schema tersebut dikelola provider dan berisi extension Neon.
- Clone backup branch Production dibuat pada 23 November 2026 sebelum mutasi dan tetap dipertahankan. Ini bukan PITR provider-level. Neon menolak snapshot baru karena batas snapshot tercapai; lakukan provider-level PITR saat kuota snapshot tersedia.
- Sebelum pemulihan apa pun, verifikasi neon.branch_id dan nama database dari koneksi yang digunakan. Hentikan proses jika identitas tidak tepat.
- Simpan backup dalam media terenkripsi dengan akses terbatas dan retensi yang jelas. Jangan mengunggah dump plaintext ke GitHub atau Vercel artifact.
- Uji pemulihan pada branch recovery/lingkungan terisolasi terlebih dahulu. Jangan melakukan eksperimen restore pada Production.
- Jangan menganggap keberhasilan pg_dump sebagai keberhasilan restore. Verifikasi schema, routine, sequence, constraints, row count, dan digest setelah restore.

## 10. Private object storage dan dokumen arsip

- Bucket dokumen adalah private: appmi-source-documents.
- Browser tidak boleh menggunakan URL object permanen. API hanya menerbitkan akses singkat setelah otorisasi dan pemeriksaan status VERIFIED.
- Metadata registry dan binary object storage terpisah. storage_objects hanya menyatakan objek tersedia setelah verifikasi ukuran/checksum.
- Sinkronisasi arsip lama KUB 1–4 dan OCR massal adalah pekerjaan tindak lanjut non-blocking sesuai keputusan pemilik 22 November. Jangan menahan operasional petugas hanya karena OCR/arsip massal belum selesai.
- Pada pemeriksaan terakhir, source artifact 784 scan berhasil dikemas, tetapi objek arsip lama belum disinkronkan ke bucket (storage_objects=0). Dokumen baru yang diunggah melalui alur intake akan masuk ke registry/private storage secara individual.
- Probe sintetis 44 byte pada 23 November berhasil PUT, HEAD, dan GET read-back dengan SHA-256 cocok melalui presigned URL Neon; objek probe langsung dihapus. Ini membuktikan endpoint bucket, bukan pengujian login/API aplikasi end-to-end.
- Sebelum menjalankan sinkronisasi arsip, lakukan dry-run, pastikan target 225 MiB, cocokkan source hash/size, dan jangan mengunggah sumber yang mismatch sebagai VERIFIED.

## 11. Catatan risiko dan batas rilis

- Audit dependency terakhir menemukan 4 moderate dan 0 low/high/critical. Temuan berada pada rantai build PWA/Workbox/glob/minimatch. Opsi perbaikan otomatis yang ditawarkan menurunkan vite-plugin-pwa ke 1.1.0, yang tidak mendukung Vite 8; jangan melakukan downgrade tanpa pengganti yang kompatibel dan regression penuh.
- CI terbaru pada run 45091865215 lulus: 42 test files / 248 tests; termasuk ekspor sintetis sesuai volume Development (314 Umat, 95 KK, 2.001 Peristiwa) dan 17 sheet. CI hijau tidak menggantikan browser UAT, uji lintas tab, pengujian login/session live, pemeriksaan Excel desktop, atau PITR provider-level.
- Endpoint API pada Vercel Preview masih dilindungi deployment authentication. Tidak dibuat public share/bypass link karena aplikasi memuat data umat; authenticated runtime UAT belum dilakukan.
- Konsolidasi backend/database ke Neon Production selesai 23 November 2026: 23 migrasi dan data OCR/dokumen telah disatukan; jumlah row serta integritas sudah direkonsiliasi dengan Development. Tidak ada merge ke main atau deployment aplikasi Production.
- Merge ke main dan deployment aplikasi Production tetap terpisah dari konsolidasi database dan tidak termasuk dalam pekerjaan ini.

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
