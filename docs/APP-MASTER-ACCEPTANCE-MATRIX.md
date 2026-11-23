# APPMI — P0–P6 Acceptance Matrix

**Branch:** `develop/production-readiness`  
**Latest source HEAD (audit 23 Nov 2026):** `f7ad57d540a9ace48df649241a3ae848acb87c7d`; latest full CI evidence: `45088038578` on this exact SHA  
**Deployment:** explicitly excluded; Vercel deployment quota remains protected.  
**Protected scope:** do not merge to `main`; do not mutate Neon Production.

| Priority | Acceptance gate | Evidence required | Current status |
|---|---|---|---|
| P0 | No request-time DDL; read-only schema gate | Audit all 15 API JS files + runtime schema readiness | **PASS** — no request-time CREATE/ALTER/DROP found |
| P0 | Ordered, checksum-verified migrations | Development migration ledger and checksum equality | **PARTIAL** — Development ledger now contains 0001–0023; full checksum parity across all 23 files must be rechecked against current branch |
| P0 | Data integrity | Canonical row counts, duplicate IDs, orphan FK checks | **PASS** — 314 Umat, 95 KK, 2,001 Peristiwa; 0 duplicate IDs and 0 orphan FKs |
| P0 | Recovery rehearsal | Clone row counts and ordered row digests match Development | **PASS** — 9 tables match exactly on isolated recovery clone |
| P0 | Full point-in-time restore from latest Development state | Restored latest snapshot includes core + OCR schema and matching row digests | **OPEN** — Neon refuses manual snapshot creation on this non-root branch; existing root snapshot predates OCR schema |
| P1 | Atomic local persistence | Dexie transaction tests and rollback under browser runtime | **PARTIAL** — automated transaction rollback tests pass; real browser/multi-tab UAT open |
| P1 | Conflict-safe remote persistence | CAS success/stale writer and no overwrite of later local edits | **PARTIAL** — PostgreSQL clone CAS evidence exists; browser multi-tab UAT open |
| P1 | Restore validation | JSON/Git snapshot rejects malformed/partial/duplicate/orphan data | **IMPLEMENTED** — retain final CI and browser restore evidence |
| P1 | New-member registration with scan | Petugas dapat membuat umat baru, memindai/mengunggah beberapa dokumen, pratinjau, OCR optional/manual correction, persistensi atomic/retry, duplicate-safe | **PARTIAL** — form Umat baru sudah menerima satu scan opsional, mengompres gambar (maks. 100 MB sumber → 2 MB turunan), menyimpan metadata hash asli/turunan dan status MENUNGGU ke snapshot; unggahan multi-dokumen ke object storage dan retry/idempotensi intake belum teruji end-to-end |
| P2 | Document registry/provenance | Category, source SHA, size, OCR confidence, review state round-trip | **PARTIAL** — 784 source registry rows; one historical SHA/size mismatch remains quarantined for manual provenance review; latest Development snapshot has 1,052 OCR runs, 1,505 OCR fields, 85 identity matches and 46 event proposals |
| P2 | Private object storage upload | Upload source bytes to private Development bucket, HEAD size + SHA-256 verification, then register VERIFIED | **BLOCKED** — workflow added; GitHub Actions DB/S3 secrets are absent, so upload step was not run |
| P2 | Private preview/download | Authenticated review preview, signed short-lived URL, access audit before redirect | **IMPLEMENTED, RUNTIME UNVERIFIED** — API path and audit gates exist; no VERIFIED objects to exercise |
| P2 | Manual document review without OCR | Document approve/reject/needs-confirmation with audit; no OCR or canonical mutation required | **PASS AT DB/API LEVEL** — rollback-only Neon function probe passed; API test passed; UI controls added |
| P2 | OCR review | Confidence, human review, canonical conflict safety | **PARTIAL** — API and review flow tests pass; OCR extraction and manual review of all source files remain separate work |
| P3 | Workbook structural manifest | 17-sheet manifest, formulas, validations, names, tables, drawings | **PASS IN CI** — artifact generated and uploaded |
| P3 | Workbook business mapping | All supported fields/events mapped; unmapped fields explicitly warned | **PASS IN CODE/CI** — 17-sheet mapping and fail-closed regression pass |
| P3 | Round-trip compatibility | 17-sheet XML round-trip and regression | **PASS IN CI** — structural round-trip test passes |
| P3 | Visual workbook acceptance | Open generated export in LibreOffice; inspect sheet/table/formula round-trip and compare print pagination with source template | **PASS — basic smoke** — generated synthetic XLSX opens and round-trips in LibreOffice; 17 sheets, 13 tables, formulas preserved. 81-page print behavior matches original template, including inherited blank/overlap pages. Excel desktop and full production-volume data remain follow-up checks |
| P4 | Import semantics | Add/enrich/skip, ID remapping, duplicate and unknown-sheet handling | **PASS IN AUTOMATED TESTS** |
| P4 | Navigation | Route round-trip, malformed URI safety, menu registry | **PASS IN AUTOMATED TESTS** |
| P4 | Full UI acceptance | All pages/forms/dialogs, offline/online, accessibility and role flows | **OPEN** — browser UAT not performed; current app authorization model remains admin-focused |
| P5 | Authentication | Revocable server sessions, persistent rate limiting, cookie/CORS controls | **PASS IN AUTOMATED TESTS; LIVE UAT OPEN** |
| P5 | Dependency security | No high/critical npm audit findings; low/moderate triage | **PARTIAL** — remediation reduced 14 advisories (1 low, 13 moderate) to 4 moderate, 0 low/high/critical; remaining 4 moderate require planned major upgrade or accepted risk review |
| P5 | Privacy | No new raw personal fixtures; hashed IP in auth metadata; private object bucket | **PARTIAL** — private bucket verified; upload/preview access logs not yet exercised |
| P6 | Full regression | TypeScript/build, ESLint, dependency gate, workbook manifest, Vitest on same SHA | **PASS ON CURRENT HEAD** — CI run 45054845106 on `3342caa03105ccbe05069bc94a04080b11351ac6`; build, ESLint, high/critical dependency gate, 17-sheet workbook smoke/manifest and Vitest all pass; 38 files, 231/231 tests |
| P6 | Full E2E | Browser workflows across auth, data entry, document review, export and recovery | **OPEN** — no browser E2E against an executable Development runtime |
| P6 | Final sign-off | Independent audit, operational UAT and go/no-go | **BLOCKED** — P0 PITR, P2 storage/preview, P3 visual check, P4 UAT and P5 live security evidence remain open |

