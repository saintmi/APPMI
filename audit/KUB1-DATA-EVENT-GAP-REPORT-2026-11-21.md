# LAPORAN GAP DATA PERISTIWA — KUB 1

Tanggal pemeriksaan: 21 November 2026  
Target database: Neon Development APPMI  
Status: temuan awal berbasis inventaris metadata dan agregasi database; bukan final acceptance.

## 1. Ruang lingkup dan batasan

Folder KUB 1 memuat 178 berkas gambar dalam tujuh kategori:
| Kategori folder | Berkas |
|---|---:|
| KK | 25 |
| KTP | 40 |
| Surat Baptis | 53 |
| Surat Komuni | 15 |
| Surat Krisma | 19 |
| Surat Nikah Gereja | 17 |
| Surat Nikah Sipil | 9 |
| **Total gambar** | **178** |

Catatan baseline sebelum unggahan arsip 21 November: root folder memuat `KK.rar` (sekitar 59 MB). Pada baseline tersebut arsip belum diekstrak sehingga 178 hanya menghitung file gambar langsung pada tujuh folder.

Semua 178 gambar sudah didaftarkan pada `dokumen_sumber` berdasarkan path, hash, ukuran, dan kategori folder. Inventaris metadata tidak berarti seluruh gambar sudah di-OCR.

## 2. Status pemrosesan OCR

| Status | Dokumen |
|---|---:|
| DISCOVERED — baru metadata | 166 |
| NEEDS_REVIEW — telah dibaca/ditelaah | 9 |
| CATEGORY_MISMATCH — isi berbeda dari folder | 3 |
| **Total** | **178** |

Kandidat OCR per field yang tersimpan: 56 field dari 7 dokumen yang sudah dibaca secara visual dan diekstrak field-nya. Selain itu telah dibuat 15 kandidat pencocokan dokumen-ke-Umat dan 14 proposal peristiwa berbasis dokumen; semuanya belum disahkan. Beberapa dokumen lain sudah ditelaah visual untuk klasifikasi, tetapi belum diekstrak ke kandidat field. Semua hasil masih berstatus PENDING; belum ada yang disahkan menjadi data canonical.

Temuan duplikasi hash: sedikitnya 5 kelompok hash duplikat antar-path. Ini perlu ditangani sebagai salinan/duplikasi sumber, bukan dihitung sebagai bukti peristiwa tambahan.

## 3. Baseline database KUB 1

- Umat: 78
- Total baris peristiwa: 417
- Baris peristiwa tanpa tanggal: 311
- Baris peristiwa tanpa keterangan: 311

## 4. Gap per jenis peristiwa

| Jenis peristiwa | Baris | Tanggal kosong | Keterangan kosong |
|---|---:|---:|---:|
| Baptis | 78 | 32 | 32 |
| Komuni Pertama | 78 | 59 | 59 |
| Krisma | 78 | 58 | 58 |
| Perkawinan Gerejani | 25 | 6 | 5 |
| Kematian | 78 | 78 | 78 |
| Perminyakan Suci | 78 | 78 | 78 |
| Mutasi Keluar | 1 | 0 | 0 |
| Pindah Alamat | 1 | 0 | 1 |
| **Total** | **417** | **311** | **311** |

### Interpretasi

1. Baris Baptis, Komuni Pertama, Krisma, Kematian, dan Perminyakan Suci masing-masing berjumlah 78, sama dengan jumlah Umat KUB 1. Pola ini mengindikasikan baris peristiwa dapat berupa placeholder per Umat. Baris tanpa tanggal/keterangan tidak boleh dianggap sebagai bukti sakramen atau kejadian.
2. Kematian dan Perminyakan Suci: seluruh 78 baris tidak memiliki tanggal maupun keterangan. Status ini harus diperlakukan sebagai belum ada data, bukan berarti semua Umat mengalami peristiwa tersebut.
3. Komuni Pertama dan Krisma: mayoritas baris belum memiliki tanggal/keterangan. Dokumen sakramen yang berupa riwayat multi-sakramen perlu dipisahkan menjadi kandidat peristiwa masing-masing.
4. Perkawinan Gerejani: 25 baris untuk 78 Umat. Perlu validasi pasangan, tanggal, dan apakah kedua pasangan sudah terhubung pada data Umat; tidak boleh menyimpulkan 53 Umat lainnya belum menikah hanya dari ketiadaan baris.
5. Pindah Alamat: satu baris dengan tanggal tetapi keterangan kosong; perlu melengkapi alamat asal/tujuan dan KUB asal/tujuan.
6. Tidak ditemukan baris KUB 1 untuk Diterima Masuk, Mutasi, Pindah Agama, atau Seminari Biara. Ketiadaan ini belum tentu gap karena bisa memang tidak ada peristiwa; perlu konfirmasi pengurus.

