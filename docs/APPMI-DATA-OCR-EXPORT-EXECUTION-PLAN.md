# APPMI — Rencana Eksekusi Kelengkapan Database, OCR, dan Ekspor Excel

Tanggal: 21 November 2026  
Branch kerja: `develop/production-readiness`  
Basis kode yang diaudit: `7ba27fc169f41095ec60e7ff35ef884370a510a7`

## Sasaran tahap

1. Mempertahankan seluruh data Umat/KK yang sudah diverifikasi petugas sebagai data canonical.
2. Menginventarisasi dan memproses dokumen dari folder KUB 1–4 melalui OCR lokal, tanpa mengubah sumber asli.
3. Merekam hasil OCR sebagai proposal per field dengan provenance dan review manusia.
4. Menghubungkan dokumen/peristiwa ke Umat yang benar tanpa auto-match berbasis kemiripan nama saja.
5. Menghasilkan workbook template dengan seluruh 17 sheet yang relevan terisi, relasi valid, formula dan komponen OOXML dipertahankan.

## Kebijakan data yang tidak boleh dilanggar

- Database yang sedang digunakan adalah sumber data paling mutakhir dan otoritatif.
- Nilai non-kosong yang telah dimasukkan/dikoreksi petugas tidak boleh ditimpa oleh OCR atau workbook.
- OCR boleh mengusulkan nilai untuk field kosong; petugas harus menyetujui sebelum commit.
- Perbedaan antara database dan dokumen menjadi konflik `PERLU_KONFIRMASI`, bukan overwrite.
- Jangan membuat fakta sakramental/event dari nama file, asumsi, atau OCR yang belum disetujui.
- Simpan file asli dan audit setiap koreksi, persetujuan, penolakan, serta pengaitan ulang.
- Dokumen identitas/gerejawi tidak dikirim ke LLM/cloud eksternal secara default. Jangan commit data pribadi mentah, OCR raw text, atau dump database ke repository.
- Tidak mengubah `main`, deployment Production, atau database Production. Gunakan hanya branch Neon Development yang telah dikunci di dokumen master.

## Inventaris metadata sumber (branch kerja)

Berdasarkan pohon Git pada 21 November 2026: 789 berkas di bawah folder empat KUB, termasuk arsip RAR dan folder tambahan tak terklasifikasi.

| Kategori | KUB 1 | KUB 2 | KUB 3 | KUB 4 | Total |
|---|---:|---:|---:|---:|---:|
| KK | 25 | 36 | 15 | 37 | 113 |
| KTP | 40 | 67 | 28 | 42 | 177 |
| Surat Baptis | 53 | 83 | 36 | 58 | 230 |
| Surat Komuni | 15 | 18 | 15 | 29 | 77 |
| Surat Krisma | 19 | 19 | 14 | 28 | 80 |
| Surat Nikah Gereja | 17 | 13 | 10 | 13 | 53 |
| Surat Nikah Sipil | 9 | 7 | 4 | 4 | 24 |
| Surat Kematian | 0 | 1 | 0 | 1 | 2 |
| RAR | 1 | 1 | 1 | 1 | 4 |
| Tambahan/tidak terklasifikasi | 0 | 29 | 0 | 0 | 29 |

Jumlah di atas berasal dari metadata path dan ekstensi Git, bukan hasil pembacaan isi dokumen atau jumlah umat. Dokumen multi-halaman/multi-orang tetap satu berkas sumber dan harus dibedakan dari jumlah rekaman orang/event.

## Audit kondisi implementasi yang mendasari rencana

