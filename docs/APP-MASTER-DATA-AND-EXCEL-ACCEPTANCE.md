> **ARSIP / SUDAH DIKONSOLIDASIKAN:** Dokumen ini bukan referensi kerja terpisah. Gunakan [`APP-MASTER-REVISION-REFERENCE.md`](APP-MASTER-REVISION-REFERENCE.md) sebagai satu-satunya referensi revisi APPMI hingga final acceptance.

---

> **Keputusan operasional wajib:** Sebelum mengerjakan APPMI, baca `docs/PROJECT-OPERATING-DECISIONS.md`. Repository sengaja **Public sementara** demi memudahkan revisi; status Public bukan blocker, tidak boleh menjadi alasan menunda pekerjaan, dan tidak perlu diminta diubah/dikonfirmasi ulang. Revisi berjalan di branch pengembangan; Production tetap terlindungi sampai acceptance/otorisasi. Data pribadi mentah tetap tidak boleh di-commit; gunakan minimisasi dan backup terenkripsi bila diperlukan.

# APPMI — Spesifikasi Data Master, Scan Gereja, Status Umat, dan Ekspor Excel
Tanggal: 20 November 2026
Branch: develop/production-readiness
Basis: docs/plan.md v1.3, template Form Statistik Umat (1).xlsx, kebutuhan tambahan pemilik aplikasi.

## 1. Tujuan dan acceptance intent
APPMI menjadi satu sumber data terhubung untuk Umat, KK, peristiwa, dokumen sumber, dan status keaktifan. Petugas tetap dapat memasukkan data manual; scan menjadi sumber ekstraksi dan verifikasi tambahan. Semua data yang memiliki padanan di template harus diekspor melalui #/ekspor dengan relasi antar-sheet yang konsisten dan dapat ditelusuri.

## 2. Prinsip plan.md yang dipertahankan
- Struktur, formula, tabel, dropdown, drawing, chart, hidden LIST dan print setup template harus dipertahankan. Gunakan patch OOXML, jangan tulis ulang workbook.
- Engine adalah sumber tunggal status, sinkronisasi identitas event, rekap, dan penanda.
- ID Umat dan KK stabil; nonaktif bukan hapus dan tidak boleh menggeser ID atau menghapus histori.
- Identitas pada sheet event diturunkan dari Umat terkait.
- OCR hanya usulan. Petugas harus meninjau, mengoreksi, lalu menyetujui. Data tidak diketahui tetap kosong/perlu dilengkapi, bukan dibuat-buat.
- Rekap UI dan workbook memakai aturan hitung canonical yang sama.

## 3. Kebutuhan tambahan yang dikonfirmasi

### 3.1 Sumber data gabungan
Sumber meliputi input manual petugas sensus, impor workbook, scan KK/KTP, serta dokumen gerejawi (baptis/permandian, krisma, komuni pertama, perkawinan gereja, dan jenis lain yang benar-benar ada di arsip). Data manual tetap first-class dan bisa melengkapi hasil OCR. Konflik antara sumber tidak diselesaikan otomatis; tampilkan Perlu konfirmasi.

Setiap field yang diimpor/diekstrak perlu menyimpan provenance internal: jenis sumber (manual/import/OCR), referensi dokumen/berkas, waktu ekstraksi, confidence untuk OCR, status verifikasi, dan aktor bila tersedia. Jangan menciptakan kolom Excel baru untuk metadata internal.

### 3.2 Registry dokumen gerejawi terstruktur
Lampiran generik saat ini belum cukup untuk merepresentasikan bukti sakramen. Tambahkan entitas dokumen dengan:
- ID dokumen stabil; Umat ID sebagai relasi utama; KK ID opsional; jenis dokumen.
- File asli, MIME, ukuran, waktu unggah, KUB/folder sumber.
- Hasil ekstraksi yang sesuai dengan dokumen yang benar-benar terlihat (contoh: tanggal/tempat baptis, nomor register, paroki penerbit, nama penerima, orang tua/wali bila tercetak; tanggal/tempat krisma/komuni; kedua pasangan, tanggal, gereja/paroki, nomor register untuk perkawinan).
- Raw OCR terisolasi untuk koreksi; confidence per field bila tersedia.
- Status review: belum ditinjau, perlu konfirmasi, terverifikasi, ditolak. Menolak ekstraksi tidak menghapus file asli.
- Riwayat koreksi/verifikasi dan pengaitan ulang.

