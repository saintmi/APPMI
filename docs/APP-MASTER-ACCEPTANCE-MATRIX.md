# APPMI — P0–P6 Acceptance Matrix

**Branch:** `develop/production-readiness`  
**Latest evidence HEAD:** `4d3be667028019b6eacfed92648834045369e927` (application CI)  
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
| P5 | Dependency security | No high/critical npm audit findings; low/moderate triage | **PARTIAL** — high/critical gate passes; 14 low/moderate advisories remain for triage |
| P5 | Privacy | No new raw personal fixtures; hashed IP in auth metadata; private object bucket | **PARTIAL** — private bucket verified; upload/preview access logs not yet exercised |
| P6 | Full regression | TypeScript/build, ESLint, dependency gate, workbook manifest, Vitest on same SHA | **PASS** — CI run 45000646066, 30 files, 197/197 tests |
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