# APPMI — P0–P6 Acceptance Matrix

**Tanggal verifikasi:** 23 November 2026  
**Branch kerja:** `develop/production-readiness`  
**HEAD saat dokumentasi ini diperbarui:** `7a06f0762607bca109674533127daf457a9ed0b2`  
**HEAD implementasi terakhir yang diuji penuh:** `9ea7ba5d93ad8f64f4d9f501ad8d322a52fea409` — [CI 45133225055](https://github.com/saintmi/APPMI/actions/runs/45133225055), SUCCESS, 43 test files / 260 tests.  
**CI dokumentasi terbaru sebelum pembaruan metadata ini:** [45131035293](https://github.com/saintmi/APPMI/actions/runs/45131035293), SUCCESS. Preview Vercel untuk branch dan HEAD ini berstatus READY; tidak dipromosikan ke Production.  
**Batas lingkup:** tidak ada merge ke `main` dan tidak ada deployment aplikasi Production. Database Neon Production sudah dikonsolidasikan sesuai instruksi pemilik.

## Ringkasan status

| Prioritas | Acceptance gate | Status | Bukti dan batasan |
|---|---|---|---|
| P0 | Migrasi dan schema Production | **PASS** | Migrasi 0001–0024 diterapkan; ledger Development dan Production 24/24, checksum identik. Struktur schema telah dibandingkan. |
| P0 | Rekonsiliasi data Production | **PASS** | Production dan Development: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields, 85 identity matches, 46 event proposals. Duplicate/orphan/invalid constraints/indexes = 0. |
| P0 | Backup sebelum konsolidasi | **PASS** | Clone pra-konsolidasi `br-red-sea-a1p4l5cf` dipertahankan dari Production pada LSN `0/3E789140`. |
| P0 | Provider-level PITR Production | **PASS — RESTORE VERIFIED** | Snapshot `snap-damp-block-a1iwu3vb` dibuat dari Production pascakonsolidasi. Dipulihkan tanpa finalize ke `br-cool-mouse-a1do18xa`. Branch restore siap; 24 migrasi/checksum dan seluruh row counts PostgreSQL cocok dengan Production; invalid constraints/indexes = 0. Production tidak di-swap atau ditimpa saat drill. Neon Object Storage bucket tidak ikut muncul pada restored branch dan membutuhkan backup/retensi terpisah; saat ini storage_objects=0. |
| P0 | Public Data API / database role isolation | **PASS** | Data API dinonaktifkan pada Production/Development dan branch aktif terkait; PUBLIC/anonymous/authenticated privileges serta default grants dicabut; schema readiness API fail-closed; Neon Auth signup dinonaktifkan pada branch terkait. |
| P1 | Local persistence dan restore validation | **PASS IN AUTOMATED TESTS; BROWSER UAT OPEN** | Dexie transaction/rollback, recovery write, snapshot malformed/partial/duplicate/orphan rejection diuji. |
| P1 | Conflict-safe remote persistence | **PASS IN AUTOMATED TESTS; MULTI-TAB UAT OPEN** | CAS stale-writer rejection dan perlindungan local edits diuji; multi-tab/offline-online belum diuji dalam browser terautentikasi. |
| P1 | New-member intake dengan banyak scan | **IMPLEMENTED + AUTOMATED TESTED; UAT OPEN** | Maks. 20 scan/batch dan 40 MiB turunan; kompresi gambar, PDF preserve, idempotent retry, partial-failure retention. Identitas Umat disimpan lebih dahulu; operasi Umat+semua scan bersifat staged, bukan satu transaksi lintas object-storage. |
| P2 | Document registry/provenance | **PARTIAL** | 784 source registry rows dan evidence OCR telah di Production. Satu mismatch historis SHA/size tetap dikarantina untuk pemeriksaan manual; tidak boleh dianggap VERIFIED. |
| P2 | Private object storage | **PARTIAL — DIRECT PROBE PASS** | Bucket Production private `appmi-source-documents`; probe sintetis 50-byte presigned PUT→GET dengan SHA-256/ukuran cocok, objek probe dihapus. API intake kini memetakan branch Development/Production ke endpoint yang tepat dan fail-closed pada mismatch; aplikasi-credential HEAD/GET dan alur API terautentikasi tetap belum diuji. `storage_objects=0` untuk arsip lama. |
| P2 | Private preview/download dan audit | **IMPLEMENTED; AUTHENTICATED RUNTIME UAT OPEN** | API authorization, signed URL, dan audit paths covered by tests; belum ada sesi browser terautentikasi untuk memverifikasi jalur aplikasi. |
| P2 | Manual review tanpa OCR | **PASS IN DB/API/UI TESTS; BROWSER UAT OPEN** | Approve/reject/needs-confirmation dan audit; tidak ada auto-promotion OCR ke canonical. |
| P2 | OCR workflow | **PASS FOR APPLICATION WORKFLOW** | Human-gated; mass OCR/arsip lama non-blocking sesuai keputusan pemilik. |
| P3 | Workbook 17 sheet / mapping / round-trip | **PASS IN CI** | Manifest, formula/validation/mapping dan structural round-trip diuji. |
| P3 | Full-volume workbook export | **PASS IN CI** | Synthetic Development volume 314 Umat, 95 KK, 2.001 Peristiwa berhasil diekspor ke 17 sheet; LibreOffice structural smoke lulus. |
| P3 | Microsoft Excel desktop visual/pagination | **OPEN** | Belum ada pemeriksaan langsung menggunakan Microsoft Excel desktop. LibreOffice/manifest bukan pengganti pemeriksaan ini. |
| P4/P5 | Authentication, roles, sessions, navigation | **PASS IN AUTOMATED TESTS; LIVE UAT OPEN** | Revocable sessions, rate limiting, cookie/CORS, role API and navigation regressions covered by automated tests; live login and role workflows not yet observed in authenticated browser. |
| P5 | Dependency security | **PASS** | Overrides `glob@14.0.2`, `minimatch@11.0.9`; latest exact implementation CI reports 0 moderate, 0 high, 0 critical; CI policy blocks moderate/high/critical. |
| P6 | Full build/regression | **PASS** | CI 45132325949 on implementation SHA `016d696ed0e1584e78035ad7ec97faa2aa74887d`: TypeScript/build, ESLint, npm audit (0 vulnerabilities), workbook smoke/manifest, 43 files / 256 tests passed. Latest docs-only CI 45113020542 also SUCCESS. |
| P6 | Authenticated browser E2E and final operational acceptance | **OPEN** | Login/role, new-member scan, upload, private preview/download, manual review, offline/online, multi-tab and export have not been exercised end-to-end in an authenticated browser. |

## Remaining acceptance work

1. **P1/P2/P4/P6 — authenticated browser UAT:** complete real login and role workflows, new Umat with multiple scans, retry, upload verification, private preview/download, review actions, offline/online and multi-tab conflict checks. Preview remains protected by Vercel Authentication. No public share/bypass link was created because the application contains personal data.
2. **P2 — application-credential storage verification:** exercise the app's own credential-backed HEAD + GET verification and authenticated API upload path. The direct presigned PUT/GET probe does not close this gate.
3. **P3 — Excel desktop:** open the generated full-volume 17-sheet workbook in Microsoft Excel desktop; inspect print layout/pagination, formulas, tables, dropdowns, named ranges, and representative data sheets.
4. **P6 — integrated E2E and final sign-off:** run the above acceptance scenarios and attach evidence to one exact commit.

## Non-blocking follow-up

- Legacy archive bulk object transfer and mass OCR for KUB 1–4 remain non-blocking, as previously decided.
- The 784-document legacy archive is packaged but not bulk-synced to the private bucket; therefore `storage_objects=0` for that archive.
- One historical SHA/size provenance mismatch remains quarantined for manual review.
- No Production application deployment, merge to `main`, or Git branch creation is included in this phase.

## Recovery evidence

- Pre-consolidation Production clone: `br-red-sea-a1p4l5cf`.
- Post-consolidation Production snapshot: `snap-damp-block-a1iwu3vb`.
- Restored verification branch: `br-cool-mouse-a1do18xa`, state `ready`, restore status `restored`.
- Restored branch matched Production counts: 314 Umat, 95 KK, 2,001 Peristiwa, 784 source documents, 1,052 OCR runs, 1,505 OCR fields, 85 matches, 46 proposals, 24 migration entries; invalid constraints/indexes = 0.
- Restore test used `finalize=false`; it did not replace or modify Production.

## Closure rule

A gate closes only when the evidence listed for that gate exists. “Implemented” and automated tests do not substitute for authenticated browser UAT or Microsoft Excel desktop acceptance. A successful PITR restore branch is evidence of PostgreSQL recovery capability, not Neon Object Storage recovery. Object-storage backup/retention must be managed and tested separately. It also does not replace routine backup monitoring and retention checks.


### Metadata verifikasi terakhir
- Acceptance matrix ini diperbarui pada HEAD `7a06f0762607bca109674533127daf457a9ed0b2`; CI run `45131035293` SUCCESS pada HEAD tersebut (seluruh step job quality sukses).
- Vercel Preview `dpl_AnfSvfj3bf5tL8Sk8K3psdGrdMYN` READY pada HEAD yang sama. Ini hanya Preview, bukan Production deployment.
- Pemeriksaan ulang ACL pada Production, Development, dan restored PITR branch: grants ke PUBLIC/anonymous/authenticated untuk schema, table/view, sequence, function = 0; default ACL untuk role tersebut = 0.
- Neon Production dan Development tetap memiliki 24 migrasi dengan checksum 24/24 identik. PITR restore branch tetap `ready` dan `restored`; tidak ada finalize/swap.


### Production intake branch guard — 23 November 2026
- `api/source-documents-intake.js` no longer hard-codes Development only. It permits only Neon Development `br-billowing-cherry-a11u5dsk` and Neon Production `br-quiet-tooth-a1qh85gb`, and validates the exact corresponding private bucket and branch S3 endpoint before signing uploads or registering objects.
- Unknown branch/database or mismatched bucket/endpoint fails closed with HTTP 503; no upload URL is minted.
- Added two tests: valid Production branch+endpoint accepted for prepare; Production database paired with Development endpoint rejected. Both pass in CI.
- CI [45132325949](https://github.com/saintmi/APPMI/actions/runs/45132325949) on `016d696ed0e1584e78035ad7ec97faa2aa74887d`: 43 test files / 256 tests passed; build, lint, dependency audit, workbook 17-sheet smoke/manifest all SUCCESS. npm audit summary 0 across all severities.
- This is code-path readiness only. Production application deployment and authenticated runtime UAT remain excluded/open.


### Runtime Neon branch identity guard — 23 November 2026
- `api/_lib/db.js` now exports a shared branch identity assertion. On Vercel, missing `EXPECTED_NEON_BRANCH_ID` fails closed; when configured, every guarded request verifies `neon.branch_id` and database `neondb` against the expected branch.
- `api/_lib/auth.js` invokes the guard before database-backed login throttling, session creation, session verification and session revocation. Data endpoints continue to use the schema readiness gate, which also checks branch identity and public grants.
- Vercel Preview branch `develop/production-readiness` has `EXPECTED_NEON_BRANCH_ID=br-billowing-cherry-a11u5dsk`; Vercel Production now has `EXPECTED_NEON_BRANCH_ID=br-quiet-tooth-a1qh85gb`. These are plain branch IDs, not credentials. No Production deployment was triggered.
- Added regression tests for exact branch match, mismatch, and missing Vercel branch configuration. CI [45133225055](https://github.com/saintmi/APPMI/actions/runs/45133225055) on SHA `9ea7ba5d93ad8f64f4d9f501ad8d322a52fea409`: 43 test files / 260 tests passed; npm audit 0 across all severities.