- `src/ui/screens/Ekspor.tsx` memanggil `patchTemplate(buffer, st.umat, st.kk, settings)`; `st.peristiwa` belum dikirim ke exporter.
- `src/export/template-patcher.ts` menulis DATA UMAT, DATA KK, dan sel inti REKAP LINGKUNGAN; belum ada pemetaan isi sheet peristiwa pada jalur ekspor ini.
- Model `Peristiwa` generik pada `src/engine/types.ts` belum memiliki field typed per sheet dan FK eksplisit untuk kedua pasangan perkawinan.
- `Lampiran` telah punya kategori dasar, status verifikasi, confidence, sumber, SHA-256 dan reviewer; tetapi OCR raw result/per-field provenance dan lifecycle dokumen multi-orang belum menjadi registry end-to-end.
- `src/ocr/ocr-service.ts` merupakan parser KK, bukan adapter OCR tervalidasi untuk Baptis, Komuni, Krisma, Nikah Gereja dan Nikah Sipil.
- Template diketahui memiliki 17 sheet dan tes manifest memetakan kategori impor, tetapi ini belum membuktikan semua field bisnis dan ekspor runtime telah benar.

## Rencana kerja berurutan

### A. Baseline dan pemetaan canonical
1. Konfirmasi head branch, perubahan terkini, satu branch Neon Development, dan backup baseline.
2. Petakan semua field Umat, KK, Peristiwa, dokumen, penyimpanan file, dan relasi backend API/DB.
3. Bangun manifest template 17 sheet dari workbook binary yang benar-benar dipakai runtime. Manifest memuat nama sheet, header, kolom input vs formula, tabel, validation, named ranges, hidden LIST, kapasitas, relasi, drawing/chart, print areas dan SHA template.
4. Audit semua ID stabil, duplicate IDs, orphan FKs, records dan kapasitas. Hasil dihitung dari Development, tanpa mencatat identitas personal dalam log publik.

### B. Model domain dan registry dokumen
1. Definisikan typed event sesuai tiap worksheet; identitas event diturunkan dari Umat canonical.
2. Definisikan relasi pernikahan ke Umat A dan Umat B; satu dokumen dapat menunjuk dua orang.
3. Buat document registry dengan ID stabil, file/storage reference, checksum, ukuran, MIME, kategori, KUB/path relatif, page count bila tersedia, status, dan audit lifecycle.
4. Simpan OCR result per field: raw candidate, normalized candidate, confidence, source location/page, extraction version, source document ID, review decision dan reviewer.
5. Simpan file asli di object storage privat dengan metadata lifecycle terpisah dari snapshot state kecil. Tangani arsip RAR di pipeline ingest lokal terisolasi; validasi path traversal, ukuran, jumlah file dan jenis file.

### C. OCR kategori dan antrean review
Adapter dipisah per kategori. Field hanya diambil bila tercetak dan terbaca:
- Baptis: nama penerima, tanggal/tempat baptis, gereja/paroki, nomor register, orang tua/wali jika tercetak.
- Komuni: nama penerima, tanggal/tempat/pelaksanaan, paroki/gereja, nomor register bila ada.
- Krisma: nama penerima, tanggal/tempat, gereja/paroki, nama uskup/pelayan jika tercetak, nomor register bila ada.
- Nikah Gereja: kedua pasangan, tanggal/tempat, gereja/paroki, nomor register, saksi/pelayan bila tercetak.
- Nikah Sipil: kedua pasangan, tanggal/tempat pencatatan, instansi penerbit, nomor akta/register.
- KK/KTP: identitas utama untuk matching dan melengkapi field Umat/KK; tidak menjadi sumber overwrite atas database.

Setiap proposal menunjukkan preview, field, confidence dan sumber halaman. Low confidence atau konflik masuk antrean; tidak ada auto-approve dan tidak ada auto-link hanya dari nama.

### D. Integrasi data dan UI
1. Import batch satu KUB/kategori per job dengan resume/retry dan idempotency berdasarkan checksum.
2. Deteksi duplikasi berdasarkan checksum, nomor dokumen, kandidat identitas dan relasi; jangan hapus sumber.
3. Review petugas: Terima, Koreksi, Tolak, Perlu Konfirmasi, Link Umat, Link kedua pasangan.
4. Saat approval, isi field canonical yang kosong saja; bila field canonical berisi nilai berbeda, buat conflict record.
5. Buat event canonical hanya setelah dokumen/event disetujui dan tanggal benar-benar tercantum/terkonfirmasi.
6. Uji persistensi lokal, API, DB Development, reload, audit trail dan sinkronisasi.

