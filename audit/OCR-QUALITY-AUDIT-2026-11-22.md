# APPMI — Audit Kualitas OCR KUB 1–4
Tanggal audit: 22 November 2026  
Sumber OCR: Full KUB OCR batch, workflow run #1 (21 November 2026)  
Branch aplikasi: `develop/production-readiness`  
Lingkungan database: Neon Development  
Jenis audit: manifest, hasil teks, confidence, inventaris registry, dan gap rekonsiliasi

## 1. Ringkasan batch OCR

| Metrik | Hasil |
|---|---:|
| Berkas gambar sumber | 784 |
| Konten gambar unik diproses | 717 |
| Salinan duplikat identik SHA-256 | 67 |
| Kegagalan proses Tesseract | 0 |
| Total karakter teks OCR | 436.840 |
| Rata-rata confidence kata | 67,22 |
| Konten unik confidence >= 60 | 439 |
| Konten unik confidence < 60 | 278 |
| Konten unik confidence < 40 | 31 |
| Hasil teks kosong | 61 |
| Antrean pemeriksaan manual (confidence <60 atau teks kosong) | 336 |

**Interpretasi:** proses mesin berhasil berjalan untuk 717 konten unik, tetapi hasil OCR tidak seluruhnya layak dipakai. Sebanyak 278/717 (38,8%) memiliki mean confidence di bawah 60; 61/717 (8,5%) menghasilkan teks kosong. Hanya 3 hasil kosong yang juga masuk kelompok confidence <60 karena TSV Tesseract dapat memberi confidence tinggi pada token spasi ketika tidak ada teks yang terbaca. Karena itu, antrean pemeriksaan manual adalah gabungan kedua kondisi tersebut: **336 dokumen unik** (278 confidence rendah + 61 kosong - 3 irisan). Klasifikasi staging harus selalu memprioritaskan teks kosong, bukan confidence saja. Angka ini adalah penilaian kualitas OCR mesin, bukan persetujuan identitas atau kebenaran isi dokumen.

## 2. Hasil per KUB

| KUB | Sumber | Unik OCR | Duplikat | Gagal engine | Mean confidence | <60 | <40 | Teks kosong | Karakter |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| KUB 1 | 178 | 173 | 5 | 0 | 69,76 | 47 | 9 | 4 | 128.213 |
| KUB 2 | 272 | 254 | 18 | 0 | 67,59 | 105 | 9 | 28 | 150.441 |
| KUB 3 | 122 | 115 | 7 | 0 | 65,98 | 47 | 4 | 11 | 65.981 |
| KUB 4 | 212 | 175 | 37 | 0 | 64,97 | 79 | 9 | 18 | 92.205 |
| **Total** | **784** | **717** | **67** | **0** | **67,22** | **278** | **31** | **61** | **436.840** |

Kelompok confidence <60 dan <40 saling mencakup; hasil teks kosong juga termasuk dalam kelompok confidence rendah.

## 3. Gap kualitas menurut kategori dokumen

Angka berikut menghitung konten unik yang benar-benar diproses OCR; kolom `<60` adalah jumlah konten dengan mean confidence di bawah 60.

| KUB | Kategori folder | Unik OCR | <60 | Teks kosong |
|---|---|---:|---:|---:|
| KUB 1 | KK | 25 | 6 | 0 |
| KUB 1 | KTP | 40 | 12 | 4 |
| KUB 1 | Surat Baptis | 53 | 9 | 0 |
| KUB 1 | Surat Komuni | 14 | 2 | 0 |
| KUB 1 | Surat Krisma | 16 | 5 | 0 |
| KUB 1 | Surat Nikah Gereja | 16 | 9 | 0 |
| KUB 1 | Surat Nikah Sipil | 9 | 4 | 0 |
| KUB 2 | KK | 36 | 29 | 1 |
| KUB 2 | KTP | 67 | 9 | 23 |
| KUB 2 | Surat Baptis | 79 | 37 | 2 |
| KUB 2 | Surat Kematian | 1 | 0 | 0 |
| KUB 2 | Surat Komuni | 15 | 8 | 0 |
| KUB 2 | Surat Krisma | 17 | 10 | 0 |
| KUB 2 | Surat Nikah Gereja | 13 | 4 | 0 |
| KUB 2 | Surat Nikah Sipil | 7 | 2 | 0 |
| KUB 2 | file (belum terklasifikasi) | 19 | 6 | 2 |
| KUB 3 | KK | 15 | 11 | 1 |
| KUB 3 | KTP | 28 | 4 | 6 |
| KUB 3 | Surat Baptis | 36 | 13 | 2 |
| KUB 3 | Surat Komuni | 11 | 7 | 1 |
| KUB 3 | Surat Krisma | 11 | 8 | 1 |
| KUB 3 | Surat Nikah Gereja | 10 | 4 | 0 |
| KUB 3 | Surat Nikah Sipil | 4 | 0 | 0 |
| KUB 4 | KK | 22 | 21 | 1 |
| KUB 4 | KTP | 41 | 4 | 7 |
| KUB 4 | Surat Baptis | 55 | 29 | 5 |
| KUB 4 | Surat Kematian | 1 | 0 | 0 |
| KUB 4 | Surat Komuni | 21 | 9 | 2 |
| KUB 4 | Surat Krisma | 18 | 8 | 2 |
| KUB 4 | Surat Nikah Gereja | 13 | 8 | 1 |
| KUB 4 | Surat Nikah Sipil | 4 | 0 | 0 |

