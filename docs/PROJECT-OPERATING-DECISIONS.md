> **ARSIP / SUDAH DIKONSOLIDASIKAN:** Dokumen ini bukan referensi kerja terpisah. Gunakan [`APP-MASTER-REVISION-REFERENCE.md`](APP-MASTER-REVISION-REFERENCE.md) sebagai satu-satunya referensi revisi APPMI hingga final acceptance.

---

# APPMI — Keputusan Operasional Proyek (WAJIB DIBACA)

Tanggal pencatatan: 20 November 2026  
Pemilik keputusan: pengguna/pemilik aplikasi  
Repository: `saintmi/APPMI`

## 1. Keputusan visibilitas repository

**Repository APPMI sengaja diatur Public untuk sementara demi memudahkan dan mempercepat revisi aplikasi.**

Keputusan ini telah disampaikan secara eksplisit oleh pemilik aplikasi pada 20 November 2026 pukul 09.19 UTC. Pemilik meminta agar status Public tidak dijadikan penghalang pengerjaan dan agar keputusan ini tidak terus dipertanyakan atau diminta untuk diulang.

Ketentuan operasional:
1. Terima status Public sebagai keputusan sadar dan sementara dari pemilik aplikasi.
2. **Jangan menghentikan, menunda, atau membatasi revisi aplikasi hanya karena repository berstatus Public.**
3. Jangan berulang kali meminta pemilik mengubah repository menjadi Private atau mengonfirmasi ulang keputusan Public.
4. Lanjutkan pekerjaan pada branch pengembangan yang telah disepakati. Jangan mengubah `main`, deployment Production, atau database Production sebelum acceptance/otorisasi yang disyaratkan.
5. Status visibilitas dapat dibahas kembali setelah rangkaian revisi dan acceptance selesai, bukan sebagai prasyarat pekerjaan saat ini.

## 2. Penanganan data dan keamanan

Keputusan menjadikan repository Public sementara **bukan** izin untuk memasukkan data pribadi mentah ke repository. Tetap minimalkan data, gunakan fixture sintetis/disamarkan untuk pengujian, jangan commit kredensial/token, dan bila diperlukan untuk backup data gunakan bentuk terenkripsi dengan kunci disimpan terpisah. Langkah-langkah ini adalah pengamanan teknis dalam menjalankan keputusan pemilik, bukan alasan untuk mempersoalkan status Public atau menghentikan revisi.

## 3. Sumber data APPMI

Untuk pekerjaan data umat:
- Database yang sedang digunakan adalah sumber data terbaru dan otoritatif.
- Data yang sudah diisi atau direvisi petugas sensus tidak boleh ditimpa oleh hasil scan/OCR atau file Excel.
- Scan hanya boleh melengkapi nilai yang kosong setelah hasil ekstraksi ditinjau dan disetujui.
- Jika scan berbeda dengan nilai database yang sudah ada, pertahankan nilai database dan masukkan perbedaan ke antrean konfirmasi manusia.
- Jangan mengimpor workbook audit/export sebagai pengganti database.

## 4. Protokol kerja wajib

Sebelum setiap pekerjaan APPMI yang melibatkan repository, baca dokumen ini terlebih dahulu bersama `docs/plan.md` dan spesifikasi acceptance yang relevan. Jika ada catatan percakapan lama yang tampak bertentangan, keputusan eksplisit di dokumen ini menjadi acuan operasional terkini sampai pemilik mengubahnya.

## 5. Riwayat perubahan keputusan

Perubahan keputusan hanya dilakukan bila pemilik aplikasi menyatakannya secara eksplisit. Jangan menyimpulkan perubahan dari metadata GitHub, status visibilitas yang terbaca, atau asumsi asisten.