Field ekstraksi per jenis dokumen harus mengikuti apa yang benar-benar tercetak pada dokumen. Semua field boleh belum diketahui; petugas dapat melengkapi manual.

### 3.3 OCR dan human-in-the-loop
- Ingest batch seluruh folder KUB 1–4 dan kategori dokumen yang tersedia.
- Klasifikasi berdasarkan folder, nama berkas, MIME, dan isi hanya sebagai saran.
- OCR lokal/offline sebagai default; dokumen identitas/gerejawi tidak dikirim ke LLM/cloud pihak ketiga secara default.
- UI menampilkan pratinjau scan, hasil ekstraksi per field, confidence, sumber, dan aksi Terima/Koreksi/Tolak.
- Matching ke Umat mengutamakan ID valid; bila tak ada, gunakan nama, tanggal lahir, relasi KK, KUB sebagai kandidat. Kemiripan nama saja tidak cukup untuk auto-link.
- Setiap anggota dalam KK diproses terpisah: tautkan ke umat yang ada atau buat umat baru setelah konfirmasi. Konflik/duplikat masuk antrean peninjauan.
- Dokumen historis dapat menghasilkan event hanya bila dokumen memang menyatakan event dan tanggalnya; jangan simpulkan tanggal dari nama berkas.

### 3.4 Tombol Aktif/Nonaktif admin
- Admin membutuhkan kontrol Aktif/Nonaktif di daftar Umat dan Kartu Umat.
- Nonaktif harus mencatat alasan/kategori, tanggal efektif, riwayat perubahan, aktor dan kemampuan mengaktifkan kembali.
- Nonaktif tidak boleh menghapus peristiwa, bukti sakramen, atau histori.
- plan.md saat ini memakai Status turunan peristiwa (Aktif/Meninggal/Pindah Agama/Pindah Keluar). Tombol admin memperluas model tersebut. Jangan menimpa field status turunan dengan nilai manual.
- Pisahkan status turunan peristiwa/kependudukan dari overlay status administratif. Rekomendasi hitung statistik: umat masuk hitungan aktif hanya bila status turunan memenuhi syarat aktif dan overlay administrasi aktif. Validasi makna kolom Status template sebelum finalisasi ekspor.
- Toggle perlu konfirmasi, audit, undo, serta tes reaktivasi.

### 3.5 Ekspor Excel lengkap dan relasi antar-sheet
- #/ekspor harus mengisi seluruh sheet relevan dari template, bukan hanya DATA UMAT, DATA KK, REKAP LINGKUNGAN.
- Sheet peristiwa (BAPTIS, KRISMA, KOMUNI PERTAMA, KEMATIAN, PINDAH AGAMA, MUTASI, DITERIMA MASUK, PERKAWINAN GEREJANI, PEMBUBARAN, PERMINYAKAN SUCI, SEMINARI BIARA dan sheet lain yang ada) harus terisi dari event canonical.
- REKAP LINGKUNGAN, REKAP DETAIL, DASHBOARD dan seluruh formula dihitung dari sumber canonical yang sama.
- FK logis konsisten: event Umat ID mengarah ke DATA UMAT; KK mengarah ke DATA KK. Identitas (nama/JK/tanggal lahir/lingkungan) event disinkronkan dari Umat. Perkawinan harus menghubungkan kedua pasangan menurut kolom template, bukan hanya teks nama.
- Kolom khusus setiap sheet harus dimodelkan secara eksplisit. Model Peristiwa generik saat ini belum cukup bila sheet memiliki field berbeda.
- Sel rumus tidak ditimpa. Tabel, filter, named ranges, dropdown, styles, drawing, chart, hidden LIST dan print areas dipertahankan.
- Jangan memotong data saat melebihi kapasitas tabel. Ekspor harus menghentikan proses dengan ringkasan yang menyebut sheet/kapasitas.
- Validasi sebelum unduh: ID ganda, FK yatim, relasi KK invalid, jumlah record tiap sheet, konsistensi status dan rekap. Tampilkan ringkasan ekspor.
- Scan mentah tidak disematkan ke workbook statistik kecuali template benar-benar menyediakan tempat. Scan tetap tersedia dari aplikasi dan backup/arsip dokumen.

