# APPMI — Fase 0 Baseline Audit
Tanggal: 20 November 2026
Repository: saintmi/APPMI
Baseline: main @ 94712737379569380cc5699f98b0866dab20ae33
Audit branch: develop/production-readiness

## Status dan batas audit
- Repository dapat dibaca dan ditulis oleh integrasi GitHub.
- Branch backup/main-2026-11-20 dan develop/production-readiness dibuat dari commit baseline yang sama.
- main dan deployment Production tidak diubah.
- Audit ini berbasis pemeriksaan statis atas source code pada branch pengembangan.
- Build, lint, unit test, integration test, dan uji runtime belum dijalankan dalam lingkungan eksekusi proyek pada tahap ini. Karena itu tidak ada klaim bahwa seluruh acceptance sudah lulus.

## Temuan prioritas

### P0 — Pengamanan autentikasi dan secret
File: api/_lib/auth.js
- Secret JWT memiliki fallback literal dev-secret-change-me.
- Kredensial login memiliki fallback admin/admin.
- Fallback tersebut harus dihilangkan untuk deployment; konfigurasi wajib harus fail-closed bila tidak tersedia.
- JWT saat ini memiliki masa berlaku 7 hari. Rencana perbaikan perlu mempertimbangkan rotasi/revokasi sesi dan pembatasan percobaan login.
Catatan: keberadaan fallback dalam source tidak membuktikan bahwa fallback sedang dipakai pada Production. Nilai environment Production tidak dibaca dalam audit ini.

### P0 — API key LLM terekspos ke browser dan tidak dienkripsi
File: api/llm.js
- GET mengirim r.key_encrypted ke client sebagai nilai kunci.
- PUT menyimpan k.nilai langsung ke kolom key_encrypted.
- Penamaan kolom tidak mencerminkan enkripsi aktual pada jalur ini.
- Rencana perbaikan: secret hanya berada di server, enkripsi saat disimpan dengan kunci server-side, API hanya mengirim metadata/masked suffix, serta endpoint uji yang tidak mengembalikan secret.
File: src/llm/store.ts
- Store frontend memuat nilai key dari backend ke state browser dan mengirim perubahan kembali.
- Arsitektur ini perlu diubah agar pemanggilan model dan pengelolaan key dilakukan server-side.

### P0 — Perlindungan data pribadi repository
- Tree repository memuat direktori dokumen administrasi yang berisi berkas identitas pribadi dan arsip dokumen identitas.
- Isi dokumen tidak dibuka atau disalin selama audit.
- Repository saat pemeriksaan ini berstatus Public.
- Perubahan menjadi Private atau penghapusan dari branch saat ini tidak menghapus salinan yang mungkin telah di-clone atau menghapus data dari Git history.
- Perlu rencana pembersihan file sensitif dari repository dan history, pemindahan ke penyimpanan terkontrol, serta evaluasi rotasi secret bila ada secret nyata dalam history.
- Rewrite Git history dan penghapusan massal tidak dilakukan dalam baseline ini.

### P1 — Snapshot persistence berisiko kehilangan perubahan dan histori audit
File: api/state.js
- PUT menghapus seluruh tabel snapshot dan memasukkan ulang isi snapshot.
- PUT juga menghapus seluruh audit_log lalu mengisi ulang dari payload.
- Belum tampak pemeriksaan versi snapshot/optimistic concurrency pada endpoint ini.
- Risiko: tab/pengguna yang menyimpan snapshot lama dapat menimpa perubahan terbaru; histori audit dapat hilang atau tergantikan.
- Rencana: versioning/ETag atau revision token, konflik 409, transaksi yang mempertahankan audit immutable, dan strategi upsert/delta yang aman.

File: src/state/remotePersistence.ts
- Client mengirim snapshot penuh melalui PUT /api/state.
File: src/state/autoSave.ts
- Debounce dan flag sedangMenyimpan hanya berlaku pada runtime satu tab.
- Belum melindungi penulisan lintas tab, browser, atau instance backend.
- Mekanisme emergency backup perlu diuji bersama penanganan konflik.

### P1 — DDL dijalankan pada jalur request
File: api/_lib/db.js
- ensureSchema menjalankan CREATE TABLE IF NOT EXISTS, ALTER TABLE, dan setval dari jalur request.
- Perlu migrasi berversi yang dijalankan terpisah, dengan ledger migrasi dan verifikasi skema.

### P1 — Penguatan autentikasi HTTP
File: api/auth/login.js dan api/_lib/auth.js
- Login membandingkan username/password dari environment secara langsung.
- Belum tampak rate limiting pada handler login.
- Perlu validasi konfigurasi wajib, proteksi brute force, kontrol origin/CSRF yang konsisten dengan cookie, dan mekanisme sesi/revokasi yang dapat diaudit.

## Area yang belum diverifikasi
- Isi konfigurasi environment Vercel/Neon dan nilai secret tidak dibaca.
- Tidak ada query terhadap isi data pribadi Neon.
- Tidak ada perubahan pada Vercel, Neon, atau Production.
- Belum ada build/lint/test yang dijalankan pada tahap baseline ini.
- Kinerja, aksesibilitas, dan alur UI seluruh role belum diuji end-to-end.

## Urutan pekerjaan yang disarankan
1. Tutup risiko autentikasi dan pengelolaan secret tanpa memutus akses admin yang sah.
2. Ubah pengelolaan LLM key menjadi server-only.
3. Perbaiki persistence dengan concurrency control dan audit log append-only.
4. Pisahkan migrasi database dari request runtime.
5. Buat kebijakan penyimpanan dokumen pribadi dan bersihkan repository/history berdasarkan rencana terverifikasi.
6. Jalankan test suite, build, lint, serta pengujian integrasi pada database Preview terisolasi.
7. Susun acceptance matrix dan PR draft. Tidak ada perubahan Production sebelum acceptance eksplisit.

## Keputusan operasional
- Semua implementasi dilakukan pada develop/production-readiness.
- backup/main-2026-11-20 dipertahankan sebagai baseline.
- main dan Production tidak disentuh sebelum acceptance.
- Temuan tambahan dari pemilik aplikasi setelah Fase 0 akan ditambahkan ke backlog dan diuji bersama perubahan terkait.