## 5. Risiko integritas yang ditemukan

- Ada berkas yang berada pada folder kategori yang tidak sesuai dengan isi visual.
- Ada beberapa kelompok file dengan SHA-1 identik lintas nama/kategori; satu kelompok memiliki tiga path.
- KK multi-anggota harus diurai per individu, bukan satu orang per berkas.
- Pernikahan menghubungkan dua Umat; jangan simpan sebagai satu peristiwa satu orang tanpa relasi pasangan yang eksplisit.
- Nama file bukan kunci identitas. Pencocokan harus menggunakan kombinasi nama, tanggal/tempat lahir, orang tua, NIK jika relevan, dan bukti dokumen.
- OCR belum diverifikasi petugas. Jangan melakukan auto-update terhadap tabel `umat`, `kk`, atau `peristiwa`.

## 6. Rekomendasi tindakan

1. Ekstrak dan audit isi `KK.rar`, lalu deduplikasi berdasarkan SHA-256.
2. Selesaikan OCR visual per dokumen untuk seluruh 178 gambar; tandai dokumen buram/tidak terbaca.
3. Review manusia terhadap kandidat field sebelum canonical mapping.
4. Bangun rekonsiliasi per Umat untuk Baptis, Komuni Pertama, Krisma, Perkawinan Gerejani, Kematian, dan Perminyakan Suci.
5. Untuk pernikahan, validasi dua pihak dan tanggal sipil/gerejawi secara terpisah.
6. Isi hanya peristiwa yang didukung dokumen atau konfirmasi resmi. Pertahankan status belum diketahui bila bukti belum ada.
7. Setelah review, buat laporan gap final yang memisahkan: dokumen tidak tersedia, dokumen belum terbaca, dokumen tidak cocok, peristiwa belum terdata, dan peristiwa tidak berlaku/tidak pernah terjadi.

## 7. Verifikasi pasca-inventaris

Jumlah tabel `dokumen_sumber` KUB 1: 178. Jumlah kandidat `dokumen_ocr_field`: 56. Jumlah canonical Umat/KK/Peristiwa tidak diubah oleh inventaris dan pilot OCR ini. Seluruh hasil OCR tetap menunggu review.


## 8. Pemetaan kandidat ke database (belum canonical)

Skema migrasi 0006 menambahkan `dokumen_umat_match` dan `dokumen_peristiwa_proposal`. Hasil awal:
- 15 kandidat hubungan dokumen–Umat: 11 PENDING dan 4 NEEDS_CONFIRMATION.
- 14 proposal peristiwa: 7 PENDING dan 7 NEEDS_CONFIRMATION.
- Proposal mencakup Baptis, Komuni Pertama, Krisma, Perkawinan Gerejani, dan Perkawinan Sipil.
- Seluruh kandidat memakai foreign key ke Umat yang sudah ada; kandidat dengan konflik tanggal lahir/nama pasangan tidak disahkan.
- Tidak ada INSERT/UPDATE/DELETE ke tabel canonical `umat`, `kk`, atau `peristiwa` pada tahap ini.

Proposal ini adalah daftar kerja untuk reviewer. Setelah disetujui, proses promosi ke tabel canonical harus memakai transaksi, audit log, idempotency, dan validasi duplikasi.


## 9. Addendum batch OCR berikutnya — setelah repository privat

Setelah akses repository privat dipulihkan, dilakukan OCR visual tambahan pada 9 gambar KUB 1:
- 5 surat Baptis (dua anak keluarga yang sama, seorang ibu, seorang umat dewasa, dan seorang anak dari keluarga lain);
- 4 KTP (dua orang dewasa dan dua anggota keluarga).

Hasil tambahan:
- 71 kandidat field baru tersimpan (53 dari 5 surat Baptis dan 18 dari 4 KTP).
- Akumulasi kandidat field OCR: 127.
- Akumulasi kandidat hubungan dokumen–Umat: 24 (17 PENDING, 7 NEEDS_CONFIRMATION).
- Proposal peristiwa tetap 21 (10 PENDING, 11 NEEDS_CONFIRMATION).
- Total dokumen terdaftar tetap 178; status pipeline: 161 DISCOVERED, 14 NEEDS_REVIEW, 3 CATEGORY_MISMATCH.
- Data canonical tetap 78 Umat dan 417 baris Peristiwa; tidak ada perubahan canonical.

