# APPMI — Spesifikasi Final Layout & CSS UX Petugas Tunggal

**Status dokumen:** Spesifikasi pendamping yang mengikat untuk implementasi UX/frontend.  
**Dokumen induk:** [APP-MASTER-STAFF-UX-RLS-PLAN.md](./APP-MASTER-STAFF-UX-RLS-PLAN.md)  
**Repository:** \`saintmi/APPMI\` · **Branch:** \`main\`  
**Tanggal baseline:** 26 November 2026  
**Cakupan:** layout, design tokens, CSS, komponen visual, perilaku responsif, dan kriteria kesesuaian implementasi.

---

## 1. Kedudukan dan aturan dokumen

Dokumen ini adalah **satu-satunya dokumen spesifikasi visual/layout/CSS pendamping** bagi dokumen induk. Dokumen induk tetap menjadi sumber keputusan produk, workflow, keamanan, arsitektur data, dan urutan tahap UX. Dokumen ini menerjemahkan keputusan tersebut menjadi bentuk layar dan aturan styling yang dapat langsung dijadikan acuan coding.

Urutan otoritas:

1. Dokumen induk menentukan *apa* yang harus didukung aplikasi dan batasan yang tidak boleh dilanggar.
2. Dokumen ini menentukan *bagaimana* layar, komponen, dan styling harus diwujudkan.
3. Source code adalah implementasi. Jika source berbeda dari spesifikasi, perbedaan harus diperbaiki atau spesifikasi direvisi secara eksplisit; source tidak otomatis menjadi standar baru.

### 1.1 Prinsip yang tidak boleh berubah

- Satu petugas operasional dengan banyak pekerjaan aktif; bukan sistem koordinasi banyak petugas.
- Pusat Kendali berorientasi tindakan, bukan halaman statistik.
- Data canonical tidak boleh ditimpa otomatis oleh OCR, impor, atau tebakan relasi.
- Tidak boleh menampilkan angka, pekerjaan, aktivitas, atau status yang tidak berasal dari sumber data aktual.
- Draft lokal, status sinkronisasi, upload, OCR, konflik, dan kegagalan harus dibedakan secara jujur.
- Tidak menambah role operator/reviewer, assignment, approval berjenjang, atau branch/database baru untuk kebutuhan styling.
- Perubahan visual tidak boleh mengubah kontrak API, model canonical, atau aturan authorization.
- Pertahankan satu branch \`main\`; tidak ada branch khusus desain.

### 1.2 Label status spesifikasi

- **BASELINE** — sudah ditemukan di source saat dokumen ini disusun.
- **TARGET** — bentuk final yang harus diwujudkan dalam revisi UX.
- **GAP** — target belum terbukti ada di source atau masih membutuhkan implementasi.
- **GATE** — wajib lulus sebelum tahap terkait dinyatakan selesai.

Spesifikasi tidak menyatakan bahwa seluruh target sudah diimplementasikan. Status implementasi tetap harus dicatat di dokumen induk berdasarkan commit, CI, dan UAT.

---

## 2. Baseline visual dan CSS yang wajib dipertahankan

Audit source pada baseline menemukan:

- Shell aplikasi berada pada \`src/ui/AppShell.tsx\`, dengan stylesheet global di \`src/ui/styles/global.css\`.
- \`global.css\` diimpor sekali dari \`src/main.tsx\` dan menjadi stylesheet global utama.
- Sidebar desktop menggunakan \`--sidebar-width: 248px\`; topbar \`--topbar-height: 68px\`; lebar konten maksimum \`1440px\`.
- Warna utama biru \`#285A9D\`; latar aplikasi \`#F6F8FB\`; permukaan putih.
- Tipografi menggunakan Inter/system sans; ukuran dasar 14px; skala spacing berbasis kelipatan 4px.
- Breakpoint shell yang sudah ada: 1199px, 1099px, 767px, dan tambahan 640px.
- Pusat Kendali saat ini memakai \`.work-home*\`, antrean tindakan, aksi cepat, ringkasan data, kualitas/bukti, dan aktivitas terakhir.
- Topbar telah memiliki pencarian global; navigasi dan layout responsif sudah mempunyai pola dasar.

### 2.1 Keputusan terhadap baseline

**Jangan membuat design system kedua.** Pertahankan token dan komponen global yang ada. Revisi UX menata ulang komposisi layar dan menambahkan kelas yang belum tersedia; tidak mengganti warna, radius, font, ukuran dasar, atau shell secara sewenang-wenang.

Token yang menjadi rujukan:

| Token | Nilai baseline | Aturan |
|---|---:|---|
| \`--color-app-bg\` | \`#F6F8FB\` | Latar aplikasi |
| \`--color-surface\` | \`#FFFFFF\` | Kartu/panel |
| \`--color-surface-muted\` | \`#F0F3F8\` | Header panel/permukaan sekunder |
| \`--color-text\` | \`#182230\` | Teks utama |
| \`--color-text-muted\` | \`#647184\` | Teks pendamping |
| \`--color-border\` | \`#DCE2EA\` | Garis batas |
| \`--color-primary\` | \`#285A9D\` | Aksi utama |
| \`--color-danger\` | \`#B42318\` | Error/destruktif |
| \`--color-success\` | \`#217346\` | Status berhasil |
| \`--font-size-base\` | \`0.875rem\` | Teks dasar |
| \`--space-1…12\` | 4px–48px | Skala jarak |
| \`--radius-sm/md/lg\` | 6/10/14px | Radius |
| \`--sidebar-width\` | 248px | Sidebar desktop |
| \`--topbar-height\` | 68px | Topbar |
| \`--content-max-width\` | 1440px | Batas konten |

Jika token diubah, seluruh aplikasi harus diuji karena token global dipakai oleh banyak layar. Perubahan token harus disertai alasan, dampak, dan screenshot pembanding.

---

## 3. App shell dan navigasi

### 3.1 Desktop — TARGET

Ukuran acuan: viewport 1440 × 900px.

\`\`\`text
┌──────────────────────┬─────────────────────────────────────────────────────────┐
│ APPMI                │ TOPBAR: pencarian global       status / akun             │
│                      ├─────────────────────────────────────────────────────────┤
│ PUSAT KENDALI        │                                                         │
│ DATA UMAT            │ PAGE CONTENT                                            │
│ DATA KELUARGA        │ max-width 1440px                                        │
│ PERISTIWA & SAKRAMEN │ padding 24px                                            │
│ DOKUMEN & BUKTI      │                                                         │
│ PEMERIKSAAN &        │                                                         │
│ REKONSILIASI         │                                                         │
│ LAPORAN              │                                                         │
│ ADMINISTRASI         │                                                         │
│                      │                                                         │
│ versi / bantuan      │                                                         │
└──────────────────────┴─────────────────────────────────────────────────────────┘
       248px                         area kerja fleksibel
\`\`\`

Aturan:
- Sidebar tetap di kiri pada desktop, lebar 248px.
- Topbar sticky di atas area kerja, tinggi minimum 68px.
- Area konten tidak boleh melebar melebihi 1440px; gunakan \`min-width:0\` pada grid/flex child.
- Sidebar memuat navigasi domain yang konsisten, bukan daftar tugas panjang.
- Navigasi aktif harus memakai state/semantik aktif, bukan hanya warna.
- Pencarian global berada di topbar dan tetap dapat dicapai dari semua halaman.
- Hindari dua tempat pencarian global yang bersaing pada dashboard.

### 3.2 Navigasi kanonis

Urutan dan label:
1. Pusat Kendali
2. Data Umat
3. Data Keluarga
4. Peristiwa & Sakramen
5. Dokumen & Bukti
6. Pemeriksaan & Rekonsiliasi
7. Laporan
8. Administrasi

Rute aktual yang sudah ada harus dipetakan ke label domain tersebut. Jangan membuat rute palsu demi menyamakan label. Jika satu domain berisi beberapa layar, gunakan submenu atau tab internal yang sesuai dengan pola AppShell saat ini.

### 3.3 Tablet — TARGET

- Pada lebar sampai 1099px, sidebar berubah menjadi drawer.
- Tombol menu tetap terlihat di topbar.
- Drawer memiliki scrim; klik scrim menutup drawer.
- Setelah memilih menu, drawer ditutup dan fokus/navigasi tetap dapat digunakan.
- Topbar search mengisi lebar yang tersedia; metadata akun boleh turun ke baris kedua.
- Konten menggunakan padding 20px pada rentang tablet besar dan 16px pada layar lebih sempit.

### 3.4 Mobile — TARGET

- Sidebar tidak mengambil ruang permanen; dibuka sebagai drawer.
- Topbar boleh membungkus menjadi dua baris.
- Pencarian global tetap tersedia, bukan disembunyikan tanpa pengganti.
- Konten padding horizontal 12–16px.
- Tombol interaktif memiliki tinggi minimum 44px.
- Tabel besar memakai scroll horizontal dalam container, bukan membuat seluruh halaman melebar.
- Tidak boleh ada aksi penting yang hanya dapat diakses melalui hover.

---

## 4. Pusat Kendali — layout final

Pusat Kendali adalah layar prioritas pertama dalam revisi. Tujuan utamanya: petugas dapat memahami pekerjaan yang perlu dilakukan, memulai pekerjaan, melanjutkan konteks, dan memantau proses yang sedang berjalan tanpa membuka banyak menu.

### 4.1 Hierarki layar

Urutan vertikal wajib:

1. **Header kerja** — judul dan keterangan singkat; status penyimpanan aktual.
2. **Aksi cepat** — empat tindakan inti dan satu tindakan sekunder.
3. **Antrean tindakan** — pekerjaan yang benar-benar membutuhkan tindakan.
4. **Lanjutkan pekerjaan** — hanya item/draft yang sumbernya nyata dan dapat dibuka kembali.
5. **Proses berjalan** — upload/OCR/import yang benar-benar sedang berjalan atau menunggu retry.
6. **Ringkasan data** — informasi sekunder; tidak mendominasi layar.
7. **Kualitas data dan bukti** — indikator yang dapat ditindaklanjuti.
8. **Aktivitas terakhir** — histori, bukan pengganti antrean.

Bagian 4–5 hanya ditampilkan bila sumber status yang benar-benar tersedia. Jangan membuat contoh statis seolah-olah ada pekerjaan aktif.

### 4.2 Wireframe desktop

\`\`\`text
┌──────────────────────────────────────────────────────────────────────────────┐
│ PUSAT KENDALI PETUGAS                              STATUS SIMPAN AKTUAL       │
│ Selamat datang kembali. Lanjutkan pekerjaan administrasi umat.                │
├──────────────────────────────────────────────────────────────────────────────┤
│ AKSI CEPAT                                                                     │
│ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐ ┌───────────────┐ │
│ │ + Tambah Umat   │ │ Unggah Scan     │ │ Data Keluarga   │ │ Catat Peristiwa│ │
│ └─────────────────┘ └─────────────────┘ └─────────────────┘ └───────────────┘ │
│                                                         [Buka laporan]        │
├──────────────────────────────────────────────────────────────────────────────┤
│ PEKERJAAN YANG PERLU DITANGANI                     [n indikator, bukan unik]  │
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ [n] Data perlu konfirmasi      Periksa bukti dan perbedaan  [Periksa →]  │ │
│ ├──────────────────────────────────────────────────────────────────────────┤ │
│ │ [n] Dokumen menunggu review    Tentukan status dokumen      [Buka →]     │ │
│ ├──────────────────────────────────────────────────────────────────────────┤ │
│ │ [n] Dokumen belum terhubung    Tinjau kandidat relasi        [Tautkan →]  │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
├────────────────────────────────────────────┬─────────────────────────────────┤
│ LANJUTKAN PEKERJAAN                        │ PROSES BERJALAN                  │
│ Draft lokal yang dapat dipulihkan          │ Upload / OCR / impor              │
│ • Jenis pekerjaan · waktu tersimpan        │ • Nama file · status · progress  │
│ [Lanjutkan] [Buang draft]                  │ [Buka proses] [Retry jika gagal] │
├────────────────────────────────────────────┴─────────────────────────────────┤
│ RINGKASAN DATA (sekunder, kompak)                                             │
│ Umat | KK | Jiwa aktif | Peristiwa | Penanda aktif                             │
├──────────────────────────────────────────────────────────────────────────────┤
│ KUALITAS DATA & BUKTI                                                        │
│ Umat tanpa KK | Identitas belum lengkap | Dokumen tanpa relasi | Review      │
├──────────────────────────────────────────────────────────────────────────────┤
│ AKTIVITAS TERAKHIR                                           [Lihat riwayat]  │
│ waktu · aksi · entitas · tautan detail                                        │
└──────────────────────────────────────────────────────────────────────────────┘
\`\`\`

### 4.3 Aturan tiap bagian

**Header kerja**
- Judul: “Pekerjaan yang perlu ditangani”.
- Deskripsi satu baris, tidak berupa paragraf promosi.
- Status simpan aktual di kanan: “Tersimpan”, “Menyimpan…”, “Ada perubahan belum tersimpan”, atau “Penyimpanan gagal”.
- Waktu terakhir hanya ditampilkan jika state menyediakan timestamp yang sah.
- Error penyimpanan harus terlihat dan tidak disamarkan menjadi status sukses.

**Aksi cepat**
- Primer: Tambah Umat.
- Sekunder: Unggah Scan, Data Keluarga, Catat Peristiwa.
- Aksi laporan ditempatkan sebagai tindakan tambahan, bukan setara dengan input inti.
- Aksi harus menuju rute dan modal yang benar-benar ada.
- Label tombol menjelaskan hasil, bukan istilah teknis internal.

**Antrean tindakan**
- Setiap baris terdiri dari jumlah, judul, alasan singkat, dan satu CTA.
- Urutan prioritas: konfirmasi data; review dokumen; dokumen tanpa relasi; data belum lengkap; review relasi; penyimpanan scan; sesuai sumber dan risiko aktual.
- Baris hanya tampil jika count aktual lebih besar dari nol.
- Jika API gagal, tampilkan kegagalan secara eksplisit; jangan menampilkan “tidak ada pekerjaan”.
- Total disebut “indikator” karena satu record dapat muncul di lebih dari satu kategori. Jangan menyebut total itu jumlah record unik.
- Klik CTA membuka daftar terfilter, bukan hanya halaman umum bila filter route dapat didukung.

**Lanjutkan pekerjaan**
- Tampilkan hanya draft atau pekerjaan yang dapat dipulihkan dan memiliki identitas/rute pemulihan.
- Setiap item menampilkan jenis pekerjaan, identitas ringkas yang aman, waktu simpan, dan status pemulihan.
- Jangan menampilkan isi data pribadi lengkap pada kartu dashboard.
- Tombol “Lanjutkan” membuka form/workspace dengan draft yang benar.
- Tombol hapus draft memerlukan konfirmasi dan tidak boleh menghapus canonical record.
- Jika draft hanya tersimpan di IndexedDB, beri label “tersimpan di perangkat ini”; jangan mengklaim sinkron lintas perangkat.

**Proses berjalan**
- Item per file/proses: nama file, jenis proses, status, progress bila progress aktual tersedia, waktu mulai bila tersedia.
- Status minimal: menunggu, mengunggah, tersimpan, OCR berjalan, perlu pemeriksaan, gagal, menunggu retry.
- Retry hanya jika endpoint mendukung retry yang aman/idempotent.
- Satu file gagal tidak boleh menyembunyikan keberhasilan file lain.
- Jika belum ada job tracker yang menjadi sumber status, bagian ini tidak boleh diisi data palsu. Tampilkan empty state informatif atau sembunyikan panel.

**Ringkasan data**
- Lebih kecil dan lebih rendah prioritas visual daripada antrean.
- Angka hanya dari store/API yang benar-benar menjadi sumber.
- Hindari kartu statistik besar berulang.
- Jangan menampilkan kategori yang tidak memiliki definisi hitung yang stabil.

**Kualitas data dan bukti**
- Setiap indikator memiliki definisi, sumber, dan rute tindak lanjut.
- Label harus menyatakan cakupan hitung (mis. penanda aktif, dokumen tanpa relasi).
- Jangan menjumlahkan kategori yang overlap tanpa label yang benar.

**Aktivitas terakhir**
- Tampilkan maksimal 8 aktivitas terbaru jika audit tersedia.
- Waktu, aksi, entitas, identitas record ringkas.
- Sediakan tautan riwayat; jangan menjadikan audit sebagai satu-satunya mekanisme “lanjutkan pekerjaan”.

### 4.4 Wireframe mobile

\`\`\`text
┌──────────────────────────────────────┐
│ [☰] APPMI                [status]    │
│ [Cari umat, KK, dokumen…          ]  │
├──────────────────────────────────────┤
│ PUSAT KENDALI                        │
│ Pekerjaan yang perlu ditangani       │
│ Status simpan                        │
├──────────────────────────────────────┤
│ [ + Tambah Umat                 ]    │
│ [ Unggah Scan                   ]    │
│ [ Data Keluarga                 ]    │
│ [ Catat Peristiwa               ]    │
│ [ Buka Laporan                  ]    │
├──────────────────────────────────────┤
│ ANTREAN TINDAKAN                     │
│ ┌──────────────────────────────────┐ │
│ │ [n] Data perlu konfirmasi        │ │
│ │ Keterangan singkat               │ │
│ │ [Periksa data →]                 │ │
│ └──────────────────────────────────┘ │
│ ┌──────────────────────────────────┐ │
│ │ [n] Dokumen menunggu review      │ │
│ │ [Buka dokumen →]                 │ │
│ └──────────────────────────────────┘ │
├──────────────────────────────────────┤
│ LANJUTKAN PEKERJAAN                  │
│ Draft · waktu · [Lanjutkan]          │
├──────────────────────────────────────┤
│ PROSES BERJALAN                      │
│ File · status · progress             │
├──────────────────────────────────────┤
│ RINGKASAN DATA                       │
│ [Umat] [KK]                          │
│ [Aktif] [Peristiwa]                  │
├──────────────────────────────────────┤
│ KUALITAS DATA                        │
│ indikator satu kolom                 │
├──────────────────────────────────────┤
│ AKTIVITAS TERAKHIR                   │
└──────────────────────────────────────┘
\`\`\`

Di mobile, aksi cepat menjadi tombol full-width atau grid satu kolom sesuai lebar. Antrean menggunakan kartu vertikal; CTA berada di bawah deskripsi. Jangan memaksa tiga kolom angka + teks + tombol dalam satu baris sempit.

### 4.5 Perubahan yang diperlukan dari baseline dashboard

| Elemen saat ini | Keputusan |
|---|---|
| Welcome/header dan status simpan | Pertahankan; rapikan hierarki dan error state |
| Quick links lima item | Pertahankan tujuan, ubah prioritas dan layout |
| Antrean tindakan | Pertahankan sumber data; perkuat filter/deep link dan semantik total |
| Ringkasan data | Turunkan prioritas visual dan ringkas |
| Kualitas data & bukti | Pertahankan, pastikan definisi dan CTA jelas |
| Aktivitas terakhir | Pertahankan sebagai bagian bawah |
| Lanjutkan pekerjaan | GAP: perlu menghubungkan draft yang bisa dipulihkan dengan rute resume |
| Proses berjalan | GAP jika belum ada sumber job status yang dapat diandalkan; jangan mock |
| Pencarian global | Gunakan topbar yang ada, jangan duplikasi di isi dashboard |

---

## 5. Pola layout halaman domain

Semua halaman domain menggunakan kerangka konsisten berikut:

\`\`\`text
BREADCRUMB (jika hierarki > 1)
PAGE HEADER
  Judul halaman + deskripsi singkat
  Aksi utama di kanan (maksimal 1 primer + sekunder)
FILTER / SEARCH BAR (bila halaman daftar)
CONTENT
  tabel / daftar / kartu / form / workspace
PAGINATION / FOOTER (bila ada)
\`\`\`

### 5.1 Data Umat — daftar dan pencarian

Target desktop:
- Page header: “Data Umat”; CTA “Tambah Umat”.
- Search/filter pada satu panel horizontal: pencarian nama/nomor, status, KUB, kelengkapan; tombol reset filter.
- Hasil berupa tabel dengan kolom inti yang paling membantu identifikasi: nama, nomor identitas/domain yang aman, status, KK, KUB, indikator kelengkapan, tindakan.
- Baris dapat membuka Kartu Umat; aksi edit tidak boleh mengubah record hanya karena baris diklik.
- Pagination dan jumlah hasil jelas.
- Filter dan query dipertahankan saat kembali dari detail bila aman.

Mobile:
- Filter dapat dibuka/tutup dalam panel; pencarian selalu tampak.
- Baris tabel diubah menjadi kartu ringkas atau tabel scroll horizontal dengan kolom prioritas.
- Tombol “Tambah Umat” tetap mudah dicapai.
- Tidak menampilkan seluruh field identitas pada kartu ringkas.

### 5.2 Kartu Umat

Susunan:
1. Header identitas: nama, status, CTA edit.
2. Ringkasan relasi: KK, kepala keluarga/relasi, KUB bila tersedia.
3. Data inti dalam grid label–nilai.
4. Dokumen/bukti terkait: preview/metadata dan status relasi.
5. Peristiwa/sakramen: timeline.
6. Penanda/kelengkapan dan tindakan.
7. Audit/perubahan.

Aturan:
- Informasi identitas tidak boleh tersebar tanpa kelompok yang jelas.
- Data yang belum tersedia ditulis “Belum diisi” atau “Belum tercatat”, bukan nilai tebakan.
- Perubahan canonical harus melalui aksi edit eksplisit dan menunjukkan status simpan.
- Relasi dokumen harus menunjukkan status approved/pending/needs confirmation.

### 5.3 Data Keluarga / Kartu KK

Susunan:
1. Header nomor KK/identitas keluarga dan aksi.
2. Ringkasan kepala keluarga.
3. Daftar anggota: nama, hubungan, status, tautan ke Kartu Umat.
4. Dokumen KK dan bukti terkait.
5. Histori perubahan/relasi.

Aksi tambah/pindah anggota harus eksplisit dan menjelaskan konsekuensi. Jangan menghapus relasi lama secara diam-diam.

### 5.4 Peristiwa & Sakramen

Form memakai section:
1. Umat terkait (pilih/cari, tampilkan identitas untuk verifikasi).
2. Jenis peristiwa/sakramen.
3. Tanggal dan detail bersyarat.
4. Bukti dokumen.
5. Ringkasan sebelum simpan.
6. Status simpan dan audit.

Field kondisional tidak boleh menyebabkan data yang sudah diisi hilang saat jenis peristiwa berubah. Validasi ditampilkan dekat field terkait.

### 5.5 Dokumen & Bukti — Document Center

Layout desktop:
- Header dengan aksi “Unggah dokumen”.
- Panel pencarian/filter: status verifikasi, kategori, relasi Umat, status storage, tanggal.
- Tabel dokumen: nama file, kategori, status dokumen, status storage, jumlah relasi, tanggal, tindakan.
- Bulk selection hanya untuk operasi yang aman dan memang didukung; tidak ada bulk approve yang melewati review.
- Status loading/error/empty dibedakan.

### 5.6 Document Workspace — satu ruang pemeriksaan bukti

Workspace adalah tempat utama untuk memahami satu dokumen dan relasinya.

\`\`\`text
┌─────────────────────────────────────────────────────────────────────┐
│ Breadcrumb · kembali ke daftar                 status dokumen        │
│ Nama file / kategori / metadata dasar             [aksi aman]        │
├──────────────────────────────────────┬──────────────────────────────┤
│ PREVIEW DOKUMEN                      │ DETAIL & PEMERIKSAAN          │
│                                      │ Tab: Ringkasan | OCR | Relasi │
│ gambar/PDF terotorisasi              │                                │
│ zoom / halaman / rotasi (jika ada)   │ Field OCR sebagai proposal    │
│                                      │ Relasi Umat + peran            │
│                                      │ Status review                  │
│                                      │ Catatan dan keputusan          │
├──────────────────────────────────────┴──────────────────────────────┤
│ RIWAYAT / AUDIT: perubahan status, relasi, actor, waktu               │
└─────────────────────────────────────────────────────────────────────┘
\`\`\`

- Preview berada di kiri pada desktop, detail di kanan.
- Pada tablet/mobile, preview dan detail menjadi tab/section vertikal; detail tidak hilang.
- Preview hanya dari endpoint yang mengotorisasi akses private storage.
- OCR, relasi, dan keputusan dokumen merupakan bagian berbeda; jangan menyatukan “OCR confidence” dengan status persetujuan.
- Relasi satu dokumen dapat mengarah ke beberapa Umat dengan peran; tampilkan setiap relasi dan statusnya.
- Perubahan status harus eksplisit, dengan alasan/catatan bila diwajibkan.
- Audit harus dapat ditelusuri dari workspace.

### 5.7 Pemeriksaan OCR dan Rekonsiliasi

- Gunakan pola dua sisi untuk membandingkan nilai sumber/proposal dengan nilai canonical.
- Label sumber harus eksplisit: “Hasil OCR (usulan)” vs “Data Umat saat ini”.
- Setiap field yang berbeda memiliki keputusan yang jelas: terima, abaikan, atau tandai perlu konfirmasi, sesuai API yang tersedia.
- Jangan memakai warna sebagai satu-satunya pembeda.
- Jangan ada tombol “terapkan semua” yang menimpa data canonical tanpa pemeriksaan field.
- Pada mobile, dua sisi ditumpuk; nilai dan sumber tetap terlihat.

### 5.8 Laporan dan ekspor

- Page header menyebut jenis laporan.
- Parameter laporan dipisah dari hasil.
- Sebelum ekspor, tampilkan cakupan data dan sumber canonical yang dipakai.
- Tombol ekspor menampilkan progress dan hasil unduhan yang jelas.
- Error ekspor menyebut tindakan yang dapat dilakukan.
- Tampilan cetak harus menyembunyikan navigasi, tombol, toast, dan dialog; isi laporan tidak terpotong.

---

## 6. Design system dan aturan komponen

### 6.1 Tipografi

Gunakan token global yang sudah ada. Hirarki:
- Page title: \`--font-size-page-title\`.
- Section title: \`--font-size-lg\` atau \`--font-size-xl\` sesuai hierarki.
- Body: \`--font-size-base\`.
- Helper/metadata: \`--font-size-xs\` atau \`--font-size-sm\`.
- Angka tabel/metric: \`font-variant-numeric: tabular-nums\`.

Jangan menambah font eksternal atau memakai banyak weight tanpa kebutuhan.

### 6.2 Tombol

- Primary: satu aksi utama per konteks (mis. Simpan, Tambah Umat, Unggah).
- Secondary: aksi alternatif (Kembali, Buka, Filter).
- Ghost/link: navigasi ringan.
- Danger: penghapusan atau tindakan destruktif.
- Disabled harus disertai alasan/helper text jika pengguna perlu tahu mengapa.
- Tombol submit menampilkan loading dan mencegah double submit.
- Tinggi minimal 40px desktop dan 44px pada layar sentuh.

### 6.3 Status

Gunakan badge yang sudah ada:
- Success: \`.badge--status\` atau gaya sukses yang sesuai makna aktual.
- Perlu dilengkapi: \`.badge--complete\`.
- Perlu konfirmasi: \`.badge--confirm\`.
- Error: \`.badge--danger\`.
- Netral: \`.badge--neutral\`.

Warna harus selalu disertai teks status. Jangan gunakan badge warna untuk dekorasi.

### 6.4 Panel/kartu

- Gunakan \`.card\`, \`.card__header\`, \`.card__body\`, \`.panel\`, dan \`.detail-section\` yang sudah ada.
- Hindari nested card berlapis tanpa alasan.
- Satu panel satu tujuan.
- Header panel menyatakan konten; jangan menaruh angka besar sebagai judul.

### 6.5 Form

- Setiap input memiliki label yang terhubung.
- Helper dan error berada tepat di bawah input.
- Field wajib ditandai dengan teks/semantik, bukan warna saja.
- Form panjang dikelompokkan dalam section; tombol simpan berada di akhir dan dapat dibuat sticky hanya jika tidak menutupi field.
- Saat ada draft, tampilkan indikator bahwa draft dipulihkan dan kapan terakhir disimpan.
- Jangan menghapus draft setelah request gagal.

### 6.6 Tabel

- Tabel menggunakan \`.table-wrap\` + \`.table\`.
- Header kolom singkat dan dapat dipahami.
- Kolom tindakan berada paling kanan desktop; pada mobile pindahkan ke menu/kartu.
- Tidak boleh menyembunyikan informasi penting hanya karena layar sempit.
- Loading, empty, error, dan hasil nol adalah state berbeda.
- Gunakan sticky header hanya jika tidak bertabrakan dengan topbar.

### 6.7 Dialog, toast, dan konfirmasi

- Dialog hanya untuk keputusan fokus, bukan form besar yang lebih baik menjadi halaman.
- Dialog menjelaskan dampak tindakan dan menyediakan tombol batal.
- Toast untuk hasil ringkas; error penting juga harus menetap di halaman.
- Jangan mengumumkan sukses sebelum server/penyimpanan memberi konfirmasi.

---

## 7. CSS implementasi

### 7.1 Aturan pengelolaan stylesheet

- File global yang berlaku: \`src/ui/styles/global.css\`.
- Jangan membuat stylesheet global kedua atau file CSS tambahan tanpa alasan arsitektural.
- Komponen boleh memakai kelas khusus di file global tersebut; kelompokkan berdasarkan domain dan beri komentar section.
- Gunakan CSS variables yang sudah ada. Hindari hard-code warna, radius, spacing, dan shadow baru.
- Hindari inline style untuk layout yang berulang.
- Hindari selector global yang memengaruhi form/tabel lain.
- Semua CSS baru harus scoped dengan prefix domain, mis. \`.work-home__\`, \`.document-workspace__\`, \`.umat-list__\`.
- Jangan menambahkan dependency CSS framework hanya untuk merapikan tampilan.

### 7.2 CSS target Pusat Kendali

CSS berikut adalah baseline implementasi yang harus diintegrasikan/diadaptasi di section Pusat Kendali pada \`global.css\`. Gunakan token yang sudah ada; jangan menyalin ulang token global.

\`\`\`css
/* UX TARGET — Pusat Kendali Petugas */
.work-home {
  width: 100%;
  max-width: var(--content-max-width);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.work-home__welcome {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-5);
  margin: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}

.work-home__eyebrow {
  margin: 0 0 var(--space-2);
  color: var(--color-primary-text);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  letter-spacing: .06em;
  text-transform: uppercase;
}

.work-home__title {
  margin: 0 0 var(--space-2);
  font-size: var(--font-size-page-title);
}

.work-home__status {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-1);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  text-align: right;
}

.work-home__status-dot {
  width: 9px;
  height: 9px;
  display: inline-block;
  border-radius: 50%;
  background: var(--color-success);
}

.work-home__status-dot--error { background: var(--color-danger); }

.work-home__quick {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-2);
  margin: 0;
}

.work-home__quick-link {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  min-width: 0;
  min-height: var(--control-height-lg);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text);
  font-weight: var(--font-weight-medium);
}

.work-home__quick-link:hover {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
  text-decoration: none;
}

.work-home__quick-link--primary {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: #fff;
}

.work-home__quick-link--primary:hover {
  border-color: var(--color-primary-hover);
  background: var(--color-primary-hover);
  color: #fff;
}

.work-home__queue { margin: 0; }

.work-home__queue-total {
  white-space: nowrap;
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-medium);
  font-variant-numeric: tabular-nums;
}

.work-home__task-list { display: grid; }

.work-home__task {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) 0;
  border-bottom: 1px solid var(--color-border);
}

.work-home__task:last-child { border-bottom: 0; }

.work-home__task-count {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-medium);
  font-variant-numeric: tabular-nums;
}

.work-home__task-copy h4 { margin: 0 0 var(--space-1); }
.work-home__task-copy p {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.work-home__secondary-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-4);
}

.work-home__resume-list,
.work-home__process-list {
  display: grid;
  gap: var(--space-2);
}

.work-home__resume-item,
.work-home__process-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
}

.work-home__empty {
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
}

.work-home__empty p { margin: var(--space-1) 0 0; }

@media (max-width: 1199px) {
  .work-home__quick { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 767px) {
  .work-home__welcome {
    flex-direction: column;
    padding: var(--space-4);
  }

  .work-home__status {
    align-items: flex-start;
    text-align: left;
  }

  .work-home__quick { grid-template-columns: minmax(0, 1fr); }

  .work-home__task {
    grid-template-columns: 40px minmax(0, 1fr);
    align-items: start;
  }

  .work-home__task-count {
    width: 36px;
    height: 36px;
  }

  .work-home__task .btn {
    grid-column: 2;
    justify-self: start;
  }

  .work-home__secondary-grid { grid-template-columns: minmax(0, 1fr); }
}
\`\`\`

Catatan: kelas \`.work-home__secondary-grid\`, \`.work-home__resume-*\`, dan \`.work-home__process-*\` adalah target baru. Komponen React hanya boleh menggunakannya setelah sumber draft/job status tersedia dan diuji. Jangan membuat data dummy agar panel tampak terisi.

### 7.3 CSS pola domain

Gunakan pola berikut sebagai komposisi, bukan duplikasi token:

\`\`\`css
/* Pola daftar domain */
.domain-list {
  display: grid;
  gap: var(--space-4);
}

.domain-list__toolbar {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) repeat(2, minmax(140px, 200px)) auto;
  gap: var(--space-2);
  align-items: end;
}

.domain-list__content { min-width: 0; }

.domain-list__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

@media (max-width: 767px) {
  .domain-list__toolbar { grid-template-columns: minmax(0, 1fr); }
}

/* Pola workspace dokumen */
.document-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(320px, .9fr);
  gap: var(--space-4);
  align-items: start;
}

.document-workspace__preview,
.document-workspace__details {
  min-width: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  overflow: hidden;
}

.document-workspace__preview-stage {
  min-height: 420px;
  display: grid;
  place-items: center;
  padding: var(--space-3);
  background: var(--color-surface-sunken);
}

@media (max-width: 899px) {
  .document-workspace { grid-template-columns: minmax(0, 1fr); }
  .document-workspace__preview-stage { min-height: 260px; }
}

/* Perbandingan proposal OCR dengan nilai canonical */
.field-comparison {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

.field-comparison__side {
  min-width: 0;
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

@media (max-width: 767px) {
  .field-comparison { grid-template-columns: minmax(0, 1fr); }
}
\`\`\`

Kelas pola domain di atas hanya ditambahkan jika belum ada kelas ekuivalen. Sebelum coding, audit selector yang sudah tersedia untuk mencegah duplikasi.

### 7.4 Breakpoint kanonis

| Rentang | Perilaku |
|---|---|
| ≥1200px | Desktop; sidebar tetap; grid penuh |
| 1100–1199px | Desktop kompak; ringkasan/grid berkurang kolom |
| 900–1099px | Sidebar drawer; konten satu kolom bila perlu |
| 768–899px | Tablet; workspace ditumpuk |
| 641–767px | Mobile besar; form/grid satu kolom |
| ≤640px | Mobile sempit; padding 12px; kontrol tetap ≥44px |

Breakpoint ini menyelaraskan breakpoint yang sudah ada. Jangan menghapus breakpoint 1099/767/640 tanpa regression screenshot.

### 7.5 Focus, motion, dan print

- Pertahankan \`:focus-visible\` dengan ring fokus kontras.
- Pertahankan skip link dan semantik keyboard.
- Hormati \`prefers-reduced-motion\`; tidak boleh ada animasi penting yang menghambat.
- Dialog mobile menggunakan lebar penuh dan tinggi viewport; konten dialog dapat discroll.
- Print: sembunyikan sidebar, topbar, tombol, toast, dialog, dan elemen interaktif; tampilkan konten laporan tanpa terpotong.
- Jangan menggunakan warna sebagai satu-satunya penanda status.

---

## 8. Pemetaan implementasi ke source

Pemetaan ini menjadi titik awal. Sebelum perubahan, periksa ulang nama file dan struktur aktual di branch \`main\`; bila arsitektur berubah, perbarui pemetaan dalam dokumen ini.

| Area | Source utama yang diketahui | Perubahan yang diarahkan |
|---|---|---|
| App entry/session | \`src/App.tsx\` | Tidak diubah untuk styling kecuali dibutuhkan workflow |
| App shell | \`src/ui/AppShell.tsx\` | Selaraskan navigasi, topbar, drawer, page container |
| Global CSS | \`src/ui/styles/global.css\` | Integrasi kelas target, tanpa design system kedua |
| Pusat Kendali | \`src/ui/screens/Home.tsx\` | Susun ulang dashboard sesuai §4 |
| Data Umat | \`src/ui/screens/Umat.tsx\` | Daftar, filter, kartu dan akses aksi |
| Document Center | \`src/ui/screens/DocumentCenter.tsx\` | Toolbar/filter, daftar, status dan akses workspace |
| Document Workspace | Cari komponen/rute aktual dari router | Layout preview + detail + relasi + audit |
| OCR Review | Cari komponen/rute aktual dari router | Perbandingan usulan OCR dengan canonical |
| Rekonsiliasi | Cari komponen/rute aktual dari router | Keputusan eksplisit per konflik |
| Form KK/Peristiwa/Import | Komponen aktual masing-masing | Section form, draft state, responsive layout |

Tidak boleh mengasumsikan nama file yang belum diverifikasi. Temukan komponen melalui route map dan import AppShell sebelum melakukan perubahan.

---

## 9. Aturan interaksi dan state visual

Setiap halaman yang memuat data async harus mempunyai state terpisah:

| State | Tampilan wajib | Larangan |
|---|---|---|
| Initial/loading | Skeleton atau pesan memuat yang spesifik | Jangan tampilkan angka nol seolah hasil final |
| Success/loaded | Data dan metadata sumber | Jangan menyembunyikan status stale |
| Empty | Pesan “belum ada” + tindakan relevan | Jangan menyebut error |
| Error | Pesan gagal + retry bila aman | Jangan menyebut antrean kosong |
| Saving | Indikator menyimpan | Jangan izinkan double submit |
| Saved | Konfirmasi setelah persistensi sukses | Jangan klaim sebelum server/local store mengonfirmasi |
| Unsaved | Peringatan perubahan belum tersimpan | Jangan buang input diam-diam |
| Conflict | Nilai lokal dan versi terbaru dijelaskan | Jangan overwrite otomatis |
| Partial success | File/proses berhasil dan gagal dipisah | Jangan mengulang semua file tanpa idempotensi |

### 9.1 Draft

- Label draft lokal harus menyebut “perangkat/browser ini”.
- Draft pulih pada form yang sama dan record/operasi yang sama.
- Draft hanya dihapus setelah canonical save berhasil atau pembatalan eksplisit yang dikonfirmasi.
- Jika IndexedDB gagal/kuota habis, tampilkan peringatan dan jangan mengklaim draft aman.
- Dashboard hanya menampilkan draft yang memiliki mekanisme resume yang sudah teruji.

### 9.2 Upload dan OCR

- Multi-file queue menampilkan status per file.
- Progress bar hanya bila progress aktual tersedia.
- Kegagalan satu file tidak membatalkan file lain yang sudah sukses.
- Preview dokumen harus terotorisasi.
- Hasil OCR selalu diberi label “usulan”.
- Keputusan review dicatat dan dapat ditelusuri.

---

## 10. Aturan konsistensi dan larangan visual

DILARANG:
- membuat warna/typography/spacing baru tanpa token atau alasan;
- menampilkan kartu statistik besar yang mengambil prioritas antrean;
- mengisi dashboard dengan aktivitas, draft, upload, atau OCR dummy;
- menggunakan label “selesai” untuk proses yang hanya berhasil di browser tetapi belum tersimpan di server bila server persistence yang dibutuhkan;
- menampilkan status dokumen, relasi, dan storage sebagai satu status yang sama;
- menyembunyikan error dalam toast yang cepat hilang;
- membuat tombol tanpa aksi;
- menambah horizontal scroll pada seluruh halaman;
- mengandalkan hover untuk tindakan penting;
- mengubah data canonical dari tampilan OCR tanpa persetujuan eksplisit;
- membuat layout mobile sekadar mengecilkan desktop tanpa mengubah urutan dan komposisi;
- mengganti shell atau global CSS secara massal hanya demi preferensi visual yang belum diuji.

---

## 11. Acceptance criteria visual dan fungsional

### 11.1 Viewport wajib

Screenshot dan pemeriksaan dilakukan minimal pada:
- Desktop: 1440 × 900.
- Laptop: 1280 × 800.
- Tablet portrait: 768 × 1024.
- Mobile: 390 × 844.
- Mobile sempit: 360 × 800.

### 11.2 Pusat Kendali — GATE

- [ ] Header, aksi cepat, antrean, resume, proses, ringkasan, kualitas, dan aktivitas mengikuti urutan §4.
- [ ] Antrean hanya menampilkan count aktual > 0.
- [ ] API error tidak berubah menjadi empty state.
- [ ] Total antrean dilabeli indikator, bukan record unik.
- [ ] Setiap CTA membuka route/record/filter yang benar.
- [ ] Status simpan cocok dengan state aktual.
- [ ] Draft hanya muncul bila dapat dipulihkan.
- [ ] Job/upload hanya muncul bila sumber status nyata tersedia.
- [ ] Tidak ada data dummy atau angka hasil tebakan.
- [ ] Dashboard dapat digunakan pada semua viewport wajib.

### 11.3 Semua halaman domain — GATE

- [ ] Header, toolbar, konten, dan aksi memiliki hierarki konsisten.
- [ ] Pencarian/filter tidak hilang saat kembali bila pemulihan konteks memang diharapkan.
- [ ] Empty/loading/error dibedakan.
- [ ] Tidak ada overflow horizontal seluruh halaman.
- [ ] Detail Umat/KK dapat saling ditelusuri.
- [ ] Preview dokumen menggunakan otorisasi yang benar.
- [ ] OCR dan relasi ditampilkan sebagai proposal sampai keputusan eksplisit.
- [ ] Form tidak kehilangan input ketika request gagal.
- [ ] Draft recovery tidak dinyatakan lintas perangkat.
- [ ] Konflik multi-tab tidak menimpa perubahan lokal tanpa keputusan.

### 11.4 Accessibility dan interaksi — GATE

- [ ] Semua fungsi utama dapat dijalankan dengan keyboard.
- [ ] Focus indicator terlihat dan urutan fokus masuk akal.
- [ ] Label input terhubung.
- [ ] Dialog memiliki nama, fokus, dan mekanisme tutup yang benar.
- [ ] Status async diumumkan melalui live region yang sesuai.
- [ ] Kontras teks dan status memadai.
- [ ] Reduced motion dihormati.
- [ ] Target sentuh minimal 44px pada mobile.

### 11.5 Visual regression

- Ambil screenshot baseline dan hasil pada viewport yang sama.
- Bandingkan hierarki, alignment, wrapping, clipping, overflow, ukuran kontrol, dan posisi CTA.
- Perubahan yang disengaja harus dicatat pada spesifikasi sebelum dianggap benar.
- Tidak cukup hanya menyatakan build/lint lulus; visual harus diperiksa.

---

## 12. Urutan implementasi yang mengikuti dokumen induk

1. Audit shell, route, dan kelas CSS aktual; jangan coding sebelum pemetaan source diperbarui.
2. Revisi Pusat Kendali sebagai halaman pertama dan jalankan visual regression.
3. Revisi Data Umat dan Data Keluarga memakai pola daftar/detail yang sama.
4. Revisi Peristiwa & Sakramen dengan pola form terstruktur.
5. Revisi Document Center dan Document Workspace menjadi alur pemeriksaan bukti yang jelas.
6. Revisi OCR Review dan Rekonsiliasi dengan pola perbandingan sumber vs canonical.
7. Revisi Laporan/ekspor dan print.
8. Jalankan regression, keyboard/accessibility, viewport, dan authenticated UAT sesuai dokumen induk.

Tidak ada deployment Production otomatis setelah satu halaman selesai. Deployment tetap mengikuti release gate di dokumen induk dan status kuota Vercel. Tidak ada migrasi Neon kecuali kebutuhan dibuktikan dan disetujui dalam rencana teknis.

---

## 13. Hubungan dengan dokumen induk dan pemeliharaan

- Dokumen induk tetap menjadi rujukan utama keputusan UX, workflow, keamanan, status tahap, dan acceptance operasional.
- Dokumen ini menjadi rujukan tunggal visual/layout/CSS.
- Jika keputusan produk berubah, perbarui dokumen induk lebih dahulu; setelah itu sinkronkan bagian visual di dokumen ini.
- Jika hanya ukuran/komposisi visual berubah, perbarui dokumen ini dan catat dampak pada source.
- Jangan memecah spesifikasi ini menjadi beberapa dokumen desain tambahan.
- Catatan status implementasi dan bukti CI/UAT tetap berada di dokumen induk, bukan diduplikasi di sini.

**Definisi selesai:** layout telah diimplementasikan sesuai wireframe dan aturan CSS, semua viewport wajib diperiksa, fungsi dan sumber data nyata tetap benar, serta checklist visual/fungsional pada §11 memiliki bukti. Dokumen tanpa bukti implementasi bukan bukti bahwa UX telah selesai.
