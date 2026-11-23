# KUB 2 — OCR, Rekonsiliasi, dan Gap Data Peristiwa
Tanggal: 21 November 2026
Branch kerja: develop/production-readiness
Database: Neon Development branch br-billowing-cherry-a11u5dsk

## 1. Inventaris sumber

Inventaris GitHub menemukan 272 gambar/dokumen pada direktori KUB 2 dan satu arsip KK 33.193.142 byte (KKKUB2.rar). Arsip belum diekstrak. Dengan demikian jumlah entri sumber jika arsip dihitung adalah 273.

| Folder | File |
|---|---:|
| KK | 36 |
| KTP | 67 |
| Surat Baptis | 83 |
| Surat Kematian | 1 |
| Surat Komuni | 18 |
| Surat Krisma | 19 |
| Surat Nikah Gereja | 13 |
| Surat Nikah Sipil | 7 |
| Folder tambahan `file` (belum diklasifikasi) | 28 |
| **Total gambar/dokumen** | **272** |
| Arsip KKKUB2.rar | 1 |

Semua 272 gambar sudah dimasukkan ke registry `dokumen_sumber` KUB 2. Hash blob GitHub disimpan sebagai checksum sumber; ID registry dibuat unik per path agar file duplikat yang memiliki blob sama tidak bentrok. File di folder `file` diberi kategori `TIDAK_TERKLASIFIKASI`, bukan dipaksa masuk kategori berdasarkan nama. Sebagian file bernama Copy tampak sebagai kandidat duplikat dan perlu pemeriksaan hash/isi.

## 2. OCR visual yang sudah dilakukan (pilot awal)

Empat dokumen berhasil dibaca visual pada batch awal; dua dokumen lain memerlukan percobaan ulang karena image payload tidak dapat dirender. Hasil OCR yang dicatat:

1. **Andreas Jodi Prayogo** — file berada pada folder Surat Baptis tetapi isi sebenarnya Sertifikat Komuni Pertama. Tanggal 10 Juni 2007, Gereja Katolik St. Martinus Lanud Balikpapan / Paroki St. Klemens I Sepinggan; pelayan RP Felix Sumardjono MSF. Nama cocok dengan master Umat UM00080. Proposal KOMUNI PERTAMA disimpan PENDING agar dicek terhadap canonical event.
2. **Christian Hadiyanto** — satu lembar gabungan Kutipan Buku Permandian dan catatan Krisma. Baptis 10 Oktober 1971; Krisma 29 September 1991; Paroki St. Petrus & Paulus Balikpapan; nomor Buku II/745. Nama dan orang tua pada dokumen tercatat sebagai kandidat. Namun tanggal lahir dokumen 27 September 1971 berbeda dengan master Umat UM00103 (28 Agustus 1972). Karena DB-wins, dokumen NEEDS_REVIEW dan tidak dibuat relasi/event otomatis.
3. **Leony Aurelia Joan Salem** — Sertifikat Komuni Pertama, 18 Juni 2017, Paroki St. Klemens I; pelayan P. Agustinus Doni Tupen MSF. Subjek anak belum ditemukan sebagai Umat canonical KUB 2, sehingga tidak dihubungkan ke Umat ayah hanya berdasarkan nama keluarga.
4. **Antonius Ary Prasetyo dan Hanggana Raras Widiasakti** — Testimonium Matrimonii, perkawinan gerejani 21 Maret 2024 di St. Paulus Miki, Salatiga. Kedua nama cocok dengan master UM00087 dan UM00088. Event canonical UM00087 sudah mencatat tanggal dan pasangan yang sama. Proposal ditandai APPROVED; tidak dibuat event duplikat.

Total kandidat field OCR yang tersimpan: 29. Kandidat relasi dokumen–Umat: 3. Proposal peristiwa: 2 (1 PENDING, 1 APPROVED). Semua field OCR tetap PENDING untuk review, kecuali status proposal perkawinan yang sudah direkonsiliasi dengan canonical.

## 3. Status registry

| Status | Jumlah |
|---|---:|
| DISCOVERED | 268 |
| NEEDS_REVIEW | 3 |
| CATEGORY_MISMATCH | 1 |
| **Total** | **272** |