**Temuan rekonsiliasi baru**
- Dua surat Baptis anak keluarga yang sama cocok dengan tanggal lahir dan nama Umat yang sudah ada.
- Surat Baptis ibu memuat nama lengkap lebih panjang dari nama canonical, sehingga perlu review.
- Surat Baptis umat dewasa memiliki perbedaan tempat lahir antara surat dan database; perlu konfirmasi sebelum mengesahkan.
- KTP pasangan dan anggota keluarga cocok dengan data Umat berdasarkan nama dan tanggal lahir; hubungan keluarga tetap perlu review.
- KTP dipakai sebagai bukti identitas pendukung, bukan sebagai bukti peristiwa sakramen.

**Batas OCR**
Status saat batch tersebut dibuat: OCR belum mencakup seluruh 178 gambar; 161 dokumen masih DISCOVERED dan tiga mismatch belum dituntaskan. Arsip RAR kemudian berhasil diekstrak pada 21 November (lihat Bagian 12).


## 10. Addendum batch OCR visual lanjutan — Komuni dan Krisma

Batch berikutnya memproses 7 gambar tambahan: 4 sertifikat Komuni Pertama dan 3 sertifikat Krisma. Semua hasil dicatat sebagai kandidat dan menunggu review.

**Akumulasi terkini dari Neon Development:**
- Dokumen gambar terdaftar: 178.
- Kandidat field OCR: 155.
- Kandidat pencocokan dokumen–Umat: 30.
- Proposal peristiwa: 28 (14 PENDING, 14 NEEDS_CONFIRMATION).
- Status dokumen: 155 DISCOVERED, 20 NEEDS_REVIEW, 3 CATEGORY_MISMATCH.
- Data canonical tetap: 78 Umat dan 417 Peristiwa.

**Gap canonical tetap sama pada pemeriksaan terakhir:**
| Jenis | Total baris | Tanggal kosong | Keterangan kosong |
|---|---:|---:|---:|
| Baptis | 78 | 32 | 32 |
| Komuni Pertama | 78 | 59 | 59 |
| Krisma | 78 | 58 | 58 |
| Perkawinan Gerejani | 25 | 6 | 5 |
| Kematian | 78 | 78 | 78 |
| Perminyakan Suci | 78 | 78 | 78 |
| Mutasi Keluar | 1 | 0 | 0 |
| Pindah Alamat | 1 | 0 | 1 |

Kandidat baru memperkaya proposal Baptis/Komuni/Krisma, tetapi belum dipromosikan ke tabel canonical. Pada saat catatan ini dibuat, 155 dokumen masih DISCOVERED dan 3 mismatch kategori belum selesai. Arsip KK.rar telah diekstrak pada pembaruan 21 November; OCR seluruh kategori tetap belum tuntas (lihat Bagian 12).


## 11. Addendum kebijakan auto-approval tanggal peristiwa (>80%)

Atas instruksi pemilik data, diterapkan kebijakan berikut:
- Tanggal peristiwa boleh disahkan otomatis jika pembacaan visual jelas dengan confidence di atas 80%.
- Data identitas vital selalu mengikuti database Umat yang sudah diverifikasi dari OCR KK. Perbedaan nama, tanggal lahir, tempat lahir, orang tua, pasangan, atau data identitas lain tetap berstatus NEEDS_REVIEW dan tidak boleh mengubah master Umat.
- Tanggal peristiwa yang lolos tetap harus terhubung ke Umat dengan identitas yang cocok; tidak ada auto-link berdasarkan nama saja.
- Tidak boleh membuat baris peristiwa ganda jika canonical event sudah ada.

### Penerapan pertama
- Confidence 95% dicatat pada 12 field tanggal dari batch visual Baptis, Komuni Pertama, dan Krisma.
- Dua proposal Baptis dengan identitas dan tanggal yang cocok persis dengan master Umat disetujui otomatis: Leonardus (24/07/2011) dan Laurentius (10/12/2017).
- Kedua tanggal tersebut ternyata sudah tercatat pada baris canonical masing-masing. Karena itu tidak dibuat baris baru dan tidak ada perubahan tanggal canonical; proposal ditandai APPROVED sebagai hasil rekonsiliasi sumber.
- Proposal lain tetap menunggu review karena terdapat tambahan/perbedaan nama, konflik tempat lahir, atau identitas belum cukup kuat. Tanggal yang terbaca jelas tidak otomatis membenarkan pengaitan ke orang yang salah.