### E. Ekspor Excel seluruh sheet
1. Patcher menggunakan manifest workbook, bukan koordinat tebakan.
2. Ekspor seluruh data Umat, KK dan event yang masuk ke sheet template: BAPTIS, DITERIMA MASUK, MUTASI, PINDAH AGAMA, KOMUNI PERTAMA, PERKAWINAN GEREJANI, PEMBUBARAN, PERMINYAKAN SUCI, KEMATIAN, SEMINARI BIARA, serta REKAP LINGKUNGAN, REKAP DETAIL dan DASHBOARD.
3. PETUNJUK dan LIST dipertahankan sebagai sheet template; tidak ditimpa data bisnis kecuali manifest menyatakan input.
4. Map semua kolom berdasarkan header dan kontrak bisnis; rumus tidak pernah ditimpa.
5. Relasi event -> Umat dan KK serta kedua pasangan nikah divalidasi. Identitas diturunkan dari Umat canonical.
6. Rekap aplikasi dan workbook memakai definisi canonical yang sama.
7. Validasi kapasitas sebelum menulis. Jika kapasitas terlampaui, gagalkan ekspor dengan rincian sheet, jumlah data, dan kapasitas; jangan truncate.
8. Pertahankan tables, autofilter, validation, defined names, styles, hidden LIST, drawing/chart, relasi OOXML, hyperlinks, protection dan print areas.

### F. Backtest dan acceptance
- Synthetic fixtures untuk semua 5 kategori surat, KK dan KTP; gunakan fixture yang disamarkan/sintetis.
- Multi-person document, marriage two-party link, duplicate file, duplicate candidate, low confidence, wrong KUB, unknown category, corrupted image, oversized file dan interrupted batch.
- DB-wins conflict tests: field kosong dapat diusulkan; field terisi tidak berubah; konflik tercatat.
- OCR approval -> canonical DB -> export -> re-import/round-trip untuk seluruh sheet.
- Zero duplicate canonical IDs; zero hidden orphan FKs; zero unreviewed OCR values in canonical facts.
- Formula/sheet/table/relationship integrity dan buka workbook melalui Excel/LibreOffice tanpa repair warning.
- Vitest penuh, TypeScript build, ESLint, CI dan backtest integritas pada commit SHA yang sama.
- Tidak menutup blocker/menyatakan final acceptance bila ada tes wajib gagal atau belum dijalankan.

## Urutan prioritas
1. P0: baseline data + manifest workbook + FK + template hash.
2. P1: typed event & marriage relation.
3. P2: registry dokumen + object storage lifecycle + OCR local + provenance/review.
4. P3: all-sheet Excel export.
5. P4: UI batch, review, reconciliation dan export summary.
6. P5: E2E, regression, security, backup/restore dan UAT.
7. P6: full audit, penutupan blocker, sign-off. Deployment tetap di luar cakupan hingga otorisasi terpisah.

## Definisi selesai utama
- Semua berkas sumber diinventarisasi dan setiap file memiliki status pipeline (belum diproses, diproses, gagal, duplikat, perlu review, terverifikasi/ditolak).
- Tidak ada nilai hasil OCR yang masuk ke database canonical tanpa persetujuan petugas.
- Semua dokumen yang disetujui terhubung ke Umat yang benar atau tetap terlihat sebagai kasus yang memerlukan penyelesaian.
- Seluruh 17 sheet diperiksa; seluruh sheet relevan terisi saat ada data sumber dan sheet template/non-input dipertahankan.
- Workbook berisi semua data eligible dari DB, tidak ada truncation atau orphan FK tersembunyi.
- Pengujian dan bukti final direkam pada SHA yang sama.


---

## Addendum pelaksanaan — 21 November 2026

Dokumen ini mengikuti prioritas terbaru pada `docs/APP-MASTER-REVISION-REFERENCE.md` v1.15. Urutan operasional yang wajib diikuti:

1. Inventarisasi ulang file pada HEAD branch terkini, lalu OCR visual ChatGPT per batch untuk semua dokumen KUB 1–4.
2. Klasifikasikan isi dokumen secara visual. Catat kategori folder dan kategori hasil pemeriksaan sebagai dua nilai berbeda. Nama/path tidak menjadi bukti jenis dokumen.
3. Rekonsiliasi usulan OCR dengan database Development. Pertahankan data canonical yang sudah ada; field yang berkonflik harus ditandai dan tidak ditimpa otomatis.
4. Lengkapi data Umat/KK dan event Baptis, Komuni, Krisma, Nikah Gereja, dan Nikah Sipil setelah verifikasi. Hubungkan kedua pasangan pada dokumen perkawinan.
5. Setelah kelengkapan database dibuktikan, revisi ekspor agar seluruh data eligible mengisi semua sheet yang relevan dari 17 sheet template.
6. Lanjutkan blocker aplikasi lainnya sampai full audit, backtest, regression, dan final acceptance.

### Temuan awal yang harus menjadi aturan pipeline

Pilot visual pada beberapa sampel menemukan label folder tidak selalu sesuai isi dokumen: sampel dalam folder Baptis tampak sebagai kartu Komuni, sampel dalam folder Krisma tampak sebagai dokumen perkawinan, dan sampel dalam folder Nikah Gereja tampak sebagai dokumen Nikah Sipil. Karena itu setiap file wajib melewati klasifikasi visual; mismatch dicatat sebagai `CATEGORY_MISMATCH` dan file sumber tidak diubah.

Satu sampel Surat Baptis telah dibaca secara visual sebagai pilot, tetapi hasilnya belum diverifikasi petugas. Tidak ada klaim OCR massal telah selesai, tidak ada data hasil OCR pilot yang ditulis sebagai fakta canonical, dan belum ada batch rekonsiliasi database yang dinyatakan lulus.

### Metode OCR yang diminta pemilik

ChatGPT visual reading menjadi metode OCR utama untuk pekerjaan ekstraksi ini karena OCR internal APPMI dinilai belum memadai. OCR aplikasi hanya alat bantu/komparasi. Hasil ChatGPT tetap merupakan kandidat ekstraksi yang wajib memiliki referensi sumber dan melewati review sebelum masuk database canonical.

### Pelaporan kemajuan wajib

Untuk setiap batch, catat: jumlah file ditemukan, siap diproses, selesai dibaca, gagal/low quality, duplikat, mismatch kategori, perlu review, disetujui, ditolak, berhasil ditautkan ke canonical, serta konflik terbuka. Laporkan jumlah dokumen terpisah dari jumlah umat dan jumlah event. Jangan menyatakan seluruh database lengkap hanya berdasarkan jumlah file atau jumlah OCR selesai.


### Hasil batch OCR awal — 21 November 2026

- Registry OCR per dokumen dan per field telah ditambahkan melalui migrasi 0005 dan diterapkan pada Neon Development.
- Batch pertama membaca 4 dokumen dari KUB 1: masing-masing satu sampel Baptis, Komuni Pertama, Krisma, dan Nikah Sipil.
- Tersimpan 27 kandidat field OCR. Semua masih `PENDING` dan seluruh dokumen `NEEDS_REVIEW`.
- Satu sampel Krisma memiliki ketidaksesuaian nama file dengan identitas yang tercetak. Tidak dilakukan auto-link.
- Jumlah data canonical setelah batch tetap: Umat 314, KK 95, Peristiwa 2.001. Tidak ada data canonical yang diubah.
- Registry baru berisi 4 dokumen dan 27 kandidat OCR; belum ada hasil yang disetujui petugas.
- Batch ini adalah pilot operasional, bukan OCR massal. Tahap berikutnya adalah memperluas pembacaan ke dokumen lain KUB 1, kemudian KUB 2–4, sambil melanjutkan audit matching dan review.


### Perluasan batch inventaris visual KUB 1