### Prioritas pemeriksaan manual

1. **KUB 4 — KK:** 21 dari 22 konten unik confidence <60; mean confidence 51,5.
2. **KUB 2 — KK:** 29 dari 36 konten unik confidence <60; mean confidence 54,4.
3. **KUB 3 — KK:** 11 dari 15 konten unik confidence <60; mean confidence 58,9.
4. **KTP KUB 2–4:** 36 hasil teks kosong di tiga KUB tersebut; ditambah 4 hasil kosong pada KUB 1.
5. **Surat Baptis KUB 2 dan KUB 4:** masing-masing 37 dan 29 konten unik confidence <60.
6. Semua hasil kosong wajib dibaca ulang dari gambar asli. Confidence tinggi pun tetap membutuhkan verifikasi identitas sebelum mengubah data kanonik.

## 4. Snapshot Neon Development sebelum impor batch

| Tabel / ukuran | Jumlah |
|---|---:|
| `dokumen_sumber` | 450 |
| Registry KUB 1 | 178 |
| Registry KUB 2 | 272 |
| Registry KUB 3 | 0 |
| Registry KUB 4 | 0 |
| `dokumen_ocr_field` | 184 |
| `dokumen_umat_match` | 33 |
| `dokumen_peristiwa_proposal` | 30 |
| `storage_objects` | 0 |

Status pipeline registry sebelum impor: tidak ada baris `OCR_DONE`; KUB 1 terdiri dari 155 DISCOVERED, 20 NEEDS_REVIEW, 3 CATEGORY_MISMATCH; KUB 2 terdiri dari 268 DISCOVERED, 3 NEEDS_REVIEW, 1 CATEGORY_MISMATCH.

Dengan demikian, batch OCR yang telah selesai sebelumnya belum terintegrasi penuh ke registry database. KUB 3 dan KUB 4 juga belum terdaftar meskipun file gambar telah diproses.

## 5. Batas rekonsiliasi dan keamanan data

- OCR batch menghasilkan teks mentah, bukan persetujuan field identitas.
- 67 salinan duplikat tetap merupakan entri sumber terpisah; deduplikasi hanya menghindari pemrosesan OCR berulang atas konten byte-identik.
- Field OCR yang sudah ada tetap PENDING sampai ditinjau.
- Konflik nama, NIK, tanggal lahir, orang tua, pasangan, atau kategori dokumen tidak boleh menimpa data master.
- Tidak ada auto-link umat berdasarkan nama file saja.
- Tidak ada insert atau update ke tabel kanonik `umat` maupun `peristiwa` sebagai bagian dari audit ini.
- Dokumen dengan confidence rendah atau teks kosong masuk antrean pemeriksaan manual; dokumen yang tidak cocok tetap dipertahankan sebagai bukti sumber.

## 6. Gap data kanonik yang perlu ditindaklanjuti

Snapshot rekonsiliasi 21 November 2026 mencatat 314 umat dan 2.001 baris peristiwa di empat KUB. Sebanyak 1.555 baris peristiwa tidak memiliki tanggal dan 1.506 tidak memiliki keterangan. Kekosongan tersebut bukan bukti bahwa semua umat wajib memiliki setiap jenis peristiwa; pengisian hanya boleh dilakukan bila dokumen pendukung dan identitas subjek cocok.

| KUB | Umat | Peristiwa | Tanggal kosong | Keterangan kosong |
|---|---:|---:|---:|---:|
| KUB 1 | 78 | 417 | 311 | 311 |
| KUB 2 | 109 | 576 | 442 | 459 |
| KUB 3 | 47 | 438 | 358 | 318 |
| KUB 4 | 80 | 570 | 444 | 418 |
| **Total** | **314** | **2.001** | **1.555** | **1.506** |

## 7. Status acceptance

| Area | Status |
|---|---|
| Inventaris gambar KUB 1–4 | PASS — 784/784 |
| OCR engine untuk konten unik | PASS — 717/717, 0 gagal engine |
| Deteksi salinan identik | PASS — 67 |
| Audit confidence dan teks kosong | PASS — gap terukur |
| Kualitas OCR seluruh dokumen | NEEDS MANUAL REVIEW — 336 dokumen pada antrean manual (278 confidence <60; 61 kosong) |
| Integrasi hasil batch ke registry Neon | Menunggu workflow staging baru |
| Registry KUB 3–4 | GAP — 334 sumber belum terdaftar pada snapshot sebelum impor |
| Verifikasi identitas dan field | PENDING — perlu review berbasis gambar |
| Rekonsiliasi seluruh peristiwa | PENDING — tidak boleh auto-update |
| Perubahan data kanonik | Tidak dilakukan |

## 8. Bukti

