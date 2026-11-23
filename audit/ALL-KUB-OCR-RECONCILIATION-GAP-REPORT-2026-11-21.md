# APPMI — Rekonsiliasi OCR dan Gap Data KUB 1–4
Tanggal pemeriksaan: 21 November 2026  
Lingkungan: Neon Development  
Branch aplikasi: `develop/production-readiness`  
OCR workflow: [Full KUB OCR batch](https://github.com/saintmi/APPMI/actions/runs/44848832170)  
Commit OCR: `0a77fbbfedc2fd0abbf250de796a5d6154cbe2c5`

## 1. Ringkasan OCR teknis

| Metrik | Hasil |
|---|---:|
| Berkas gambar ditemukan | 784 |
| Konten gambar unik diproses | 717 |
| Salinan duplikat dilewati berdasarkan SHA-256 | 67 |
| Kegagalan OCR | 0 |
| Total karakter OCR | 436.840 |
| Engine | Tesseract 5.5.0 |
| Bahasa | ind+eng |
| Page segmentation | PSM 3 |

| KUB | Berkas | Gambar unik OCR OK | Duplikat | Gagal | Karakter OCR |
|---|---:|---:|---:|---:|---:|
| KUB1 | 178 | 173 | 5 | 0 | 128.213 |
| KUB2 | 272 | 254 | 18 | 0 | 150.441 |
| KUB3 | 122 | 115 | 7 | 0 | 65.981 |
| KUB4 | 212 | 175 | 37 | 0 | 92.205 |
| **Total** | **784** | **717** | **67** | **0** | **436.840** |

Status ini membuktikan pemrosesan mesin OCR selesai. Ini belum membuktikan akurasi teks, kelengkapan field, kecocokan identitas, atau kebenaran tanggal peristiwa.

## 2. Snapshot data kanonik di Neon Development

Perhitungan peristiwa menggunakan relasi `peristiwa.id_umat = umat.id`, lalu dikelompokkan menurut `umat.kub`. Kolom tanggal dan keterangan yang kosong dihitung setelah trim whitespace.

| KUB | Umat | Peristiwa | Tanggal kosong | Keterangan kosong |
|---|---:|---:|---:|---:|
| KUB 1 | 78 | 417 | 311 | 311 |
| KUB 2 | 109 | 576 | 442 | 459 |
| KUB 3 | 47 | 438 | 358 | 318 |
| KUB 4 | 80 | 570 | 444 | 418 |
| **Total** | **314** | **2.001** | **1.555** | **1.506** |

Terdapat 1.555/2.001 (77,7%) baris peristiwa tanpa tanggal dan 1.506/2.001 (75,3%) tanpa keterangan. Angka ini adalah gap pada data kanonik saat pemeriksaan, bukan jumlah yang otomatis dapat diisi dari OCR.

## 3. Status registry OCR dan review

| KUB | Dokumen sumber terdaftar | DISCOVERED | NEEDS_REVIEW | CATEGORY_MISMATCH | Field OCR di DB | Dokumen dengan field | Field PENDING |
|---|---:|---:|---:|---:|---:|---:|---:|
| KUB 1 | 178 | 155 | 20 | 3 | 155 | 22 | 155 |
| KUB 2 | 272 | 268 | 3 | 1 | 29 | 4 | 29 |
| KUB 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| KUB 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

**Gap integrasi utama:** hasil batch OCR KUB1–KUB4 tersimpan sebagai GitHub Actions artifact, tetapi hasil batch ini belum masuk ke `dokumen_ocr_field` dan belum tercatat sebagai penyelesaian pipeline pada `dokumen_sumber`. Registry database hanya mencakup KUB1–KUB2. KUB3–KUB4 belum memiliki registry dokumen meskipun 287 gambar unik dari kedua KUB tersebut telah diproses OCR.

Semua 184 field OCR yang saat ini tercatat di DB berstatus PENDING (155 KUB1 dan 29 KUB2). Data ini tidak boleh dianggap sebagai hasil impor batch terbaru tanpa pencocokan hash dan sumber.

## 4. Status proposal dan pencocokan umat

| Tabel | KUB | Status | Jumlah |
|---|---|---|---:|
| Pencocokan umat | KUB1 | NEEDS_CONFIRMATION | 10 |
| Pencocokan umat | KUB1 | PENDING | 20 |
| Pencocokan umat | KUB2 | PENDING | 3 |
| Proposal peristiwa | KUB1 | APPROVED | 2 |
| Proposal peristiwa | KUB1 | NEEDS_CONFIRMATION | 14 |
| Proposal peristiwa | KUB1 | PENDING | 12 |
| Proposal peristiwa | KUB2 | APPROVED | 1 |
| Proposal peristiwa | KUB2 | PENDING | 1 |

Status APPROVED pada tabel proposal tidak dengan sendirinya membuktikan bahwa peristiwa kanonik telah ditulis atau bahwa semua pasangan/identitas telah tervalidasi. Perlu audit relasi proposal-ke-peristiwa dan idempotensi sebelum penerapan.

## 5. Gap per jenis peristiwa

Angka berikut adalah jumlah baris yang ada dan jumlah tanggal/keterangan kosong pada setiap jenis peristiwa. Ini adalah inventaris gap, bukan rekomendasi pengisian otomatis.

### KUB1

| Jenis | Baris | Tanggal kosong | Keterangan kosong |
|---|---:|---:|---:|
| BAPTIS | 78 | 32 | 32 |
| KEMATIAN | 78 | 78 | 78 |
| KOMUNI PERTAMA | 78 | 59 | 59 |
| KRISMA | 78 | 58 | 58 |
| MUTASI_KELUAR | 1 | 0 | 0 |
| PERKAWINAN GEREJANI | 25 | 6 | 5 |
| PERMINYAKAN SUCI | 78 | 78 | 78 |
| PINDAH ALAMAT | 1 | 0 | 1 |

### KUB2

| Jenis | Baris | Tanggal kosong | Keterangan kosong |
|---|---:|---:|---:|
| BAPTIS | 107 | 54 | 62 |
| DITERIMA MASUK | 1 | 1 | 1 |
| KEMATIAN | 107 | 106 | 106 |
| KOMUNI PERTAMA | 107 | 87 | 89 |
| KRISMA | 107 | 78 | 83 |
| MUTASI | 1 | 1 | 1 |
| PERKAWINAN GEREJANI | 37 | 6 | 8 |
| PERMINYAKAN SUCI | 107 | 107 | 107 |
| PINDAH AGAMA | 1 | 1 | 1 |
| SEMINARI BIARA | 1 | 1 | 1 |

### KUB3

| Jenis | Baris | Tanggal kosong | Keterangan kosong |
|---|---:|---:|---:|
| BAPTIS | 47 | 16 | 4 |
| DITERIMA MASUK | 47 | 47 | 47 |
| KEMATIAN | 47 | 47 | 47 |
| KOMUNI PERTAMA | 47 | 32 | 32 |
| KRISMA | 47 | 27 | 0 |
| MUTASI | 47 | 47 | 47 |
| PERKAWINAN GEREJANI | 15 | 1 | 0 |
| PERMINYAKAN SUCI | 47 | 47 | 47 |
| PINDAH AGAMA | 47 | 47 | 47 |
| SEMINARI BIARA | 47 | 47 | 47 |

### KUB4

| Jenis | Baris | Tanggal kosong | Keterangan kosong |
|---|---:|---:|---:|
| BAPTIS | 80 | 37 | 26 |
| DITERIMA MASUK | 34 | 34 | 34 |
| KEMATIAN | 80 | 79 | 79 |
| KOMUNI PERTAMA | 80 | 54 | 54 |
| KRISMA | 80 | 54 | 38 |
| MUTASI | 34 | 34 | 34 |
| MUTASI_KELUAR | 13 | 0 | 0 |
| PERKAWINAN GEREJANI | 21 | 4 | 5 |
| PERMINYAKAN SUCI | 80 | 80 | 80 |
| PINDAH AGAMA | 34 | 34 | 34 |
| SEMINARI BIARA | 34 | 34 | 34 |

**Anomali yang perlu diperiksa:** KUB3 memiliki 47 baris untuk beberapa jenis peristiwa yang berbeda; KUB4 memiliki 34 baris pada beberapa jenis peristiwa berbeda. Pola jumlah yang sama ini bisa berasal dari pembentukan baris default/template, tetapi belum cukup bukti untuk menyimpulkan duplikasi. Audit harus memeriksa ID umat, tanggal, keterangan, sumber, dan pola nilai per baris sebelum menyebutnya duplikat atau menghapus apa pun.

## 6. Status audit kualitas OCR

Belum dapat dinyatakan lulus. Artifact menyertakan manifest dengan mean confidence dan file TXT/TSV, tetapi distribusi confidence, jumlah teks kosong, kualitas field, serta pemeriksaan visual terhadap sampel halaman belum dihitung dalam audit ini. Dengan demikian:
- OCR engine completion: **selesai, 717/717 unik, 0 gagal**.
- OCR confidence/legibility audit: **belum selesai**.
- Import dan deduplikasi ke registry database: **belum selesai**.
- Rekonsiliasi identitas umat: **belum selesai**.
- Rekonsiliasi tanggal dan jenis peristiwa: **belum selesai**.
- Pemeriksaan anomali dan duplicate event: **belum selesai**.
- Penerapan perubahan pada data kanonik: **tidak dilakukan dalam pemeriksaan ini**.

## 7. Urutan penyelesaian berikutnya

1. Audit artifact per file: validasi manifest, confidence distribution, teks kosong/pendek, OCR error, dan sampel visual.
2. Daftarkan semua 784 file sumber (termasuk 67 duplikat) ke registry dengan SHA-256 dan relasi duplikat yang eksplisit; jangan membuat OCR ganda untuk konten yang sama.
3. Impor hasil OCR KUB1–KUB4 secara idempotent ke tabel staging/field OCR; jangan menimpa master umat.
4. Jalankan pencocokan identitas dengan bukti gabungan dan status NEEDS_REVIEW untuk konflik data vital.
5. Rekonsiliasi proposal peristiwa dengan tanggal, jenis, orang, pasangan, dan duplikasi; tanggal hanya boleh otomatis disetujui bila bukti visual dan keterkaitan kanonik memenuhi aturan.
6. Audit anomali jumlah baris per jenis peristiwa pada KUB3/KUB4.
7. Buat gap report final setelah seluruh pemeriksaan di atas, lalu terapkan hanya perubahan yang lolos aturan keselamatan data.

## 8. Batas perubahan

Pemeriksaan ini bersifat read-only pada Neon Development. Tidak ada perubahan pada `umat`, `peristiwa`, atau tabel proposal/field selama audit snapshot ini. Tidak ada perubahan ke Production atau deployment.

## 9. Bukti OCR

- Workflow run: https://github.com/saintmi/APPMI/actions/runs/44848832170
- Artifact: https://github.com/saintmi/APPMI/actions/runs/44848832170/artifacts/14686766685
- Artifact SHA-256: `52722eaecd9cd740bd2e118dfb7202364031a5beaa2acc7e37ab38f719913607`
- Artifact retention: 14 hari sejak 21 November 2026.