Empat dokumen tambahan telah diperiksa secara visual dan diregistrasikan: satu Nikah Gereja, satu dokumen folder Krisma yang isi sebenarnya Nikah Gereja, satu KTP, dan satu KK multi-anggota. Akumulasi registry menjadi 8 dokumen, dengan 1 mismatch kategori. Kandidat field OCR tetap 27 dari empat dokumen pada batch pertama; empat dokumen tambahan belum dihitung sebagai OCR field selesai karena belum ada kandidat field yang disimpan. Seluruh dokumen masih menunggu review. Data canonical tetap 314 Umat, 95 KK, 2.001 Peristiwa.


### Inventaris metadata KUB 1 dan proposal pemetaan — 21 November 2026

- 178 gambar dari tujuh folder telah didaftarkan ke Neon Development: KK 25, KTP 40, Baptis 53, Komuni 15, Krisma 19, Nikah Gereja 17, Nikah Sipil 9.
- Catatan baseline: root folder memuat `KK.rar` ±59 MB; arsip ini kemudian berhasil diekstrak pada pembaruan 21 November 2026.
- Registry: 166 DISCOVERED, 9 NEEDS_REVIEW, 3 CATEGORY_MISMATCH; ditemukan 5 kelompok hash duplikat.
- OCR visual menghasilkan 56 kandidat field dari 7 dokumen. 15 kandidat pencocokan dokumen-ke-Umat dan 14 proposal peristiwa telah disimpan pada tabel review.
- Migrasi 0006 menambah `dokumen_umat_match` dan `dokumen_peristiwa_proposal`. Semua proposal belum disahkan dan tidak mengubah tabel canonical.
- Laporan gap peristiwa: `audit/KUB1-DATA-EVENT-GAP-REPORT-2026-11-21.md`.
- Baseline KUB 1: 78 Umat, 417 baris peristiwa; 311 tanpa tanggal dan 311 tanpa keterangan. Gap rinci ada pada laporan audit.
- **Batas penting:** inventaris metadata selesai; OCR penuh seluruh 178 gambar dan ekstraksi arsip RAR belum selesai. Jangan menyatakan KUB 1 lengkap sampai OCR, review, rekonsiliasi peristiwa, dan pemeriksaan arsip tuntas.


### Batch OCR lanjutan setelah akses repository privat pulih

- Fetch repository privat, branch kerja, dan file gambar biner telah diuji berhasil.
- Batch visual baru membaca 5 Surat Baptis dan 4 KTP; 71 field kandidat baru disimpan.
- Akumulasi: 178 file gambar terdaftar, 127 field OCR, 24 kandidat relasi dokumen–Umat, 21 proposal peristiwa.
- Status pipeline: 161 DISCOVERED, 14 NEEDS_REVIEW, 3 CATEGORY_MISMATCH. Semua OCR dan proposal tetap PENDING/NEEDS_CONFIRMATION; tidak ada promosi otomatis ke canonical.
- Gap database: 78 Umat, 417 peristiwa; 311 tanpa tanggal dan 311 tanpa keterangan. Rincian pada audit/KUB1-DATA-EVENT-GAP-REPORT-2026-11-21.md.
- Pada baseline ini OCR penuh 178 gambar dan ekstraksi KK.rar belum selesai. Status terbaru ada pada addendum pembaruan 21 November 2026.


### Batch OCR Komuni dan Krisma KUB 1

- OCR visual tambahan: 4 dokumen Komuni Pertama dan 3 dokumen Krisma.
- Akumulasi: 178 dokumen terdaftar; 155 kandidat field OCR; 30 kandidat pencocokan dokumen–Umat; 28 proposal peristiwa (14 PENDING, 14 NEEDS_CONFIRMATION).
- Status pipeline: 155 DISCOVERED, 20 NEEDS_REVIEW, 3 CATEGORY_MISMATCH.
- Canonical tetap 78 Umat dan 417 Peristiwa. Tidak ada promosi otomatis.
- Gap canonical: 311 baris tanpa tanggal dan 311 tanpa keterangan; rinci per jenis dalam audit/KUB1-DATA-EVENT-GAP-REPORT-2026-11-21.md.
- Pada baseline ini belum selesai: OCR seluruh gambar, 3 mismatch, ekstraksi KK.rar, review manusia dan rekonsiliasi event. Ekstraksi KK.rar selesai pada 21 November; OCR seluruh kategori, review, dan rekonsiliasi masih berjalan.