- Workflow OCR batch: https://github.com/saintmi/APPMI/actions/runs/44848832170
- Artifact OCR batch: https://github.com/saintmi/APPMI/actions/runs/44848832170/artifacts/14686766685
- Artifact SHA-256: `52722eaecd9cd740bd2e118dfb7202364031a5beaa2acc7e37ab38f719913607`
- Audit ini memakai manifest dan hasil teks dari artifact tersebut; bukan klaim bahwa semua field identitas telah diverifikasi manusia.

## 9. Verifikasi arsip RAR sumber

Empat arsip RAR telah diekstrak sementara di runner audit dan seluruh anggotanya dibandingkan menggunakan SHA-256 terhadap inventaris gambar KUB yang telah diproses.

| Arsip | Anggota gambar | Cocok identik SHA-256 | Tidak cocok |
|---|---:|---:|---:|
| KUB 1 — KK.rar | 25 | 25 | 0 |
| KUB 2 — KKKUB2.rar | 36 | 36 | 0 |
| KUB 3 — KKKUB3.rar | 15 | 15 | 0 |
| KUB 4 — KKKUB4.rar | 37 | 37 | 0 |
| **Total** | **113** | **113** | **0** |

- Total ukuran 4 arsip: 154.750.444 byte.
- Anggota arsip: 113 gambar, seluruhnya byte-identik dengan gambar yang sudah ada di folder KUB.
- Anggota gambar tambahan yang belum masuk inventaris: 0.
- Anggota non-gambar dalam arsip: 0.
- Kesalahan ekstraksi: 0.
- Satu file `desktop.ini` (141 byte) berada di folder sumber, bukan dokumen dan tidak dimasukkan ke OCR.

**Kesimpulan cakupan:** arsip RAR tidak menyimpan gambar tambahan yang terlewat. Semua 113 salinan di dalam arsip sudah direpresentasikan oleh file gambar pada inventaris 784 gambar. Karena itu, 717 konten gambar unik tetap menjadi cakupan OCR yang benar; arsip tidak menambah konten OCR baru.

Bukti workflow: https://github.com/saintmi/APPMI/actions/runs/45021568931  
Artifact: https://github.com/saintmi/APPMI/actions/runs/45021568931/artifacts/14753398346

## 10. Ketidaksesuaian integritas registry sumber

Ditemukan **1 dokumen KUB 1 kategori Komuni Pertama** dengan perbedaan antara checksum Git yang tercatat pada registry dan file saat ini:

- Git blob SHA terdaftar: `445dad7748395809148252c7fcb3e9ad47489c40`
- Git blob SHA saat ini: `0c866d8da61c50adb81e2334ea5f87f2dd940f94`
- Ukuran terdaftar: 280.254 byte
- Ukuran saat ini: 271.899 byte
- Status registry: `NEEDS_REVIEW` / `PENDING`

Checksum dan ukuran terdaftar tidak ditimpa. Dokumen tetap berada di antrean pemeriksaan manual. OCR untuk sumber ini tidak boleh dipakai untuk memperbarui data kanonik sebelum asal/perubahan file dikonfirmasi. Gap ini terpisah dari 336 antrean kualitas OCR.


## 9. Update staging registry — 22 November 2026, 22:xx WITA

Registry dokumen sumber sekarang telah direkonsiliasi langsung terhadap Git tree branch `develop/production-readiness` (tree tidak terpotong):

| KUB | Registry sebelum | Tambahan | Registry sekarang |
|---|---:|---:|---:|
| KUB 1 | 178 | 0 | 178 |
| KUB 2 | 272 | 0 | 272 |
| KUB 3 | 0 | 122 | 122 |
| KUB 4 | 0 | 212 | 212 |
| **Total** | **450** | **334** | **784** |

- Semua 784 path unik, SHA Git blob, MIME type, dan ukuran file diambil dari Git tree yang sama dengan branch kerja.
- Satu dokumen KUB 1 memiliki ketidaksesuaian SHA/ukuran terhadap registry lama. Baris lama tidak ditimpa; statusnya ditandai `NEEDS_REVIEW` dan catatan integritas ditambahkan.
- Seluruh 334 dokumen baru dibuat sebagai `DISCOVERED` dengan `review_status=PENDING`.
- Migrasi database 0021 membuat `dokumen_ocr_runs` append-only dan mengubah relasi sumber menjadi ON DELETE RESTRICT. Trigger 0019 dan 0021 diverifikasi aktif.
- Snapshot setelah registrasi: `dokumen_sumber=784`, `dokumen_ocr_runs=0`, `storage_objects=0`.

**Batas status saat ini:** inventaris/registry seluruh sumber sudah lengkap, tetapi teks OCR mentah belum berhasil diimpor ke Neon. Workflow impor memerlukan GitHub Actions secret `APPMI_DEV_DATABASE_URL` atau `DATABASE_URL`; pada run terakhir nilai tersebut kosong. Dokumen sumber juga belum tersimpan/terverifikasi di bucket private (`storage_objects=0`). Oleh karena itu review OCR, persetujuan field, dan pengaitan Umat tetap dikunci. Data kanonik umat/peristiwa tidak diubah.
