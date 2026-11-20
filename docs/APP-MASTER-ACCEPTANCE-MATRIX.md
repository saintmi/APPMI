# APPMI — P0–P6 Acceptance Matrix

**Branch:** `develop/production-readiness`  
**Deployment:** explicitly excluded from this acceptance phase.  
**Protected scope:** do not merge to `main`; do not mutate Production DB.

| Priority | Acceptance gate | Evidence required | Status |
|---|---|---|---|
| P0 | No request-time DDL; read-only schema gate | API source audit + DB missing-column query = 0 | Implemented; Development verified |
| P0 | Ordered, checksum-verified migrations | migration ledger 0001–0003 and runner guard | Applied to Development and validation clone |
| P0 | Recovery rehearsal | clone row counts + table checksums match Development | Clone rehearsal passed; external PITR restore still open |
| P1 | Atomic local persistence | Dexie transaction tests + runtime rollback | Code/test added; runtime rollback pending |
| P1 | Conflict-safe remote persistence | CAS success/stale writer + no overwrite of later local edits | Clone CAS passed; browser multi-tab UAT pending |
| P1 | Restore validation | JSON/Git snapshot rejects malformed/partial/duplicate/orphan data | Implemented; tests pending final CI |
| P2 | Document registry/provenance | category, SHA-256, OCR confidence, review state round-trip | Implemented for local/DB attachment path |
| P2 | OCR review | OCR confidence visible; human review required | KK path implemented; other categories and OCR extraction remain open |
| P2 | Object storage lifecycle | upload, complete, owner verification, download, delete, orphan cleanup | Open; current attachments use local/DB storage |
| P3 | Workbook structural manifest | 17-sheet manifest artifact, formulas/validations/names/tables/drawings | Implemented; CI artifact pending |
| P3 | Workbook business mapping | field-by-field mapping of all 17 sheets to domain events | Open |
| P3 | Round-trip compatibility | Excel and LibreOffice import/export equivalence | Open |
| P4 | Import semantics | add/enrich/skip, ID remapping, duplicate and unknown-sheet handling | Implemented; synthetic backtest added |
| P4 | Navigation | route round-trip, malformed URI safety, menu registry | Implemented; test pending final CI |
| P4 | Full UI acceptance | all pages, forms, dialogs, offline/online, accessibility, role flows | Open; app currently single-admin |
| P5 | Authentication | revocable server sessions, persistent rate limit, cookie/CORS controls | Implemented; tests pending final CI |
| P5 | Dependency security | no high/critical npm audit findings; moderate triage recorded | High/critical gate added; final audit pending |
| P5 | Privacy | no new raw personal fixtures; hashed IP in auth metadata | Implemented for new changes |
| P6 | Full regression | TypeScript/build, ESLint, npm audit, workbook manifest, all Vitest/backtests on same SHA | Pending |
| P6 | Final sign-off | independent audit and go/no-go report | Pending |

## Closure rule

A priority is closed only when its evidence column is satisfied. “Implemented” is not equivalent to “verified.” No deployment step is part of this matrix. The performance-only optimization of export remains deferred until all functional blockers and acceptance gates are closed.
