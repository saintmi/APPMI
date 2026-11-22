# APPMI — P0–P6 Acceptance Matrix

**Branch:** `develop/production-readiness`  
**Latest source HEAD:** `6ebaa8d76efd54a5619993e27d6597a036a37952` (lockfile remediation); latest full CI evidence: `45002481395` on parent `fb9136e2137278a0dbf748bd6cbe6ff4d51661aa`  
**Deployment:** explicitly excluded; Vercel deployment quota remains protected.  
**Protected scope:** do not merge to `main`; do not mutate Neon Production.

| Priority | Acceptance gate | Evidence required | Current status |
|---|---|---|---|
| P0 | No request-time DDL; read-only schema gate | Audit all 15 API JS files + runtime schema readiness | **PASS** — no request-time CREATE/ALTER/DROP found |
| P0 | Ordered, checksum-verified migrations | Development migration ledger and checksum equality | **PASS** — 0001–0017; clone digest matches |
| P0 | Data integrity | Canonical row counts, duplicate IDs, orphan FK checks | **PASS** — 314 Umat, 95 KK, 2,001 Peristiwa; 0 duplicate IDs and 0 orphan FKs |
| P0 | Recovery rehearsal | Clone row counts and ordered row digests match Development | **PASS** — 9 tables match exactly on isolated recovery clone |
| P0 | Full point-in-time restore from latest Development state | Restored latest snapshot includes core + OCR schema and matching row digests | **OPEN** — Neon refuses manual snapshot creation on this non-root branch; existing root snapshot predates OCR schema |
| P1 | Atomic local persistence | Dexie transaction tests and rollback under browser runtime | **PARTIAL** — automated transaction rollback tests pass; real browser/multi-tab UAT open |
| P1 | Conflict-safe remote persistence | CAS success/stale writer and no overwrite of later local edits | **PARTIAL** — PostgreSQL clone CAS evidence exists; browser multi-tab UAT open |
| P1 | Restore validation | JSON/Git snapshot rejects malformed/partial/duplicate/orphan data | **IMPLEMENTED** — retain final CI and browser restore evidence |
| P1 | New-member registration with scan | Petugas dapat membuat umat baru, memindai/mengunggah beberapa dokumen, pratinjau, OCR optional/manual correction, persistensi atomic/retry, duplicate-safe | **OPEN — not implemented** |
| P2 | Document registry/provenance | Category, source SHA, size, OCR confidence, review state round-trip | **PARTIAL** — 450 source registry rows; 449/450 Git blob SHA + size match, one mismatch excluded from upload pending manual provenance review |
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
| P6 | Full regression | TypeScript/build, ESLint, dependency gate, workbook manifest, Vitest on same SHA | **PASS ON PRE-REMEDIATION PARENT** — CI run 45002481395, 32 files, 199/199 tests; TypeScript/build, ESLint, high/critical gate, workbook smoke and manifest pass. Must rerun on latest lockfile HEAD |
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
- Lockfile remediation commit: `6ebaa8d76efd54a5619993e27d6597a036a37952`; remediation workflow `45002481422` succeeded.
- Full quality run `45002481395` passed on its parent commit, with 32 test files / 199 tests. A new run on the final post-remediation/documentation HEAD is required.
- Neon snapshot scheduling is unavailable for this project (`backup schedule creation is not enabled for this project`); no daily schedule was configured.
### Additional acceptance gates — new-member scans and compression

- **Existing and new members:** upload/scan must be available from both an existing member profile and the new-member intake form. New-member intake must save member identity and attached scans with retry/idempotency; failed OCR must never block manual entry.
- **Compression:** image scans are compressed before local/remote persistence, while source and derivative size/hash/MIME/profile are recorded separately. PDF is preserved unless a tested PDF optimization pipeline is introduced. A derivative is accepted only after it can be previewed and all identifying text, photos, signatures, stamps and document numbers remain legible.
- **Review:** new scans default to MENUNGGU; staff must be able to verify/reject/request revision. OCR confidence is informational and never auto-approves a document.
- **Regression:** test camera/file picker, oversized source image, PNG/JPEG/WebP, PDF preservation, compression fallback/failure, corrupted input, OCR unavailable, manual entry, multiple attachments, network/persistence retry, duplicate submission, existing member upload, and no partial/duplicate member records.
- **Current state:** these are OPEN requirements. Existing Umat form has no scan step; existing attachment path rejects files above 2 MiB and has no automatic compression; metadata currently lacks separate original/derivative checksums. The compression audit workflow also failed on one extremely high-pixel JPEG, and the folder inventory (784 images) differs from the SQL registry count (450). No final compression profile or upload has been accepted.