## Closure rule

A priority closes only when every required evidence item is satisfied. “Implemented” is not equivalent to “verified.” A green CI run does not replace real file transfer, authenticated preview, browser UAT, restore validation, or workbook visual inspection.

### Immediate blockers to close

1. Add GitHub Actions secrets `APPMI_DEV_DATABASE_URL`, `NEON_STORAGE_ACCESS_KEY_ID`, and `NEON_STORAGE_SECRET_ACCESS_KEY` (or the workflow's documented fallback names). The DB URL must resolve to the pinned Development branch; the script rejects any other branch.
2. Reconcile the single source file whose Git blob SHA and registered size differ. Do not overwrite the registry hash or upload it as VERIFIED until the source has been checked.
3. Run `Sync APPMI source documents to private Neon storage`; require all matching files to pass PUT → HEAD Content-Length/SHA-256 → VERIFIED registration.
4. Verify preview/download and audit trail using a real VERIFIED Development object; then run manual document review without OCR in the browser.
5. Complete latest-Development PITR, Excel/LibreOffice visual smoke test, browser UAT, E2E and low/moderate dependency triage.

No deployment or merge to `main` is part of this acceptance phase. Neon Production remains untouched.

### Latest follow-up
- Lockfile remediation was followed by subsequent P2 fixes and tests; latest verified full quality run is `45088038578` on exact source HEAD `f7ad57d540a9ace48df649241a3ae848acb87c7d`; 38 test files / 231 tests passed.
- Neon snapshot scheduling is unavailable for this project (`backup schedule creation is not enabled for this project`); no daily schedule was configured.
### Additional acceptance gates — new-member scans and compression

- **Existing and new members:** upload/scan must be available from both an existing member profile and the new-member intake form. New-member intake must save member identity and attached scans with retry/idempotency; failed OCR must never block manual entry.
- **Compression:** image scans are compressed before local/remote persistence, while source and derivative size/hash/MIME/profile are recorded separately. PDF is preserved unless a tested PDF optimization pipeline is introduced. A derivative is accepted only after it can be previewed and all identifying text, photos, signatures, stamps and document numbers remain legible.
- **Review:** new scans default to MENUNGGU; staff must be able to verify/reject/request revision. OCR confidence is informational and never auto-approves a document.
- **Regression:** test camera/file picker, oversized source image, PNG/JPEG/WebP, PDF preservation, compression fallback/failure, corrupted input, OCR unavailable, manual entry, multiple attachments, network/persistence retry, duplicate submission, existing member upload, and no partial/duplicate member records.
- **Current state at 22 Nov source HEAD:** Umat form now has one optional scan field and uses `buatLampiranDariFile`; image derivatives are compressed to <=2 MiB with original/derivative SHA-256, size, MIME and profile metadata, while PDF is preserved and rejected above 2 MiB. The existing Umat profile also exposes `SourceDocumentUpload` for sequential private-storage uploads. The new-member form still lacks multi-file upload directly in the intake transaction and server-side object-storage upload/retry is not yet proven. Latest Development registry is 784 documents, while `storage_objects=0`; private bucket exists but bulk source sync remains blocked. Compression audit previously failed on one extremely high-pixel JPEG; no universal profile is accepted until legibility review is complete.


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
