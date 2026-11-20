 > **ARSIP / SUDAH DIKONSOLIDASIKAN:** Dokumen ini bukan referensi kerja terpisah. Gunakan [`APP-MASTER-REVISION-REFERENCE.md`](APP-MASTER-REVISION-REFERENCE.md) sebagai satu-satunya referensi revisi APPMI hingga final acceptance.

---

> **Keputusan operasional wajib:** Sebelum mengerjakan APPMI, baca `docs/PROJECT-OPERATING-DECISIONS.md`. Repository sengaja **Public sementara** demi memudahkan revisi; status Public bukan blocker, tidak boleh menjadi alasan menunda pekerjaan, dan tidak perlu diminta diubah/dikonfirmasi ulang. Revisi berjalan di branch pengembangan; Production tetap terlindungi sampai acceptance/otorisasi. Data pribadi mentah tetap tidak boleh di-commit; gunakan minimisasi dan backup terenkripsi bila diperlukan.

# APPMI — Addendum Spesifikasi Ekspor Seluruh Sheet dan Status Admin
Tanggal: 20 November 2026
Branch: develop/production-readiness

Dokumen ini melengkapi docs/APP-MASTER-DATA-AND-EXCEL-ACCEPTANCE.md dan docs/plan.md. Ia bukan laporan bahwa fitur sudah selesai.

## Status verifikasi workbook
- File docs/Form Statistik Umat (1).xlsx dan public/template/Form_Statistik_Umat.xlsx memiliki SHA GitHub yang sama: 295fb75315bc1b39d49ee5f971d399fef2fbd5e7.
- plan.md menyatakan template memiliki 17 sheet.
- Upaya membaca biner workbook melalui konektor GitHub sebagai teks tidak didukung; pengambilan biner langsung dari lingkungan ini juga tidak berhasil. Karena itu header, mapping kolom, table IDs, rumus, dan FK setiap sheet masih berstatus belum diverifikasi dari biner.
- Sebelum implementasi full-export, workbook perlu tersedia di lingkungan build/test (mis. melalui artefak yang diunduh secara lokal/unggah oleh pemilik) agar scripts/audit-template dapat menghasilkan manifest authoritative. Tidak boleh menebak koordinat sel.

## Kontrak status dua lapis
1. `statusPeristiwa` / `statusKependudukan`: diturunkan dari peristiwa dengan tanggal efektif menurut aturan plan.md.
2. `statusAdministratif`: override administrasi eksplisit dari tindakan admin Aktif/Nonaktif, dengan `alasan`, `effectiveAt`, `changedAt`, `changedBy`, dan `previousValue`.

Aturan awal yang diusulkan untuk disepakati:
- Tombol Nonaktif adalah status administrasi, bukan mutasi keluar, kematian, atau pindah agama.
- Reaktivasi mengubah overlay administrasi ke Aktif tanpa menghapus status/event historis.
- Rekap "jiwa aktif" menghitung jika statusPeristiwa masih memenuhi syarat aktif DAN statusAdministratif=Aktif.
- UI menampilkan dua informasi bila relevan (mis. "Aktif secara peristiwa · Nonaktif administrasi") agar pengguna tidak mengira fakta historis berubah.
- Kolom Status Excel tunggal harus dipetakan ke satu definisi ekspor yang disepakati dari header/arti template; status overlay tidak boleh diam-diam mengubah data sakramental.

## Kontrak relasi canonical
- `Umat.id` dan `Kk.id` adalah primary keys internal stabil.
- `Umat.idKK` harus null/kosong atau menunjuk KK yang ada.
- Setiap event memiliki `idUmat` FK wajib kecuali sheet tertentu memang mewakili event keluarga; event perkawinan menyimpan dua FK `pasanganAId` dan `pasanganBId` bila template mendukung dua pihak.
- Identitas turunan event (nama, JK, tanggal lahir, alamat/KUB/lingkungan bila ada) disusun saat ekspor dari record canonical, bukan dipercaya dari salinan lama.
- Dokumen gereja mempunyai FK ke Umat dan optional KK. Dokumen multi-orang (contoh perkawinan) harus bisa menaut ke dua Umat, tetapi tidak boleh memaksa satu scan menjadi dua salinan yang tak terhubung.
- Deaktivasi tidak menghapus FK, dokumen, event, KK atau histori.

## Peta kategori dokumen yang tampak pada arsip
- KK, KTP
- Surat Baptis / Permandian
- Surat Komuni
- Surat Krisma
- Surat Nikah Gereja
- Surat Nikah Sipil
- Surat Kematian (terdapat di sebagian folder KUB)
Kategori ini berasal dari metadata nama folder. Schema ekstraksi harus mengikuti isi dokumen, bukan asumsi jenis kolom berdasarkan nama kategori.

## Rangkaian uji full export
1. Template untouched workbook opens successfully and SHA source verified.
2. Export empty snapshot: only approved XML whitelist differs from template.
3. One synthetic person, one KK, every event type, multiple documents: cells mapped to correct sheet/columns.
4. Foreign-key audit: zero orphan IDs and zero duplicate canonical IDs.
5. Update source identity once: all linked event sheets reflect same identity in next export.
6. Nonaktif/reactivation: event history remains intact, rekap and exported status follow contract.
7. Table refs/autofilter/validation/named ranges/drawings/charts/hidden LIST/print areas preserved.
8. Capacity boundaries: full capacity allowed; over-capacity blocked with explicit sheet/required/capacity counts; never truncate.
9. Recalculate in Excel/LibreOffice and compare all relevant summary cells with engine results.
10. Open in native Excel and print representative sheets without repair prompt.

## Sumber kebenaran implementasi saat ini
`src/ui/screens/Ekspor.tsx` passes only Umat, KK and Settings to `patchTemplate`.
`src/export/template-patcher.ts` writes DATA UMAT, DATA KK and REKAP LINGKUNGAN core cells/KUB columns. Event sheets are not included in this call-path.
`src/engine/status.ts` derives status from event history; it has no administrative override.
`src/engine/types.ts` models generic `Peristiwa` and generic `Lampiran`; no structured sacramental registry or second marriage-party FK is modelled.
This confirms the feature gap; it does not prove individual event data cannot be manually displayed elsewhere.

## Next development work
- Obtain binary template fixture for authoritative schema audit.
- Implement status overlay contract plus migration/backup support.
- Implement typed per-sheet event records and FK-safe relationship.
- Implement document registry and local OCR adapters with mandatory human review.
- Build manifest-driven all-sheet OOXML export.
- Add test fixtures using synthetic data only; no real private identity scans in logs or commits.