Satu mismatch teridentifikasi: file Baptis Andreas Jodi Prayogo sebenarnya Sertifikat Komuni Pertama. Tiga dokumen sudah melalui OCR visual dan menunggu review identitas/field; satu proposal perkawinan telah disetujui setelah dibandingkan dengan canonical.

## 4. Gap data canonical KUB 2

Database memuat 109 Umat dan 576 baris Peristiwa.

| Jenis peristiwa | Total | Tanggal kosong | Keterangan kosong |
|---|---:|---:|---:|
| Baptis | 107 | 54 | 62 |
| Diterima Masuk | 1 | 1 | 1 |
| Kematian | 107 | 106 | 106 |
| Komuni Pertama | 107 | 87 | 89 |
| Krisma | 107 | 78 | 83 |
| Mutasi | 1 | 1 | 1 |
| Perkawinan Gerejani | 37 | 6 | 8 |
| Perminyakan Suci | 107 | 107 | 107 |
| Pindah Agama | 1 | 1 | 1 |
| Seminari/Biara | 1 | 1 | 1 |

Kolom kosong adalah gap kelengkapan pencatatan, bukan bukti bahwa semua umat mengalami atau wajib mengalami setiap peristiwa. Kematian dan Perminyakan Suci khususnya harus diperlakukan sebagai peristiwa berbasis bukti, bukan diisi massal.

## 5. Aturan rekonsiliasi

- Tanggal peristiwa dengan pembacaan visual >80% dapat disetujui otomatis hanya jika identitas subjek/pasangan cocok dengan master.
- Database Umat hasil OCR KK yang telah diverifikasi manual adalah sumber kebenaran identitas (DB-wins).
- Konflik nama, tanggal/tempat lahir, orang tua, atau pasangan masuk NEEDS_REVIEW; tidak mengubah master Umat.
- Tidak auto-link berdasarkan nama saja.
- Tidak membuat event canonical ganda. Jika canonical sudah memuat event yang sama, proposal ditandai APPROVED sebagai rekonsiliasi tanpa insert baru.

## 6. Pekerjaan tersisa untuk KUB 2

- OCR visual 268 dokumen yang masih DISCOVERED.
- Ekstraksi dan pemeriksaan arsip KKKUB2.rar (33 MB), sebagai sumber identitas utama yang sebelumnya sudah diverifikasi manual oleh pemilik data.
- OCR dan klasifikasi 28 dokumen pada folder `file`, termasuk pengecekan salinan Copy/duplikat.
- Memproses 67 KTP dan 36 KK untuk mendukung verifikasi identitas/relasi keluarga.
- OCR 83 surat Baptis, 18 Komuni, 19 Krisma, 13 Nikah Gereja, 7 Nikah Sipil, dan 1 Surat Kematian.
- Memeriksa semua proposal terhadap canonical event dan menyiapkan gap per Umat.

**Status keseluruhan: KUB 2 baru inventarisasi lengkap dan pilot OCR; belum selesai.** Tidak ada identitas canonical yang diubah. Semua operasi dilakukan pada Neon Development, bukan Production.


## 7. Inventaris arsip KK seluruh KUB — pembaruan 21 November 2026

Pemeriksaan root folder KUB 1–4 di branch GitHub menemukan empat arsip KK:

| KUB | Arsip | Ukuran byte | SHA Git blob |
|---|---|---:|---|
| KUB 1 | KK.rar | 59,084,310 | 56e02a6c9b520b1786ec912dbad79535b02432e6 |
| KUB 2 | KKKUB2.rar | 33,193,142 | 5708f331c48bb57a2905f5b841820a49b90b49a5 |
| KUB 3 | KKKUB3.rar | 27,075,135 | e1c33900c431738772eb60095172d73ed5d876a6 |
| KUB 4 | KKKUB4.rar | 35,397,857 | ee10370125eb9618d1d27cec045551c6a85d1843 |
| **Total** | **4 arsip** | **154,750,444** | |