## 4. Temuan implementasi dari source yang ditinjau pada main
1. Ekspor saat ini memanggil patchTemplate dengan Umat, KK, Settings saja; event tidak diberikan.
2. template-patcher saat ini menulis DATA UMAT, DATA KK, REKAP LINGKUNGAN (A5/B5/C5), kolom KUB AA/L, formula Jiwa. Tidak mengisi sheet event.
3. Model types punya Lampiran generik pada Umat/KK, belum ada entitas metadata dokumen sakramental terstruktur.
4. OCR service yang ada hanya membaca nomor KK, nama kepala keluarga, alamat, kabupaten/kota, provinsi.
5. Kartu Umat memperlihatkan lampiran generik dan data scan KK, belum ada registry status sakramen/bukti yang terstruktur.
6. Status engine menurunkan status dari peristiwa bertanggal; kontrol admin toggle Aktif/Nonaktif belum ditemukan di daftar Umat/Kartu Umat.
7. Peristiwa.tsx punya daftar jenis event, tetapi model event generik belum mendukung semua relasi/field khusus per-sheet, termasuk pasangan kedua pada perkawinan.
8. Struktur arsip menunjukkan folder KUB 1–4 dan kategori KK, KTP, Surat Baptis, Surat Komuni, Surat Krisma, Surat Nikah Gereja, Surat Nikah Sipil; sebagian KUB memiliki Surat Kematian. Ada pula arsip RAR. Audit hanya membaca nama file/folder dan metadata, tidak membuka isi identitas pribadi.
9. docs/Form Statistik Umat (1).xlsx dan public/template/Form_Statistik_Umat.xlsx terdaftar dengan SHA sama: 295fb75315bc1b39d49ee5f971d399fef2fbd5e7.
10. plan.md menyebut template 17 sheet. Binary workbook tidak dapat dibaca sebagai teks melalui konektor ini, sehingga pemetaan semua header/formula/FK tetap perlu dihasilkan dengan audit workbook berbasis artefak lokal.
11. Repo memuat arsip dan scan identitas pribadi. OCR batch tidak boleh mencatat konten pribadi ke log publik atau commit aplikasi. Gunakan fixture sintetis/disamarkan untuk pengujian.

## 5. Rencana implementasi di branch pengembangan
### P0 — Kontrak template dan ID canonical
- Hasilkan manifest machine-readable seluruh workbook: sheets (termasuk hidden), header, tabel, formula, style, dropdown, named ranges, print areas, relasi, kapasitas dan FK.
- Kunci stable ID Umat/KK.
- Modelkan event khusus per sheet dan validasi bentuknya.
- Buktikan template runtime SHA sama dengan file acuan.

### P1 — Model event dan status
- Pisahkan event per jenis dan relasi eksplisit Umat/KK/pasangan.
- Tambah status administratif Aktif/Nonaktif terpisah dari status hasil event.
- Buat toggle di daftar Umat dan Kartu Umat; alasan, tanggal efektif, konfirmasi, undo, audit.
- Uji tanggal efektif, reaktivasi, histori, dan dampak rekap/ekspor.