### Pembukaan batch KUB 2 (21 November 2026)

- Inventaris KUB 2 sudah diregistrasikan: 272 gambar/dokumen dan satu arsip KK 33 MB. 28 file pada folder tambahan belum diklasifikasikan.
- Baseline canonical: 109 Umat, 576 peristiwa. Laporan gap: audit/KUB2-OCR-DATA-EVENT-GAP-REPORT-2026-11-21.md.
- Pilot OCR visual: 29 field, 3 relasi kandidat, 2 proposal peristiwa; satu proposal perkawinan disetujui karena sudah cocok dengan canonical (tanpa duplikasi).
- Satu salah kategori (folder Baptis berisi sertifikat Komuni) dan satu konflik tanggal lahir identitas sudah ditandai untuk review.
- Pada baseline KUB 2, 268 gambar masih DISCOVERED dan arsip KK belum diekstrak. Arsip kemudian diekstrak pada 21 November; KUB 2 belum selesai.



### Pembaruan ekstraksi arsip dan OCR ulang KK (21 November 2026)

- Keempat arsip RAR5 KK KUB 1–4 berhasil diekstrak. Inventaris hasil: KUB 1=25 gambar, KUB 2=36, KUB 3=15, KUB 4=37 file (22 unik setelah 15 pasangan duplikat byte-identik).
- OCR ulang lokal telah dijalankan untuk semua gambar KK KUB 1 (25/25) dan KUB 2 (36/36). Confidence mesin rata-rata masih rendah; hasil belum boleh dianggap terverifikasi dan belum menimpa master KK/Umat.
- Rekonsiliasi database: public.kk KUB 1=25, KUB 2=34, KUB 3=15, KUB 4=21. Dua file KUB 2 dan satu gambar unik KUB 4 perlu ditelusuri terhadap master; deduplikasi KUB 4 perlu diperhatikan.
- Tahap OCR seluruh kategori belum selesai. Baseline pipeline: KUB 1 178 dokumen (23 OCR selesai; 155 DISCOVERED; 20 NEEDS_REVIEW); KUB 2 272 dokumen (4 OCR selesai; 268 DISCOVERED; 3 NEEDS_REVIEW). Batch baru ini baru mengulang OCR kategori KK.
- Gap canonical: KUB 1 417 peristiwa (311 tanggal kosong, 311 keterangan kosong); KUB 2 577 peristiwa (443 tanggal kosong, 460 keterangan kosong). Kekosongan tidak otomatis berarti peristiwa harus dibuat.
- Tidak ada perubahan pada identitas canonical atau peristiwa canonical. Lanjutkan dengan review visual dan rekonsiliasi KK sebelum OCR dokumen non-KK secara berurutan.


### Koreksi dan status verifikasi ulang — 21 November 2026

Query ulang pada Neon Development mengonfirmasi angka canonical KUB 2: 109 Umat, 576 Peristiwa, 442 tanggal kosong, dan 459 keterangan kosong. Angka ini menggantikan angka gap KUB 2 sebelumnya yang berbeda. Query dilakukan dengan relasi Peristiwa ke Umat melalui `id_umat`, bukan menghitung seluruh tabel Peristiwa lintas KUB.

Status registry yang terverifikasi: KUB 1 = 178 dokumen (155 DISCOVERED, 20 NEEDS_REVIEW, 3 CATEGORY_MISMATCH); KUB 2 = 272 dokumen (268 DISCOVERED, 3 NEEDS_REVIEW, 1 CATEGORY_MISMATCH). Status OCR ulang KK lokal tidak otomatis mengubah status pipeline DB.

Cakupan yang selesai: ekstraksi keempat arsip KK; OCR mesin 25 scan KK KUB 1 dan 36 scan KK KUB 2. Cakupan yang belum selesai: review visual hasil KK, rekonsiliasi selisih jumlah scan dengan baris KK, OCR non-KK KUB 1 dan KUB 2, serta review semua kandidat field dan proposal terhadap canonical. Tidak ada promosi data canonical dalam pembaruan ini.