Keempat arsip RAR5 telah berhasil diekstrak setelah file biner diunggah langsung ke lingkungan kerja. Hasil: KUB 1=25 gambar, KUB 2=36 gambar, KUB 3=15 gambar, KUB 4=37 file (22 gambar unik setelah 15 pasangan duplikat byte-identik). File sumber RAR tidak diubah. OCR ulang lokal selesai untuk seluruh 25 gambar KK KUB 1 dan 36 gambar KK KUB 2, tetapi confidence mesin masih rendah dan seluruh field tetap menunggu review visual. OCR seluruh kategori non-KK KUB 1 dan KUB 2 belum selesai. Rincian rekonsiliasi dan status pipeline tercatat pada addendum berikutnya.



## 8. Pembaruan setelah ekstraksi empat arsip KK — 21 November 2026

- Keempat arsip RAR5 KUB 1–4 berhasil diekstrak. Jumlah gambar KK: KUB 1=25, KUB 2=36, KUB 3=15, KUB 4=37.
- KUB 4 memiliki 15 pasangan file duplikat byte-identik (37 file, 22 gambar unik). KUB 1–3 tidak menunjukkan duplikat byte-identik.
- OCR ulang lokal selesai untuk 25/25 gambar KK KUB 1 dan 36/36 gambar KK KUB 2. Confidence OCR mesin masih rendah (rata-rata kata TSV: 43,4 dan 46,8), sehingga belum ada field identitas yang disetujui atau ditulis ulang ke master. Hasil OCR menunggu review visual.
- Rekonsiliasi public.kk: KUB 1=25 baris untuk 25 gambar; KUB 2=34 baris untuk 36 gambar (selisih 2 file); KUB 3=15 baris untuk 15 gambar; KUB 4=21 baris untuk 37 file (22 gambar unik setelah deduplikasi).
- Pipeline seluruh kategori belum selesai: KUB 1 memiliki 178 dokumen (23 OCR selesai di pipeline DB, 155 DISCOVERED, 20 NEEDS_REVIEW); KUB 2 memiliki 272 dokumen (4 OCR selesai, 268 DISCOVERED, 3 NEEDS_REVIEW). OCR ulang batch ini hanya untuk kategori KK.
- Gap canonical terkini: KUB 1=417 peristiwa, 311 tanggal kosong, 311 keterangan kosong; KUB 2=576 peristiwa, 442 tanggal kosong, 459 keterangan kosong.
- Tidak ada identitas canonical atau peristiwa canonical yang diubah. Perbedaan nama, tempat/tanggal lahir, orang tua, atau pasangan tetap mengikuti master Umat dan masuk review, bukan auto-overwrite.


## 9. Koreksi angka berdasarkan query ulang Neon Development — 21 November 2026

Pemeriksaan langsung ulang pada tabel canonical (mengelompokkan Peristiwa melalui relasi `peristiwa.id_umat → umat.id`, lalu memfilter `umat.kub='KUB 2'`) menetapkan angka terkini sebagai berikut. Bagian laporan yang lebih lama dan menyebut 577/443/460 telah dikoreksi sesuai hasil ini.

| Ukuran | Nilai terverifikasi |
|---|---:|
| Umat KUB 2 | 109 |
| Peristiwa KUB 2 | 576 |
| Peristiwa tanpa tanggal | 442 |
| Peristiwa tanpa keterangan | 459 |
| Dokumen sumber | 272 |
| Status DISCOVERED | 268 |
| Status NEEDS_REVIEW | 3 |
| Status CATEGORY_MISMATCH | 1 |
| Baris KK | 34 |

Rincian per jenis peristiwa telah dihitung ulang dari tabel canonical dan jumlah totalnya tepat 576. Tidak ada perubahan data; ini koreksi pelaporan hasil query.

### Batas pekerjaan OCR setelah ekstraksi KK

OCR lokal ulang 36/36 scan KK KUB 2 telah dijalankan, namun belum ada hasil OCR non-KK baru yang dimasukkan ke registry. Kategori non-KK dalam registry meliputi KTP, Baptis, Kematian, Komuni, Krisma, Nikah Gereja, Nikah Sipil, dan 28 dokumen belum terklasifikasi. Semua dokumen yang masih DISCOVERED tetap perlu diproses. Selisih 36 scan KK dengan 34 baris `public.kk` belum boleh diselesaikan dengan insert otomatis.
