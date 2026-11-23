# APPMI — P0–P6 Acceptance Matrix

**Branch:** `develop/production-readiness`  
**Latest tested implementation HEAD (23 Nov 2026):** `a314b9e2806617e8dc7a9c68b0f077655a19e9a8`; latest full CI evidence: `45110280670` on this exact SHA  
**Deployment:** Production deployment explicitly excluded; branch CI/Preview only. No Production promotion.  
**Protected scope:** do not merge to `main`; Neon Production database consolidation has been completed under the owner's explicit instruction; any future Production mutation requires a fresh backup and rehearsal.

| Priority | Acceptance gate | Evidence required | Current status |
|---|---|---|---|
| P0 | No request-time DDL; read-only schema gate | Audit all 15 API JS files + runtime schema readiness | **PASS** — no request-time CREATE/ALTER/DROP found |
| P0 | Ordered, checksum-verified migrations | Development migration ledger and checksum equality | **PASS** — Development and Production ledgers are 24/24 and all checksums match; latest migration 0024 |
| P0 | Data integrity | Canonical row counts, duplicate IDs, orphan FK checks | **PASS** — both branches match: 314 Umat, 95 KK, 2,001 Peristiwa, 784 dokumen sumber, 1,052 OCR runs, 1,505 OCR fields, 85 matches, 46 proposals; 0 duplicate IDs/orphans/invalid constraints/indexes |
| P0 | Recovery rehearsal | Clone schema, constraints, routines, sequences, row counts and digests match Development | **PASS — logical restore + Production branch clone** — isolated recovery schema has 29 tables, 8 routines, 5 sequences, 59 indexes, 275 constraints and 11 triggers; all row counts/digests match. Production pre-cutover clone `br-red-sea-a1p4l5cf` retained at parent LSN `0/3E789140` |
| P0 | Provider-level PITR from latest Production state | Neon-supported snapshot/restore test of current Production | **OPEN** — Neon snapshot quota blocks a new snapshot; Production pre-cutover clone exists but is not provider-level PITR |
| P1 | Atomic local persistence | Dexie transaction tests and rollback under browser runtime | **PASS IN AUTOMATED TESTS** — transaction rollback and failed-write recovery pass; real browser/multi-tab UAT remains open |
| P1 | Conflict-safe remote persistence | CAS success/stale writer and no overwrite of later local edits | **PASS IN AUTOMATED TESTS** — CAS rejects stale writers; browser multi-tab UAT remains open |
| P1 | Restore validation | JSON/Git snapshot rejects malformed/partial/duplicate/orphan data | **PASS IN AUTOMATED TESTS** — malformed, partial, duplicate and orphan snapshots rejected |
| P0 | Neon Data API and database role isolation | Public/anonymous/authenticated grants, default ACL, Data API state, Neon Auth signup | **PASS** — Data API disabled on Development/Production and all active data-bearing clones; PUBLIC/anonymous/authenticated privileges and default grants revoked; API schema gate fails closed; Neon Auth signup disabled and localhost rejected |
| P0 | Neon Production consolidation | Schema, migration ledger, canonical data, OCR/document evidence, duplicate/orphan checks | **PASS** — migrations 0001–0024 and 24/24 checksums; Production data equals Development without overwriting canonical records |
| P1 | New-member registration with scan | Petugas dapat membuat umat baru, memindai/mengunggah beberapa dokumen, pratinjau, OCR optional/manual correction, retry dan duplicate-safe | **IMPLEMENTED + AUTOMATED TESTED; UAT OPEN** — multi-scan (maks. 20 file/40 MB turunan per batch), kompresi gambar, PDF preserve, private source registry, deterministic per-document idempotency, partial-failure local retention dan retry; identitas Umat disimpan lebih dahulu, sehingga transaksi lintas seluruh Umat+scan masih staged, bukan satu commit atomik |
| P2 | Document registry/provenance | Category, source SHA, size, OCR confidence, review state round-trip | **PARTIAL** — 784 source registry rows; one historical SHA/size mismatch remains quarantined for manual provenance review; latest Development snapshot has 1,052 OCR runs, 1,505 OCR fields, 85 identity matches and 46 event proposals |
| P2 | Private object storage upload | Private Development bucket, PUT/HEAD/GET read-back SHA-256, then register VERIFIED | **PARTIAL** — Development probe passed; Production bucket `appmi-source-documents` created and 50-byte presigned PUT→GET read-back passed with matching SHA-256 and size; object deleted. Application-credential HEAD and authenticated upload/verify API UAT remain open; legacy archive remains unsynced |
| P2 | Private preview/download | Authenticated review preview, signed short-lived URL, access audit before redirect | **IMPLEMENTED, RUNTIME UAT OPEN** — API path and audit gates are covered by tests; authenticated Vercel Preview API cannot be exercised through current protected session |
| P2 | Manual document review without OCR | Document approve/reject/needs-confirmation with audit; no OCR or canonical mutation required | **PASS IN DB/API/UI TESTS** — review without OCR is supported; canonical promotion remains human-gated; browser UAT remains open |
| P2 | OCR review | Confidence, human review, canonical conflict safety | **PASS FOR APPLICATION WORKFLOW; ARCHIVE OCR NON-BLOCKING** — manual review works without OCR; mass OCR and legacy archive reconciliation remain separate non-blocking work per owner decision |
| P3 | Workbook structural manifest | 17-sheet manifest, formulas, validations, names, tables, drawings | **PASS IN CI** — artifact generated and uploaded |
| P3 | Workbook business mapping | All supported fields/events mapped; unmapped fields explicitly warned | **PASS IN CODE/CI** — 17-sheet mapping and fail-closed regression pass |
| P3 | Round-trip compatibility | 17-sheet XML round-trip and regression | **PASS IN CI** — structural round-trip test passes |
| P3 | Visual workbook acceptance | 17-sheet structure, production-volume data, formulas/tables and desktop Excel inspection | **PASS IN CI FOR FULL DEVELOPMENT VOLUME** — synthetic 314 Umat, 95 KK, 2,001 Peristiwa exports to 17 sheets; LibreOffice structural smoke passes. Excel desktop visual acceptance remains open |
| P4 | Import semantics | Add/enrich/skip, ID remapping, duplicate and unknown-sheet handling | **PASS IN AUTOMATED TESTS** |
| P4 | Navigation | Route round-trip, malformed URI safety, menu registry | **PASS IN AUTOMATED TESTS** |
| P4 | Full UI acceptance | All pages/forms/dialogs, offline/online, accessibility and role flows | **PARTIAL** — automated UI coverage includes new-member multi-scan and manual review; authenticated browser UAT across roles and offline/online transitions remains open |
| P5 | Authentication | Revocable server sessions, persistent rate limiting, cookie/CORS controls | **PASS IN AUTOMATED TESTS; LIVE UAT OPEN** |
| P5 | Dependency security | npm audit and policy gate on same commit | **PASS** — `glob` 14.0.2 and `minimatch` 11.0.9 overrides; npm audit 0 moderate, 0 high, 0 critical; CI now blocks moderate/high/critical findings |
| P5 | Privacy | No public data API access; private object storage; authenticated preview audit | **PASS FOR DB ACCESS CONTROL; PARTIAL STORAGE** — public Data API disabled and public roles revoked; Production private bucket PUT/GET probe passed; application-credential HEAD and authenticated preview/download runtime UAT remain open |
| P6 | Full regression | TypeScript/build, ESLint, dependency gate, workbook manifest, Vitest on same SHA | **PASS** — CI run [45110280670](https://github.com/saintmi/APPMI/actions/runs/45110280670) on `a314b9e2806617e8dc7a9c68b0f077655a19e9a8`; npm audit 0 moderate/high/critical, build, lint, 17-sheet smoke/manifest, and **43 files / 254 tests passed** |
| P6 | Full E2E | Browser workflows across auth, data entry, document review, export and recovery | **OPEN** — component/API regression passes, but authenticated browser E2E against the protected Development Preview has not been performed |
| P6 | Final sign-off | Independent audit, operational UAT and go/no-go | **BLOCKED BY EXTERNAL ACCEPTANCE** — provider-level PITR, authenticated browser UAT, Excel desktop review, and Production private-storage runtime verification remain |

## Closure rule

A priority closes only when every required evidence item is satisfied. “Implemented” is not equivalent to “verified.” A green CI run does not replace real file transfer, authenticated preview, browser UAT, restore validation, or workbook visual inspection.

### Remaining external acceptance blockers

1. **P0 PITR:** Neon snapshot quota currently prevents a new provider snapshot. Production pre-cutover clone is retained and logical restore rehearsal passed, but this is not provider-level PITR. Re-test when Neon snapshot quota allows.
2. **P4/P6 authenticated UAT:** Vercel Preview API endpoints are protected by deployment authentication. The available integration does not expose the session secret; no public share/bypass link was created because the app contains personal data. Login, role, multi-tab, offline/online and end-to-end petugas flows remain to be verified in an authenticated browser.
3. **P3 Excel desktop:** full Development-scale export passes CI and LibreOffice structural checks; Microsoft Excel desktop visual/pagination acceptance remains outstanding.
4. **P2 Production storage runtime:** direct Production presigned PUT→GET probe succeeded with 50-byte size and matching SHA-256, and the probe object was deleted. The application's credential-backed HEAD + GET verification and authenticated upload/preview workflow still need runtime UAT. Do not mark uploaded objects VERIFIED until those checks pass.

Legacy KUB archive object transfer and mass OCR remain non-blocking follow-up work per owner decision. The 784-source artifact is packaged; the old archive has not been bulk-synced to object storage. One historical provenance mismatch remains quarantined for manual review.

No deployment or merge to `main` is part of this acceptance phase. Neon Production remains untouched.

### Latest follow-up — 23 November 2026

- Exact implementation commit `a314b9e2806617e8dc7a9c68b0f077655a19e9a8`, CI run `45110280670`: SUCCESS; 43 test files / 254 tests; npm audit 0 moderate/high/critical.
- Neon Development and Production migration ledgers: 24/24 exact checksum parity. Final row counts match across both branches; duplicate/orphan/invalid constraint/index counts = 0.
- Neon Data API disabled on Production, Development, and active data-bearing clone branches. PUBLIC/anonymous/authenticated grants and default ACLs revoked; Neon Auth signups disabled where configured.
- Production private bucket `appmi-source-documents` created; 50-byte presigned PUT→GET SHA-256 read-back passed and probe object deleted; application-credential HEAD and authenticated API verification remain OPEN.
- Backup clone `br-red-sea-a1p4l5cf` retained. Provider-level PITR remains OPEN due Neon snapshot quota; clone branch is not provider-level PITR.
- Authenticated browser UAT, Excel desktop visual acceptance, and integrated browser E2E remain OPEN. No public Preview bypass, Production app deployment, or merge to `main`.

### Additional acceptance gates — new-member scans and compression

- **Existing and new members:** upload/scan must be available from both an existing member profile and the new-member intake form. New-member intake must save member identity and attached scans with retry/idempotency; failed OCR must never block manual entry.
- **Compression:** image scans are compressed before local/remote persistence, while source and derivative size/hash/MIME/profile are recorded separately. PDF is preserved unless a tested PDF optimization pipeline is introduced. A derivative is accepted only after it can be previewed and all identifying text, photos, signatures, stamps and document numbers remain legible.
- **Review:** new scans default to MENUNGGU; staff must be able to verify/reject/request revision. OCR confidence is informational and never auto-approves a document.
- **Regression:** test camera/file picker, oversized source image, PNG/JPEG/WebP, PDF preservation, compression fallback/failure, corrupted input, OCR unavailable, manual entry, multiple attachments, network/persistence retry, duplicate submission, existing member upload, and no partial/duplicate member records.
- **Current state at 23 Nov implementation HEAD:** New Umat intake supports up to 20 scans/40 MiB compressed per batch, compresses image sources to <=2 MiB derivatives, preserves PDF <=2 MiB, and routes each document through the private source registry with SHA-256 verification, pending review, idempotent retry and partial-failure retention. Existing Umat scan retry also routes through the same registry. The entire Umat+all-scans operation is staged (Umat first, then per-document transactions), not one cross-object atomic transaction. Legacy archive bulk transfer remains non-blocking; storage_objects=0 for that archive.


## Verification addendum — 23 November 2026 (current branch and Development snapshot)

This addendum supersedes older HEAD/test/count statements above where they conflict. It does not close any priority by itself.

### Source and CI
- Repository: `saintmi/APPMI`; working branch remains `develop/production-readiness`.
- Source HEAD: `3342caa03105ccbe05069bc94a04080b11351ac6` (`test(p2): import vitest mocks for image compression probe`).
- GitHub Actions run `45054845106` completed **success** on that exact SHA. Job `quality`: install, TypeScript + production build, ESLint, high/critical dependency gate, representative 17-sheet workbook smoke + manifest artifact, and regression tests all succeeded.
- Vitest: **38 test files passed; 229 tests passed; 0 failed**.
- Dependency audit still reports **4 moderate** vulnerabilities; no low/high/critical finding was reported in this run.
- Vercel status check is failure with `build-rate-limit`. Deployment is excluded from this work and was not attempted as part of this audit; do not interpret this status as a failing application test.
- No open pull request was found. Branch comparison reports the development branch 662 commits ahead and 4 behind `main`; do not merge or rebase automatically.

### Neon Development — read-only verification
- Project: `tiny-band-97639755`; only the designated work branch `appmi-development-2026-11-20` was queried. Production was not queried for writes or modified.
- Canonical counts: 314 Umat, 95 KK, 2,001 Peristiwa; duplicate Umat IDs = 0, duplicate KK IDs = 0, orphan Umat→KK = 0, orphan Peristiwa→Umat = 0.
- Migration ledger: 23 entries, latest `0023_attachment_compression_provenance`. Full file-to-ledger checksum comparison for all 23 migrations remains an explicit P0 verification item.
- Document pipeline: 784 `dokumen_sumber`, 1,052 `dokumen_ocr_runs`, 1,505 `dokumen_ocr_field`, 85 `dokumen_umat_match`, 46 `dokumen_peristiwa_proposal`.
- Pipeline statuses: 499 source records `OCR_DONE`, 196 `LOW_QUALITY`, 66 `DUPLICATE_SOURCE`, 19 `NEEDS_REVIEW`, 4 `CATEGORY_MISMATCH`. OCR run rows: 518 `OCR_DONE`, 467 `LOW_QUALITY`, 67 `DUPLICATE_SOURCE`.
- Review remains human-gated: all 1,505 OCR fields are `PENDING`; identity matches are 50 `NEEDS_CONFIRMATION` and 35 `PENDING`; event proposals include 3 `APPROVED`, 29 `NEEDS_CONFIRMATION`, and 14 `PENDING`. These statuses do not authorize automatic canonical promotion.
- Private bucket `appmi-source-documents` exists, but `storage_objects=0`. Bulk source transfer and verified-object preview remain open.
- One source document has no OCR run; do not infer that all source records have OCR evidence.

### Remaining application blockers
1. P0: full latest-Development PITR/restore evidence and checksum parity for all 23 migrations.
2. P1: browser/multi-tab persistence and conflict UAT; new-member multi-document intake with atomic retry/idempotency.
3. P2: provide the missing GitHub Actions Development DB + Neon Storage credentials through the secret manager, reconcile the one quarantined source mismatch, perform PUT→HEAD length/SHA verification, then test private preview/download and audit trail.
4. P3: current CI proves structural smoke/manifest and synthetic export; full production-volume workbook review and desktop Excel acceptance remain.
5. P4: full browser UAT across roles, offline/online transitions and integrated manual-review workflow.
6. P5: live security/session review, moderate dependency triage, Development restore and E2E.
7. P6: final independent audit, operational guide, recovery runbook and release-candidate acceptance on one SHA.

No deployment, merge to `main`, or mutation of Neon Production is authorized or performed.


### P1 follow-up — 23 November 2026: administrative status propagated into rekap
- Commit `ae672e95fce83286cf7cd86694b3428f53526220` exposes the administrative status overlay to authenticated sessions, preserves limited non-admin reads, and applies effective status in the Umat list and workbook export. Its CI was cancelled because a subsequent commit superseded it; cancelled is not a test result.
- Commit `f7ad57d540a9ace48df649241a3ae848acb87c7d` applies effective administrative status to dashboard and Rekap totals and KUB summaries, and adds a regression asserting administratively Nonaktif Umat are excluded from active totals.
- Full CI run `45088038578` on `f7ad57d540a9ace48df649241a3ae848acb87c7d`: success; build, lint, dependency gate, workbook smoke/manifest and **38 files / 231 tests passed**.
- This closes the source/test portion of administrative status propagation; live role/UAT and Development API runtime verification remain open.


## Verification addendum — 23 November 2026, superseding previous state

### Source and CI
- Implementation HEAD: c6aaba544424c9eaa47e96f2f44a093a70582b95.
- GitHub Actions run 45091865215: **success**. TypeScript/build, ESLint, high/critical dependency gate, workbook smoke/manifest, and Vitest all passed.
- Vitest: **42 test files, 248 tests, 0 failures**.
- Full-volume export regression: 314 Umat, 95 KK, 2,001 Peristiwa; all 17 workbook sheets generated and validated.
- Latest dependency gate: 4 moderate, 0 low/high/critical. vite-plugin-pwa 1.1.0 is not compatible with the project's Vite 8 peer requirement; no unsafe downgrade was applied.

### Neon Development
- Canonical data remains 314 Umat, 95 KK, 2,001 Peristiwa; duplicate IDs and orphan relationships = 0.
- Migration ledger has 23 entries through 0023_attachment_compression_provenance. SHA-256 parity is **23/23**.
- Logical restore rehearsal on existing recovery branch br-broad-union-a1y2u6tt, schema appmi_restore_poc_20261123: 29 tables, 8 routines, 5 sequences, 59 indexes, 275 constraints, 11 triggers; all row counts and table digests match Development. This is not provider-level PITR.
- Private bucket appmi-source-documents passed a synthetic 44-byte presigned PUT → HEAD → GET SHA-256 probe; the probe object was deleted immediately. storage_objects remains 0 for the legacy source archive.

### Application changes and tests
- New Umat multi-scan intake, per-document deterministic idempotency, partial-failure retention/retry, visible post-submit result, and OCR-optional manual review are implemented and covered by UI/API tests.
- Generic private attachment verification now performs GET read-back SHA-256 after HEAD metadata checks.
- Snapshot validation preserves private-storage provenance and permits multi-file local batches under the 225 MiB snapshot binary budget.
- Operator and recovery runbook: docs/APP-MASTER-OPERATIONS-RUNBOOK.md.

### Remaining gates
- Provider-level PITR untuk latest Production state; backup clone branch Production tersedia sebagai salinan pemulihan tambahan.
- Authenticated browser UAT and full E2E (Vercel Preview API is protected; no public bypass link was created).
- Microsoft Excel desktop visual acceptance.
- Resolution or explicit acceptance of the four moderate build-chain advisories.
- Legacy archive object transfer and mass OCR are non-blocking follow-up work and do not gate the new-member intake/manual-review application workflow.

Neon Production database schema/data telah dikonsolidasikan sesuai instruksi pemilik. Tidak ada merge ke main atau deployment aplikasi Production.


## Disposisi acceptance — status manual/provider belum dieksekusi

Tidak ada waiver pemilik yang dapat diasumsikan dari percakapan. Gate yang belum diuji tetap OPEN/BLOCKED sampai ada bukti teknis.

| Gate | Status aktual | Bukti / batasan |
|---|---|---|
| P0 provider-level PITR | **OPEN — PARTIAL BACKUP** | Clone backup branch Production `br-red-sea-a1p4l5cf` dibuat pada 23 Nov 2026 dari parent LSN `0/3E789140` dan restore rehearsal pada child branch lulus. Ini bukan PITR provider-level; snapshot baru tetap ditolak Neon karena batas snapshot tercapai. |
| P3 Excel desktop | **OPEN** | Ekspor 17 sheet, manifest, round-trip, dan full-volume Development lulus otomatis. Microsoft Excel desktop visual/pagination belum diperiksa. |
| P4/P6 authenticated browser UAT/E2E | **OPEN** | Deployment Preview branch terbaru berstatus READY, tetapi login/role/multi-tab/offline-online/upload-preview-download belum diverifikasi melalui sesi browser terautentikasi. |
| P5 dependency | **PARTIAL** | CI policy gate lulus dengan 0 high/critical; 4 moderate tetap ada dan belum seluruhnya diperbaiki. |


### Bukti rehearsal konsolidasi Neon Production — 23 November 2026

- Dibuat clone backup read-only/no-compute dari Production saat ini: `br-red-sea-a1p4l5cf`, parent Production `br-quiet-tooth-a1qh85gb`, parent LSN `0/3E789140`, timestamp `2026-11-23T01:54:05Z`. Clone ini adalah branch copy saat ini, bukan PITR provider-level.
- Rehearsal migrasi dilakukan pada child branch sementara `br-sweet-lab-a1f7vd1w`, bukan Production. Migrasi `0001`–`0023` diterapkan berurutan dan seluruhnya berhasil; ledger berisi 23 checksum. Schema compare dengan Development menunjukkan hanya perbedaan formatting pada body tiga fungsi, tanpa perbedaan semantik yang teridentifikasi.
- Struktur pascamigrasi: 29 tabel, 59 index, 275 constraints, 7 trigger public, 8 function. Core data tetap 314 Umat, 95 KK, 2.001 Peristiwa; duplicate ID = 0, orphan Umat→KK = 0, orphan Peristiwa→Umat = 0.
- Data merge rehearsal ke child branch: 334 dokumen sumber baru, 1.052 OCR runs, 1.321 OCR fields, 52 identity matches, dan 16 event proposals berhasil ditambahkan tanpa konflik unique. Jumlah akhir menjadi sama dengan Development: 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields, 85 matches, 46 proposals.
- Untuk 450 dokumen sumber yang sudah ada di Production, `status_pipeline`, `ocr_method`, dan flag keberadaan `ocr_completed_at` disejajarkan dengan Development pada rehearsal; catatan Production dipertahankan. Satu perbedaan `notes` tetap dipertahankan sebagai nilai Production. Konten field/match/proposal dengan ID yang sama cocok setelah mengabaikan timestamp audit.
- Rehearsal tidak mengubah branch Production. Konsolidasi final masih menunggu penyelesaian gate aplikasi lain dan cutover terkontrol sesuai urutan instruksi pemilik. Snapshot provider-level tetap OPEN karena batas snapshot Neon tercapai.

### Konsolidasi Neon Production — selesai 23 November 2026

Sesuai instruksi pemilik, backend/database Development telah dikonsolidasikan ke Neon Production branch `br-quiet-tooth-a1qh85gb` (database `neondb`). Sebelum mutasi dibuat clone backup branch `br-red-sea-a1p4l5cf` dari Production pada parent LSN `0/3E789140`, timestamp `2026-11-23T01:54:05Z`. Rehearsal penuh telah dilakukan pada child branch dan berhasil.

- Migrasi `0001`–`0023` diterapkan berurutan ke Production; ledger Production 23/23 dan seluruh checksum identik dengan Development.
- Struktur Production: 29 tabel, 59 index, 275 constraints, 7 trigger public, 8 function. Schema compare dengan Development hanya menunjukkan variasi formatting pada empat function body, tanpa perbedaan struktur/semantik yang teridentifikasi.
- Rekonsiliasi data akhir Production = Development: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields, 85 identity matches, 46 event proposals.
- Transfer data menambahkan 334 dokumen sumber, 1.052 OCR runs, 1.321 OCR fields, 52 matches, dan 16 proposals. Untuk 450 dokumen sumber yang sudah ada, metadata pipeline (`status_pipeline`, `ocr_method`, dan keberadaan `ocr_completed_at`) diselaraskan ke Development. Nilai `notes` Production dipertahankan; satu perbedaan notes tetap ada sebagai nilai Production.
- Pemeriksaan isi: Umat/KK/Peristiwa sama dengan Development (timestamp dikecualikan); OCR runs/fields/matches/proposals sama (timestamp audit dikecualikan). Tidak ada ID hilang.
- Integritas: duplicate ID = 0; orphan Umat→KK = 0; orphan Peristiwa→Umat = 0; orphan dokumen/OCR/match/proposal = 0; invalid constraints = 0; invalid indexes = 0.
- `storage_objects=0`: binary arsip lama belum disinkronkan ke private bucket. Ini tetap pekerjaan non-blocking yang sebelumnya diputuskan terpisah; registry metadata dan OCR evidence sudah berada di Production.
- Tidak ada merge ke main atau deployment aplikasi Production. Perubahan ini hanya menyatukan schema dan data backend/database.

PITR provider-level tetap OPEN: clone backup branch adalah salinan point-in-time, bukan bukti PITR provider-level; snapshot baru masih ditolak karena batas snapshot Neon. Gate browser UAT, Excel desktop, dan 4 moderate dependency findings juga tetap OPEN/PARTIAL. Tidak ada waiver atas gate yang belum dieksekusi.


### Gate migrasi Production dan CI final — 23 November 2026

- `scripts/db-migrate.js` kini menggunakan `scripts/migration-target.js`: target Development/Production dipetakan ke branch ID exact. Production ditolak kecuali `ALLOW_PRODUCTION_MIGRATIONS=I_HAVE_VERIFIED_BACKUP_AND_REHEARSAL`; koneksi tetap diverifikasi terhadap `neon.branch_id` dan `neondb`; runner tetap menolak eksekusi otomatis di Vercel.
- Ditambahkan 5 unit tests untuk target valid, target tidak dikenal, branch mismatch, blokir tanpa approval, dan izin dengan approval exact.
- CI pada commit `2a352d22ec460b89a06023e66125624d5d6859e4`, run [45099429533](https://github.com/saintmi/APPMI/actions/runs/45099429533): **SUCCESS**. Install locked dependencies, TypeScript/production build, ESLint, dependency gate, 17-sheet workbook/manifest, dan unit/regression tests seluruhnya lulus.
- Artifact manifest ID `14784956501`, SHA-256 `ddd66e7224f363b04fb8002cc4d4f038646befc89d4c65fdfc56bf7295120214`.
- Vercel check pada commit docs berikutnya gagal karena batas build rate akun (`upgradeToPro=build-rate-limit`), bukan kegagalan build/test CI. Tidak ada deployment Production.
- Runner Production kini memiliki allowlist branch dan env gate eksplisit. Migrasi/data Production telah diterapkan setelah backup clone dan rehearsal lulus; tidak ada deployment aplikasi.


## Catatan revisi 1.17.23 — 23 November 2026 — konsolidasi Neon Production selesai

- Production branch `br-quiet-tooth-a1qh85gb` menerima seluruh migrasi 0001–0023 dan ledger 23/23 checksum cocok dengan Development.
- Data Production kini setara jumlah dan konten dengan Development untuk canonical Umat/KK/Peristiwa serta dokumen/OCR/match/proposal; 334 dokumen sumber dan seluruh child evidence yang hilang berhasil ditambahkan. Pipeline metadata diselaraskan, notes Production dipertahankan.
- Final integrity: 0 duplicate IDs, 0 orphan relationships, 0 invalid constraints/indexes; row counts sama dengan Development.
- Backup clone branch `br-red-sea-a1p4l5cf` dipertahankan. PITR provider-level, browser UAT, Excel desktop, dan 4 moderate dependency findings tetap gate terbuka. Tidak ada deployment aplikasi Production atau merge ke main.


### Bukti security hardening dan dependency closure — 23 November 2026

- Migration `0024_restrict_public_data_api_roles` applied to Development and Production. Ledger both branches 24/24, exact checksum match.
- Neon Data API disabled on Development and Production; also disabled on active rehearsal/recovery/legacy branches that previously had an endpoint. Neon Auth sign-up disabled and localhost disallowed on branches where Neon Auth existed.
- Revoked `PUBLIC`, `anonymous`, and `authenticated` access to public schema/tables/sequences/functions, including default privileges for future objects. Verified current and default grants = 0; owner access still reads canonical data. Neon Auth users on Development and Production = 0.
- `api/_lib/db.js` schema readiness now fails closed if public Data API role grants/default ACL are reintroduced. Added regression test.
- Dependency overrides resolve `glob@14.0.2` and `minimatch@11.0.9`. CI audit summary: 0 info, 0 low, 0 moderate, 0 high, 0 critical. The CI policy now blocks moderate/high/critical vulnerabilities.
- Latest exact implementation CI: run `45110280670`, 43 test files / 254 tests passed; TypeScript/build, ESLint, workbook smoke/manifest, and dependency gate all SUCCESS.
- Neon private object storage bucket `appmi-source-documents` created on Production. Production runtime upload/read-back test remains OPEN because authenticated Vercel runtime access has not been exercised.