### P2 — Registry dokumen dan OCR
- Migrasi Dexie untuk entitas dokumen dan metadata ekstraksi/provenance.
- Adapter OCR modular untuk KK/KTP/Baptis/Krisma/Komuni/Perkawinan Gereja/Kematian sesuai arsip.
- Import folder batch melalui pemilih direktori/browser atau paket upload folder, memetakan KUB/kategori/file.
- UI review koreksi dan approve; matching Umat manual bila confidence rendah/duplikat.
- File asli dipertahankan dan setiap perubahan ekstraksi tercatat.

### P3 — Full workbook export
- Bangun ulang patcher berbasiskan manifest workbook.
- Tulis input cells semua sheet; jaga formula, shared strings, table refs, filter, relationship, drawings/chart, hidden LIST dan perhitungan.
- Pastikan semua ID/FK saling menunjuk benar.
- Samakan rekap aplikasi dan hasil hitung ulang workbook.
- Ringkasan ekspor mencakup jumlah Umat, KK, tiap jenis event, record yang tidak bisa diekspor, FK warning.
- Uji batas kapasitas tanpa pemotongan.

### P4 — E2E acceptance
- Input manual satu KK lengkap dengan kepala keluarga, pasangan, anak; perubahan profil menyinkronkan relasi.
- Scan sintetis tiap kategori → OCR proposal → koreksi manusia → tautkan ke Umat → ekspor.
- Duplikat kandidat diputuskan petugas lalu FK seluruh sheet tervalidasi.
- Toggle Nonaktif/Aktif; histori dan fakta sakramental tetap, rekap mengikuti aturan.
- Seluruh sheet ekspor terisi sesuai data sumber; Excel terbuka tanpa repair; formula/tabel/gambar/chart terjaga.
- Backup/restore mencakup registry dokumen dan metadata.

## 6. Kriteria penerimaan terukur
- 100% sheet template tercakup dalam manifest.
- 100% jenis event yang ada pada template dipetakan; tidak ada sheet yang diam-diam kosong saat data sumber tersedia.
- 100% event FK valid atau ditampilkan sebagai temuan; nol FK yatim tersembunyi.
- OCR tidak membuat fakta sakramental tanpa verifikasi petugas.
- Semua dokumen yang diunggah dapat ditautkan ke Umat yang benar atau ditaruh dalam antrean review.
- Toggle aktif/nonaktif tercatat, dapat dibatalkan/diaktifkan kembali, dan tidak menghapus data.
- Semua rekap UI = workbook yang dihitung ulang Excel/LibreOffice.
- Workbook dibuka tanpa repair warning dan mempertahankan formula, table, validation, drawing/chart/print areas.
- main, deployment Production, dan database Production tidak diubah sebelum acceptance eksplisit.

## 7. Keputusan spesifikasi yang perlu dikunci sebelum pengkodean perilaku final
- Makna Nonaktif: overlay administratif sementara atau mutasi keluar? Usulan: overlay administratif terpisah; mutasi tetap event.
- Apakah kategori dokumen inti sama pada seluruh KUB? Struktur folder menunjukkan kategori serupa, tetapi kelengkapan folder bervariasi.
- Kolom dokumen apa yang benar-benar diminta workbook? Harus mengikuti header sheet aktual; jangan menambah kolom template tanpa keputusan.
- Dokumen mentah disimpan terpisah dari workbook statistik. Export lampiran sebagai paket unduhan terpisah hanya bila dibutuhkan.
- Data yang tidak ada di sumber tetap kosong/Perlu dilengkapi.

## 8. Sumber yang ditinjau
- docs/plan.md v1.3, termasuk bagian model data, sinkronisasi, status, ekspor, impor multi-sheet, lampiran scan, acceptance.
- docs/Form Statistik Umat (1).xlsx dan public/template/Form_Statistik_Umat.xlsx (SHA sama menurut listing repo).
- src/export/template-patcher.ts; src/ui/screens/Ekspor.tsx.
- src/engine/types.ts, status.ts, rekap.ts, sync.ts.
- src/ocr/ocr-service.ts; src/ui/components/KkScanEntry.tsx; LampiranList.tsx.
- Listing folder dokumen KUB 1–4. Tidak memeriksa isi scan.
