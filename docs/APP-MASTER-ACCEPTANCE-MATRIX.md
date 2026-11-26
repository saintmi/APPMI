# APPMI — P0–P6 Acceptance Matrix

**Tanggal verifikasi:** 26 November 2026  
**Branch kerja:** `main`  
**HEAD repository saat audit ini:** `855a1f450065bcbd5efdbc83d384914c919e29ff` (branch `main`).  
**CI terbaru pada HEAD yang sama:** [45831231975](https://github.com/saintmi/APPMI/actions/runs/45831231975), SUCCESS; Node 24, actions/checkout v7, setup-node v7, upload-artifact v7; TypeScript/Vite build, ESLint, dependency gate (0 vulnerabilities), workbook 17-sheet + manifest, 47 test files / 283 tests PASS.  
**Source aplikasi:** implementasi UX/P2–P6 yang telah diuji sebelumnya; commit terbaru menambahkan `lang: id` pada manifest PWA agar bahasa instalasi selaras dengan aplikasi. Tidak ada branch baru.

## Ringkasan status

| Prioritas | Acceptance gate | Status | Bukti dan batasan |
|---|---|---|---|
| P0 | Migrasi dan schema Production | **PASS — 0001–0025** | Migration 0025 diterapkan transaksional ke Production `br-quiet-tooth-a1qh85gb`; ledger 25 entri, SHA-256 diverifikasi, indeks single-approved-person dihapus, unique relation key tetap ada, fungsi review sembilan argumen. |
| P0 | Rekonsiliasi data Production | **PASS** | Production dan Development: 314 Umat, 95 KK, 2.001 Peristiwa, 784 dokumen sumber, 1.052 OCR runs, 1.505 OCR fields, 85 identity matches, 46 event proposals. Duplicate/orphan/invalid constraints/indexes = 0. |
| P0 | Backup sebelum konsolidasi | **PASS** | Clone pra-konsolidasi `br-red-sea-a1p4l5cf` dipertahankan dari Production pada LSN `0/3E789140`. |
| P0 | Provider-level PITR Production | **PASS — RESTORE VERIFIED** | Snapshot `snap-damp-block-a1iwu3vb` dibuat dari Production pascakonsolidasi. Dipulihkan tanpa finalize ke `br-cool-mouse-a1do18xa`. Branch restore siap; 24 migrasi/checksum dan row counts PostgreSQL cocok dengan Production; invalid constraints/indexes = 0. Production tidak di-swap atau ditimpa. Neon Object Storage memang tidak ikut dipulihkan ke branch PITR (0 objek pada branch restore), tetapi bucket Production memiliki 784 objek private, 208,062,944 byte. Ledger 24/24 dan row counts PostgreSQL Production cocok dengan branch PITR; tidak dilakukan swap karena tidak ada kehilangan data PostgreSQL yang perlu dipulihkan. |
| P0 | Public Data API / database role isolation | **PASS** | Data API dinonaktifkan pada Production/Development dan branch aktif terkait; PUBLIC/anonymous/authenticated privileges serta default grants dicabut; schema readiness API fail-closed; Neon Auth signup dinonaktifkan pada branch terkait. |
| P1 | Local persistence dan restore validation | **PASS IN AUTOMATED TESTS; BROWSER UAT OPEN** | Dexie transaction/rollback, recovery write, snapshot malformed/partial/duplicate/orphan rejection diuji. |
| P1 | Conflict-safe remote persistence | **PASS IN AUTOMATED TESTS; MULTI-TAB UAT OPEN** | CAS stale-writer rejection dan perlindungan local edits diuji; multi-tab/offline-online belum diuji dalam browser terautentikasi. |
| P1 | New-member intake dengan banyak scan | **IMPLEMENTED + AUTOMATED TESTED; UAT OPEN** | Maks. 20 scan/batch dan 40 MiB turunan; kompresi gambar, PDF preserve, idempotent retry, partial-failure retention. Identitas Umat disimpan lebih dahulu; operasi Umat+semua scan bersifat staged, bukan satu transaksi lintas object-storage. |
| P2 | Document registry/provenance | **PASS — STORAGE INVENTORY VERIFIED; APP UAT OPEN** | 784 source registry rows, 784 baris `storage_objects` berstatus VERIFIED, dan 784 objek aktual dalam bucket Production. Tidak ada mismatch/zero-byte/unexpected-prefix pada inventaris bucket saat audit 26 Nov. Uji preview/download melalui sesi aplikasi terautentikasi tetap OPEN. |
| P2 | Private object storage | **OBJECT INVENTORY PASS; AUTHENTICATED APP UAT OPEN** | Bucket Production `appmi-source-documents` tetap private. Audit 26 Nov menemukan 784 objek dengan total 208,062,944 byte (sekitar 198.4 MiB), seluruhnya memakai prefix `source-documents/`, tidak ada objek kosong; DB juga mencatat 784/784 VERIFIED. PITR restore branch tidak membawa bucket (0 objek di branch restore); object storage memerlukan backup/retensi terpisah. Uji login→upload→API HEAD/GET→preview/download melalui browser Production masih OPEN. |
| P2 | Private preview/download dan audit | **IMPLEMENTED + AUTHZ REGRESSION; AUTHENTICATED RUNTIME UAT OPEN** | API authorization, signed URL, audit paths, checksum/read-back tests pass; private-storage signing now rejects non-admin sessions before S3 access. Authenticated app upload/HEAD/GET/preview/download UAT remains open. |
| P2 | Manual review tanpa OCR | **PASS IN DB/API/UI TESTS; BROWSER UAT OPEN** | Approve/reject/needs-confirmation dan audit; tidak ada auto-promotion OCR ke canonical. |
| P2 | OCR workflow | **PASS FOR APPLICATION WORKFLOW** | Human-gated; mass OCR/arsip lama non-blocking sesuai keputusan pemilik. |
| P3 | Workbook 17 sheet / mapping / round-trip | **PASS IN CI** | Manifest, formula/validation/mapping dan structural round-trip diuji. |
| P3 | Full-volume workbook export | **PASS IN CI** | Synthetic Development volume 314 Umat, 95 KK, 2.001 Peristiwa berhasil diekspor ke 17 sheet; LibreOffice structural smoke lulus. |
| P3 | Microsoft Excel desktop visual/pagination | **OPEN** | Belum ada pemeriksaan langsung menggunakan Microsoft Excel desktop. LibreOffice/manifest bukan pengganti pemeriksaan ini. |
| P4/P5 | Authentication, sessions, API authorization, least-privilege DB runtime | **PREDEPLOY SECURITY PASS; POSTDEPLOY UAT OPEN** | Direct Neon connection as `appmi_runtime`: no superuser/BYPASSRLS/CREATE/role/database/replication privileges; DML 29/29 tables; sequence access 5/5; only two API routines executable. Production env keys, expected branch ID, storage endpoint/bucket and `FRONTEND_ORIGIN` match. Production deployment is READY; actual API identity under deployed requests and authenticated workflow still need live UAT. |
| P5 | Dependency security | **PASS** | Overrides `glob@14.0.2`, `minimatch@11.0.9`; latest exact implementation CI reports 0 moderate, 0 high, 0 critical; CI policy blocks moderate/high/critical. |
| P6 | Full build/regression | **PASS — HEAD 43a3d4e; 47 FILES / 283 TESTS** | CI [45827314566](https://github.com/saintmi/APPMI/actions/runs/45827314566) on `43a3d4e7d5bc9147b87f7a1056fc2c3c01d24f5e`: Node 24, TypeScript/build, ESLint, dependency gate, 17-sheet workbook + manifest, 47 files / 283 tests all passed. |
| P6 | Authenticated browser E2E and final operational acceptance | **OPEN** | Login/role, new-member scan, upload, private preview/download, manual review, offline/online, multi-tab and export have not been exercised end-to-end in an authenticated browser. |

## Remaining acceptance work

1. **P1/P2/P4/P6 — authenticated browser UAT:** complete real login and role workflows, new Umat with multiple scans, retry, upload verification, private preview/download, review actions, offline/online and multi-tab conflict checks. Preview remains protected by Vercel Authentication. No public share/bypass link was created because the application contains personal data.
2. **P2 — application-credential storage verification:** exercise the app's own credential-backed HEAD + GET verification and authenticated API upload path. The direct presigned PUT/GET probe does not close this gate.
3. **P3 — Excel desktop:** open the generated full-volume 17-sheet workbook in Microsoft Excel desktop; inspect print layout/pagination, formulas, tables, dropdowns, named ranges, and representative data sheets.
4. **P6 — integrated E2E and final sign-off:** run the above acceptance scenarios and attach evidence to one exact commit.

## Non-blocking follow-up

- Legacy archive bulk object transfer and mass OCR for KUB 1–4 remain non-blocking, as previously decided.
- Arsip 784 dokumen telah disinkronkan ke bucket private Production: 784/784 objek dan metadata VERIFIED, total 208,062,944 byte. OCR massal tetap non-blocking sesuai keputusan pemilik.
- Mismatch historis SHA/size pada `doc_445dad7748395809` telah direkonsiliasi menggunakan file sumber dengan Git blob SHA dan ukuran identik; audit inventaris 26 Nov tidak menemukan objek kosong atau prefix yang menyimpang.
- Tidak ada branch Git baru. Vercel Production deployment `dpl_9sFgA7J5J25sWxQLHv6R4YFfGExU` berstatus READY pada source commit `b9b6676f42cc71cd8490b77562952a6b94cf5718`. Alias `appmi.vercel.app` telah dipetakan ke deployment tersebut dan domain terverifikasi; `FRONTEND_ORIGIN` cocok. Project metadata masih menunjukkan `live=false` meskipun deployment READY/alias terpasang. Runtime logs/errors pada jendela awal pascadeploy tidak menemukan error; belum ada authenticated browser traffic. Build-ignore sementara diaktifkan untuk menahan deployment otomatis saat dokumentasi acceptance diperbarui; akan dipulihkan setelah CI final.

## Recovery evidence

- Pre-consolidation Production clone: `br-red-sea-a1p4l5cf`.
- Post-consolidation Production snapshot: `snap-damp-block-a1iwu3vb`.
- Restored verification branch: `br-cool-mouse-a1do18xa`, state `ready`, restore status `restored`.
- Restored branch matched Production counts: 314 Umat, 95 KK, 2,001 Peristiwa, 784 source documents, 1,052 OCR runs, 1,505 OCR fields, 85 matches, 46 proposals, 24 migration entries; invalid constraints/indexes = 0.
- Restore test used `finalize=false`; it did not replace or modify Production.

## Audit 26 November 2026 — snapshot, object storage, dan migration rehearsal\n\n- Neon project `tiny-band-97639755` hanya memiliki satu snapshot manual: `snap-damp-block-a1iwu3vb` (`APPMI-production-post-consolidation-2026-11-23`, 50,200,576 byte). Snapshot dipertahankan sebagai satu-satunya titik pemulihan manual; tidak ada snapshot lain yang aman dihapus.\n- Production branch `br-quiet-tooth-a1qh85gb`: 784 `dokumen_sumber`, 784 `storage_objects` VERIFIED, 85 match rows, migration ledger 24. Bucket private aktual berisi 784 objek, total 208,062,944 byte.\n- PITR restore branch `br-cool-mouse-a1do18xa`: PostgreSQL row counts/ledger cocok, tetapi Neon Object Storage tidak ikut dipulihkan dan bucket tidak memiliki objek pada branch restore.\n- Migration 0025 berhasil diuji pada branch rehearsal yang telah ada `br-sweet-lab-a1f7vd1w`; fungsi `apply_dokumen_review` memiliki 9 argumen dan unique index single-approved-per-document telah hilang. Production tetap pada migration 0024 dan tidak berubah.\n- CI docs-only `45797575472` SUCCESS; commit audit berikutnya masih menunggu CI.\n\n## Closure rule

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


### Production migration and recovery verification — 26 November 2026
- Production branch `br-quiet-tooth-a1qh85gb` and PITR restore branch `br-cool-mouse-a1do18xa` have identical 24-entry migration ledgers/checksums and canonical/document counts before migration: 314 Umat, 95 KK, 2,001 Peristiwa, 784 source docs, 1,052 OCR runs, 1,505 OCR fields, 85 matches, 46 event proposals. No rollback/swap was performed.
- Migration 0025 applied atomically to Production. Ledger is now 25 entries; checksum `c7850ffbeabb008b2a35524d2845bd4c8d198654ab5093203fae4d8eed54da0c`. Old single-approved-person index absent; relation uniqueness index retained; `apply_dokumen_review` has nine arguments.
- Production storage: 784 VERIFIED metadata rows, 208,062,944 bytes, 784 actual private bucket objects. PITR branch has zero object-storage objects because Neon Object Storage is independent of PostgreSQL PITR.
- Post-migration snapshot creation was rejected with `snapshots limit exceeded`; sole manual snapshot and its verified restore branch retained.


### Deployment Production 26 November 2026
- Ignore Build Step `exit 0` dilepas (`commandForIgnoringBuildStep=null`) setelah migration 0025 diverifikasi.
- Satu deployment Production dibuat dari `main` commit `82805de986c313cf3ceb5fd62c0279bead7b1d3c` (Vercel deployment ID `dpl_2kFp7CuT83gonGMYMceFy4QbhqZX`). Status akhir Vercel `READY`; alias `appmi.vercel.app` disertakan pada deployment.
- Build menjalankan `npm run build`: TypeScript dan Vite build selesai. Build warnings: npm `cache-dir` deprecated/unknown env config, tesseract.js install script warning, dan chunk JS 711.74 kB (>500 kB warning); tidak ada build error.
- Runtime log/error query setelah deployment tidak menemukan log/error. Ini tidak membuktikan alur login/fitur; authenticated browser UAT masih harus dilakukan. Project metadata `live:false` tetap perlu diverifikasi dari sisi domain/alias meski deployment state READY.


## Staff UX and RLS acceptance addendum — 26 November 2026

The staff UX/security baseline is tracked in [APP-MASTER-STAFF-UX-RLS-PLAN.md](./APP-MASTER-STAFF-UX-RLS-PLAN.md). This is a newly verified blocker, not a PASS:

| Gate | Status | Evidence |
|---|---|---|
| Individual staff identity | BLOCKER | Login still uses one APP_USERNAME/APP_PASSWORD environment pair. |
| Role/permission enforcement | BLOCKER | JWT role is hard-coded to admin; document APIs are admin-only. |
| Production RLS | NOT ENABLED | Catalog audit: 29/29 public tables RLS disabled; zero policies. |
| Runtime non-owner DB role | BLOCKER | Tables owned by neondb_owner; this role has BYPASSRLS. |
| Staff scope isolation | NOT TESTED | No positive/negative cross-KUB or cross-assignment tests. |
| Role-aware UX | OPEN | Existing operational screens exist; per-user task queue and capability-aware UI are not established. |
| Multi-role authenticated E2E | OPEN | No authenticated browser evidence for operator/reviewer/auditor. |

**Safety gate:** do not turn on RLS across Production while the runtime still uses owner/BYPASSRLS credentials. First build and test non-owner runtime authorization and trusted transaction-scoped actor context. Public ACL closure and branch identity checks remain valuable controls, but they do not prove staff row isolation.


## Scope clarification — single operator (26 November 2026)

Pemilik aplikasi memastikan hanya ada satu petugas saat ini. Dengan demikian, multi-user accounts, role matrix, assignment, approval antarpetugas, dan per-user row isolation dinyatakan **OUT OF SCOPE**, bukan blocker. Acceptance difokuskan pada satu akun operasional yang aman, session lifecycle, API authorization/direct-access tests, private document access, database least privilege, audit integrity, backup/restore, dan workflow E2E. RLS dievaluasi selektif sebagai defense-in-depth, bukan syarat otomatis. Lihat `docs/APP-MASTER-STAFF-UX-RLS-PLAN.md`.


## Addendum UX petugas tunggal multi-tasking — 26 November 2026

Dokumen ini tetap menjadi referensi historis untuk keputusan dan acceptance sebelumnya. Untuk pekerjaan UX/frontend mulai revisi ini, gunakan `docs/APP-MASTER-STAFF-UX-RLS-PLAN.md` sebagai spesifikasi UX terkini. Keputusan final: satu petugas dengan banyak pekerjaan aktif; tidak ada akun/role/assignment/approval berjenjang antarpetugas.

- UX-1 dimulai dengan Pusat Kendali task-first. Antrean harus berasal dari penanda aktif dan ringkasan API, bukan task atau assignment fiktif.
- UX-2 menguji deep link, tab baru, draft recovery, unsaved-change warning, upload/OCR progress, dan CAS multi-tab.
- UX-3 menguji workflow Umat→scan→review→KK/Peristiwa→audit→ekspor.
- UX-4 menguji responsif, keyboard, fokus, label, empty/loading/error states.
- UX-5 menjalankan full regression dan security backtest.
- Tidak ada perubahan Neon Production, migrasi database, atau deployment sebagai bagian dari revisi UX awal.


## UX-2 through UX-5 implementation verification — 26 November 2026

Current implementation commit on `main`: `3ab06811d0a7c0236c58fc9f14f5339ceb13489a`.

| Area | Implemented / verified | Remaining limitation |
|---|---|---|
| UX-2 context | Document workspace has stable deep link `#/document-center/:documentId`; open in new tab; Document Center query/status/page restored per browser tab; beforeunload warning while global state is dirty/saving | Local unsaved form drafts before commit are not persisted/recovered across route changes |
| UX-3 workflow | Existing Umat multi-scan intake, partial failure retention/retry path, document workspace person/family links, OCR review, canonical review flow retained; new-tab workspaces support parallel work | Authenticated end-to-end workflow on real browser remains unverified without a deployment |
| UX-4 responsive/accessibility | Search combobox/listbox semantics, keyboard selection, no-result state; nav active state uses aria-current; reduced-motion and narrow viewport refinements | Manual screen reader, keyboard-only, and physical mobile/tablet viewport audit remains open |
| UX-5 regression/security | GitHub Actions run 45812230773 SUCCESS: TypeScript/Vite build, ESLint, dependency vulnerability gate, 17-sheet workbook export + manifest, 46 test files / 279 tests | Authenticated browser UAT and real deployment runtime smoke test intentionally deferred |

**Deployment instruction:** no Vercel deployment was performed for these changes. Neon Production schema/data were not modified. Automated CI does not substitute for authenticated browser UAT. Form-local draft recovery is not claimed complete.


## UX-6 through UX-8 and P2–P6 follow-up — 26 November 2026

- Source implementation HEAD before this documentation update: `7c87ebd7a298e2568d52bc8ca6f34110fa76086a`.
- CI [45819812381](https://github.com/saintmi/APPMI/actions/runs/45819812381) SUCCESS: TypeScript/Vite build, ESLint, dependency gate, representative 17-sheet workbook/manifest, 47 test files / 283 tests.
- UX-6 implemented: Dexie v2 `formDrafts` store, local-only draft save/restore for Umat intake and compressed scans, Umat edit, KK create/edit, Peristiwa and conditional options, and Import workbook/parsed sheets/mappings/mode. Drafts do not enter canonical snapshots or Neon sync. Success clears draft; failed save/import retains it.
- UX-7 automated UI/build/lint checks pass; manual screen-reader, keyboard-only, and physical mobile/tablet audit remains OPEN.
- UX-8 authenticated browser UAT remains OPEN; no Vercel deployment was performed.
- P2: Production read-only check reconfirmed 784 source documents, 784 VERIFIED private storage objects, 85 person links, and 25 migration ledger entries. Storage signer now explicitly requires admin capability; direct authenticated runtime storage UAT remains OPEN.
- P3: 17-sheet workbook generation/manifest PASS in CI; Microsoft Excel desktop visual/pagination inspection OPEN.
- P4: PostgreSQL PITR restore evidence remains valid; Neon Object Storage is separate from PostgreSQL PITR, so independent object-storage backup/restore rehearsal OPEN.
- P5: authentication/session/CORS/API authorization automated tests pass. Production database connection still uses `neondb_owner` with BYPASSRLS; least-privilege runtime role remains OPEN. No blanket RLS enablement was attempted.
- P6: automated regression PASS; integrated authenticated E2E and final operational sign-off OPEN.
- No Neon Production writes/schema changes, no new branches, and no Vercel deployment in this work.


## Final audit checkpoint — 26 November 2026, 20:37 UTC+08

**Repository:** `main`, source HEAD at checkpoint `18045d204ec30bb0c443ab41b19c5f8d97700b85`.  
**CI:** [45820339023](https://github.com/saintmi/APPMI/actions/runs/45820339023) — SUCCESS on that exact HEAD. All quality job steps completed, including TypeScript/Vite build, ESLint, dependency gate, 17-sheet workbook/manifest, and unit/regression tests. The immediately preceding implementation run [45819812381](https://github.com/saintmi/APPMI/actions/runs/45819812381) recorded 47 test files / 283 tests PASS.

### Current read-only Production verification

- Neon project `tiny-band-97639755` (APPMI), default Production branch `br-quiet-tooth-a1qh85gb`, database `neondb`; branch state `ready`.
- Canonical counts rechecked: 314 Umat, 95 KK, 2,001 Peristiwa, 784 `dokumen_sumber`, 784 `storage_objects` rows with `VERIFIED`, and 25 migration ledger entries.
- Private bucket `appmi-source-documents`: 784 actual objects, total 208,062,944 bytes; zero zero-byte objects; every key uses `source-documents/`. Bucket access level is `private`.
- Snapshot inventory: exactly one manual snapshot remains, `snap-damp-block-a1iwu3vb` (`APPMI-production-post-consolidation-2026-11-23`). No additional snapshot or destructive cleanup was attempted.
- Historical state at this 20:37 checkpoint: runtime DB identity was `neondb_owner` with elevated role flags. This was remediated afterward; see the P5 remediation follow-up below. Do not use this historical row as the current runtime configuration.
- Public table grants to `PUBLIC`, `anonymous`, and `authenticated` remain zero. RLS is disabled on all 29 public tables. This is not treated as an automatic failure by itself under the single-operator design; do not enable blanket RLS while runtime remains owner/BYPASSRLS.
- No Production SQL writes, schema changes, object writes/deletes, or role changes were made during this checkpoint.

### Remaining gates — still OPEN

| Gate | Checkpoint result | Why it cannot be closed by this evidence |
|---|---|---|
| UX-7 manual accessibility/device | OPEN | No physical keyboard-only walkthrough, screen-reader session, or phone/tablet inspection was executed. |
| UX-8 authenticated workflow | OPEN | No authenticated staff browser session was available for end-to-end execution. |
| P2 authenticated storage runtime | OPEN | Object inventory is verified, but application-session upload, HEAD/GET, preview and download were not exercised. |
| P3 Excel desktop | OPEN | CI workbook/manifest does not prove visual layout, formulas, print pagination and dropdown behavior in Microsoft Excel desktop. |
| P4 object-storage backup/restore | OPEN | PostgreSQL PITR does not back up Neon Object Storage. Only one manual DB snapshot exists; no independent external object backup destination or restore rehearsal is evidenced. |
| P5 least-privilege runtime | OPEN | Production still connects as `neondb_owner`. Switching credentials requires coordinated runtime/migration-path review and a controlled deployment; no speculative role or credential change was made. |
| P6 final operational acceptance | OPEN | Authenticated E2E and the manual gates above remain outstanding. |

### Vercel deployment state at checkpoint

- Project `appmi`: `live=false`.
- Latest Production deployment record: `dpl_2rUJpgbBs5KDSoussCNUPr9eD5rk`, state `CANCELED`; other recent Production attempts were also canceled.
- Domain `appmi.vercel.app` is registered and verified, but project metadata does not establish a live deployment behind it.
- No deployment, promotion, alias change, or environment-variable mutation was performed during this checkpoint.

**Release decision:** NOT READY for final Production acceptance. The code/CI and database/object inventory evidence are strong, but the remaining gates are real operational requirements, not documentation tasks. Keep Production data intact and do not claim 100% completion until each open gate has direct evidence.



### P5 remediation follow-up — least-privilege runtime configured, 26 November 2026

A controlled database-role remediation was completed after the 20:37 audit checkpoint:

- Created Neon role `appmi_runtime` on the existing Production branch `br-quiet-tooth-a1qh85gb`, scoped to database `neondb` and schema `public`, with `read_write` access. No Neon branch was created.
- Verified direct connection as `appmi_runtime`: role is not superuser, cannot create roles or databases, cannot replicate, has no `BYPASSRLS`, is not a member of `neondb_owner`, and has schema USAGE but not CREATE.
- Verified access needed by the current API: DML privileges across all 29 public tables, required sequence privileges, and EXECUTE on the two API-invoked routines only: `apply_dokumen_review(...)` and `apply_umat_admin_status(...)`. All privilege checks returned zero missing permissions.
- Updated only the Vercel Production `DATABASE_URL` environment variable to the new role's connection string, stored as a sensitive secret. Preview credentials were not changed. The connection string/password is intentionally not recorded in Git.
- Confirmed `api/migrate.js` is disabled (HTTP 410) and production migrations remain a separate, explicit local operation through `scripts/db-migrate.js`; the runtime credential does not need DDL privileges.
- No application deployment was performed. The latest Vercel Production deployment attempt for checkpoint commit `504dc908e2fd4803c792fc9ce21ac02fa3f3346e` is `CANCELED`; project metadata remains `live=false`.

**P5 status:** least-privilege database role and Production environment configuration **PASS — PREDEPLOY VERIFIED**. Actual deployed-runtime connection, authenticated API regression, and login/storage workflow UAT remain **OPEN** until a controlled deployment is authorized after the other acceptance gates pass. Do not revert `DATABASE_URL` to `neondb_owner`.


## Final verification update — 26 November 2026, 20:55 UTC+08

- Current repository HEAD: `ff324928be84ec651395ca36995db2cc380b9568`, branch `main`.
- GitHub Actions [45825110260](https://github.com/saintmi/APPMI/actions/runs/45825110260) completed SUCCESS on that exact HEAD. All quality steps passed: TypeScript/Vite build, ESLint, dependency vulnerability gate, 17-sheet workbook generation, workbook manifest, and 47 test files / 283 tests.
- Latest source implementation covered by the full 283-test regression is `7c87ebd7a298e2568d52bc8ca6f34110fa76086a`. Commit `2626dc8` updates the security/acceptance documentation after the least-privilege remediation.
- P5 direct runtime-role verification on Neon Production: connected as `appmi_runtime`; `rolsuper=false`, `rolbypassrls=false`, `rolcreaterole=false`, `rolcreatedb=false`, `rolreplication=false`; `public` USAGE true / CREATE false; DML privileges 29/29 tables; sequence privileges 5/5; database CONNECT true / CREATE false; EXECUTE true only for `apply_dokumen_review` and `apply_umat_admin_status` among public routines (all other custom public routines false; PUBLIC EXECUTE false). Read-only count query returned 314 Umat, 95 KK, 2,001 Peristiwa, 784 `dokumen_sumber`, 784 `storage_objects`, and 25 `schema_migrations`. Do not revert runtime to `neondb_owner`.
- Vercel: project metadata `live=false`; latest Production attempt is CANCELED. Last READY Production deployment `dpl_2kFp7CuT83gonGMYMceFy4QbhqZX` serves source commit `82805de986c313ef83501fe35c0279bead7b1d3c`, which predates UX-6/P5 changes. Do not claim current `main` is deployed.
- Remaining release gates are unchanged and OPEN: authenticated browser UAT (including storage API HEAD/GET, private preview/download, OCR/manual review, offline/online and multi-tab); manual accessibility/device audit; Microsoft Excel desktop visual/pagination check; independent object-storage backup/restore rehearsal; deployed-runtime identity and API smoke; final operational sign-off.
- No new Git branch, no Production data/schema write, no object-storage mutation, and no Production deployment were performed in this verification update.

**Release decision: NOT YET FINAL.** Automated source quality is green, but manual and deployed-runtime gates are operational evidence requirements and cannot be truthfully marked PASS from CI alone.


## Finalization checkpoint — 26 November 2026, 21:20 UTC+08

### Repository and CI
- Canonical branch: `main`; no new branch was created. Latest source HEAD at this checkpoint: `43a3d4e7d5bc9147b87f7a1056fc2c3c01d24f5e`.
- CI [45827314566](https://github.com/saintmi/APPMI/actions/runs/45827314566) SUCCESS on that exact SHA: 47 test files / 283 tests PASS; TypeScript/Vite build, ESLint, dependency audit gate, 17-sheet workbook smoke and manifest PASS.
- CI now uses Node 24 (matching Vercel project Node 24.x), actions/checkout@v7, setup-node@v7, upload-artifact@v7. The previous Node 20 deprecation warning is gone. The quality workflow is scoped to `main`.

### Neon Production and private source storage
- Neon project `tiny-band-97639755`, branch `br-quiet-tooth-a1qh85gb`, database `neondb`; migration ledger 25.
- Direct role test as `appmi_runtime`: `rolsuper=false`, `rolbypassrls=false`, `rolcreaterole=false`, `rolcreatedb=false`, `rolreplication=false`; schema USAGE true / CREATE false; DML 29/29 tables; sequences 5/5; database CONNECT true / CREATE false; EXECUTE allowed only for `apply_dokumen_review` and `apply_umat_admin_status` among public routines.
- Read-only row counts: 314 Umat, 95 KK, 2,001 Peristiwa, 784 `dokumen_sumber`, 784 `storage_objects`, 25 migration entries.
- Bucket `appmi-source-documents` is private; 784 actual objects, 208,062,944 bytes, zero zero-byte objects, all under `source-documents/`. Database metadata reports 784/784 VERIFIED. Storage Production env keys match the deployed API contract: `AWS_BUCKET`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`; endpoint is the Production branch endpoint. `RUN_SOURCE_STORAGE_SYNC=false` prevents build-time re-upload; `MIGRATION_TARGET=production` and expected branch ID are exact.
- No Production data, schema, object, or migration changes were made in this finalization audit.

### Vercel readiness
- Project `appmi`, Node `24.x`; Production environment has database/auth/storage variables configured. Secret values were not read into this audit or written to Git.
- Domain `appmi.vercel.app` is attached and verified; Production `FRONTEND_ORIGIN` matches.
- Previous CANCELED deployment points to Vercel ignored-build-step documentation. Project setting `commandForIgnoringBuildStep` has now been set to `null` so the next Production build is not skipped. Project remains `live=false` until a new deployment reaches READY and aliases resolve.

### Remaining acceptance boundaries
- Authenticated browser UAT must be performed after the controlled Production deployment: login/session, new Umat with multiple scans, retry, private upload/HEAD/GET/preview/download, manual document review, export, offline/online and multi-tab.
- Manual keyboard/screen-reader and physical phone/tablet audit remains required.
- Microsoft Excel desktop visual/pagination check remains required; CI and LibreOffice structural checks are not represented as Excel desktop acceptance.
- Neon PostgreSQL PITR is verified, but it does not include Neon Object Storage. An independent off-provider object-storage backup and restore rehearsal is still not evidenced. Do not label this gate PASS merely from the 784/784 inventory or PostgreSQL snapshot.

**Release posture:** source implementation and automated regression are READY; Vercel Production deployment `dpl_9sFgA7J5J25sWxQLHv6R4YFfGExU` is READY. Full operational acceptance remains OPEN until authenticated UAT, manual accessibility/Excel review, and independent object-storage backup/restore evidence are completed.


## Post-deployment checkpoint — 26 November 2026

- Vercel Production deployment `dpl_9sFgA7J5J25sWxQLHv6R4YFfGExU` is `READY`, built from `main` commit `b9b6676f42cc71cd8490b77562952a6b94cf5718`. Alias `appmi.vercel.app` resolves to that deployment in Vercel alias metadata.
- The app source in that deployment is the same source implementation covered by CI [45827314566](https://github.com/saintmi/APPMI/actions/runs/45827314566) on `43a3d4e7d5bc9147b87f7a1056fc2c3c01d24f5e`; intervening commits only update acceptance/runbook/UX documentation.
- Build completed TypeScript/Vite and PWA generation. Non-blocking warning: main JavaScript chunk 721.67 kB (gzip 210.51 kB), above 500 kB warning threshold. npm also reports a non-blocking `cache-dir` config warning and tesseract.js postinstall allowlist warning.
- Vercel runtime error query for the deployment's initial 15-minute window returned no errors; no authenticated browser traffic was observed in that window. Project metadata continues to show `live=false` even though the deployment is READY and alias is assigned; therefore this is deployment evidence, not end-to-end user acceptance.
- Temporary ignored-build-step guard is in place while this documentation-only acceptance update is committed. It will be reset to automatic build behavior after the final documentation CI completes.

**Remaining gates:** authenticated Production workflow UAT; keyboard/screen-reader/physical-device audit; Microsoft Excel desktop visual/pagination inspection; independent off-provider object-storage backup and restore rehearsal. No data/schema/object mutation was performed.


## Finalization and deployment checkpoint — 26 November 2026, 21:40 UTC+08

### Source and automated acceptance
- Canonical branch `main`; latest HEAD `855a1f450065bcbd5efdbc83d384914c919e29ff`.
- CI [45831231975](https://github.com/saintmi/APPMI/actions/runs/45831231975) SUCCESS on that exact HEAD: 47 test files / 283 tests PASS; TypeScript/Vite build, ESLint, dependency vulnerability gate (0 total), 17-sheet workbook smoke and manifest artifact all PASS.
- Node 24 and current GitHub Actions v7 are used. CI is scoped to `main`.
- PWA manifest language was corrected to `id`. This last small commit is not yet in the current Vercel Production build.

### Neon Production
- Production remains Neon project `tiny-band-97639755`, branch `br-quiet-tooth-a1qh85gb`, database `neondb`.
- Direct connection as `appmi_runtime` confirms no superuser, BYPASSRLS, role/database creation, replication or schema CREATE privileges; DML on 29/29 tables, sequence access 5/5, database CONNECT only, and EXECUTE limited to the two approved API routines.
- Read-only inventory: 314 Umat, 95 KK, 2,001 Peristiwa, 784 dokumen sumber, 784 storage metadata rows, 25 migration entries.
- Private bucket `appmi-source-documents`: 784 objects / 208,062,944 bytes; database metadata reports 784/784 VERIFIED. Production storage variables match API contract; `RUN_SOURCE_STORAGE_SYNC=false`. No Production data, schema, migration, or object changes were made in this finalization.

### Vercel Production deployment
- Deployment `dpl_DE3uhky2uEpbZYaJzBcU51jW7CT5` reached `READY` from `main` commit `3bb88e7da671a6620e8151a16d6360eead66e2b4`.
- Vercel alias metadata confirms `appmi.vercel.app` points to this deployment. HTTP checks: app root 200; JavaScript bundle 200; PWA manifest 200; login/intake API GET checks return the expected 405 method response. No runtime errors were returned in the checked window.
- Vercel API refused the next deployment of the latest `855a1f4` commit with HTTP 402 `api-deployments-free-per-day` and `retryAfter=86400`. The already deployed `3bb88e7` build is healthy; it differs from latest source only by the Indonesian PWA manifest language correction. No billing or team plan settings were changed.
- Project metadata still reports `live=false` despite the READY Production deployment, verified alias assignment, and successful HTTP 200 domain response. Keep this discrepancy visible rather than masking it.

### Remaining operational acceptance — not represented as PASS
1. Authenticated browser UAT for login/session, new Umat multi-scan, retry, private upload, app-credential HEAD/GET checksum verification, preview/download, manual review, export, offline/online and multi-tab.
2. Manual keyboard-only, screen-reader, mobile and tablet accessibility/device audit.
3. Microsoft Excel desktop visual and print-pagination check.
4. Independent off-provider backup and restore rehearsal for Neon Object Storage. PostgreSQL PITR does not cover the 784 private objects; the provider tools available in this session can inventory and presign objects but do not provide an independent bucket backup/restore workflow.
5. Runtime DB identity smoke under actual authenticated requests. Direct role verification and environment configuration pass, but the protected unauthenticated endpoint could not be used to assert the identity of an authenticated request.

**Release decision:** automated code acceptance PASS; current Production deployment READY; full operational acceptance remains OPEN. Do not state that all manual UAT and independent object-storage recovery are complete without evidence. Next deployment of HEAD `855a1f4` must wait for Vercel's reported 24-hour deployment quota cooldown or an authorized deployment path that does not bypass the same account limit.