## 12. Ekstraksi arsip KK dan OCR ulang KK — 21 November 2026

### Ekstraksi arsip
Keempat arsip RAR5 berhasil diekstrak ke direktori kerja terpisah. File sumber RAR tidak diubah.

| KUB | File hasil ekstraksi | Format | Byte hasil ekstraksi | Pemeriksaan duplikat byte-identik |
|---|---:|---|---:|---|
| KUB 1 | 25 | 24 JPG + 1 JPEG | 61,015,320 | 25 unik; tidak ada duplikat |
| KUB 2 | 36 | 36 JPG | 33,853,242 | 36 unik; tidak ada duplikat |
| KUB 3 | 15 | 14 JPG + 1 JPEG | 27,230,171 | 15 unik; tidak ada duplikat |
| KUB 4 | 37 | 37 JPG | 35,979,296 | 22 unik; 15 pasangan file duplikat byte-identik |

### OCR ulang dokumen KK KUB 1 dan KUB 2
- 25/25 gambar KK KUB 1 dan 36/36 gambar KK KUB 2 telah diproses ulang dengan OCR lokal Bahasa Indonesia + Inggris (Tesseract, layout otomatis), disertai hasil OCR alternatif dan confidence TSV.
- Median panjang hasil teks OCR: KUB 1 = 787 karakter; KUB 2 = 783 karakter. Satu file per KUB menghasilkan teks kurang dari 100 karakter.
- Confidence kata rata-rata dari keluaran TSV yang tersedia: KUB 1 = 43,4 (18 file memiliki nilai kata terukur); KUB 2 = 46,8 (35 file). Angka ini menunjukkan hasil mesin belum cukup untuk menyetujui field identitas otomatis.
- OCR hasil ekstraksi disimpan sebagai artefak kerja lokal. Belum ditulis ke tabel master kk/umat, dan tidak ada identitas canonical yang ditimpa. OCR ini adalah pemeriksaan ulang tambahan, bukan pengganti hasil KK yang sebelumnya diverifikasi manual.

### Rekonsiliasi jumlah KK terhadap database Development
| KUB | Gambar KK dari arsip | Baris public.kk saat ini | Selisih untuk ditelusuri |
|---|---:|---:|---:|
| KUB 1 | 25 | 25 | 0 |
| KUB 2 | 36 | 34 | 2 |
| KUB 3 | 15 | 15 | 0 |
| KUB 4 | 37 | 21 | 16 file; setelah deduplikasi 22 gambar unik, selisih 1 |

Selisih tidak langsung dianggap kehilangan data: nama file dapat berbeda dari nama kepala keluarga, dan satu keluarga dapat memiliki lebih dari satu scan. KUB 2 memiliki dua file sumber lebih banyak daripada baris KK; perlu rekonsiliasi file/scan sebelum membuat record. KUB 4 perlu deduplikasi terlebih dahulu.

### Batas cakupan dan status pipeline keseluruhan
Ekstraksi empat arsip selesai. OCR ulang yang selesai dalam tahap ini baru mencakup seluruh gambar KK KUB 1 dan KUB 2, bukan seluruh kategori dokumen kedua KUB.

| KUB | Dokumen terdaftar | OCR selesai di pipeline DB sebelum batch KK ini | DISCOVERED | NEEDS_REVIEW |
|---|---:|---:|---:|---:|
| KUB 1 | 178 | 23 | 155 | 20 |
| KUB 2 | 272 | 4 | 268 | 3 |

Hasil OCR lokal 61 KK belum mengubah hitungan pipeline DB karena belum dilakukan verifikasi field dan pencatatan ulang secara terstruktur. Tahap berikutnya adalah review visual per KK, rekonsiliasi dua selisih KUB 2, kemudian OCR kategori non-KK KUB 1 dan KUB 2.

### Gap peristiwa canonical terkini (Development)
| KUB | Total peristiwa | Tanggal kosong | Keterangan kosong |
|---|---:|---:|---:|
| KUB 1 | 417 | 311 | 311 |
| KUB 2 | 577 | 443 | 460 |

Kolom kosong bukan bukti bahwa peristiwa tersebut pasti terjadi. Khusus kematian dan perminyakan suci, ketiadaan catatan dapat memang benar. Pengisian tetap mensyaratkan dokumen pendukung, tanggal terbaca, dan tautan identitas yang kuat.

Tidak ada perubahan pada identitas canonical umat atau baris peristiwa dalam tahap ekstraksi/OCR ulang ini.
