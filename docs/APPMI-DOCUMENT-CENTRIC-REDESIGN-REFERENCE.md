# APPMI — Document-Centric Redesign Reference
> **Living document · Canonical UX/product reference for the document-centric redesign**
>
> Status: **DRAFT BASELINE — owner-approved direction, implementation not yet accepted**  
> Version: 2.1  
> Created: 26 November 2026  
> Repository: `saintmi/APPMI` · Target branch: `main`  
> Application: the existing APPMI application and its existing Production data platform.

## 0. Authority, scope, and update protocol

This document is the **single living product/UX reference for the document-centric redesign described in this document**. It records the owner's direction, product principles, navigation, workflows, data relationships, acceptance criteria, future roadmap, and implementation status.

It does **not** silently replace the repository's existing operational, security, data-integrity, migration, or release authorities:
- `docs/APP-MASTER-REVISION-REFERENCE.md` remains the existing consolidated project/revision reference.
- `docs/APP-MASTER-ACCEPTANCE-MATRIX.md` remains the evidence-based acceptance record.
- `docs/APP-MASTER-OPERATIONS-RUNBOOK.md` remains the operational runbook.
- Existing explicit owner decisions on source-of-truth, privacy, data preservation, and human review remain binding.

If this UX reference conflicts with a security, data-integrity, or explicit owner decision, **do not implement the conflicting behavior**. Record the conflict here and resolve it through an explicit owner decision. This document governs the product/UX scope and its staged roadmap; it does not claim that a proposed feature is already implemented.

### Living-document maintenance rules
1. Update this file in the same change set whenever an approved UX decision, scope, acceptance criterion, or phase status changes.
2. Keep the decision log and change log. Do not silently rewrite a settled decision; mark it superseded and record why.
3. Every feature status must be one of: `PROPOSED`, `APPROVED`, `IN PROGRESS`, `IMPLEMENTED`, `AUTOMATED TESTED`, `UAT VERIFIED`, `ACCEPTED`, `DEFERRED`, or `BLOCKED`.
4. “Implemented”, “tests pass”, “deployed”, and “accepted” are distinct states. Never report a later state without its evidence.
5. Production data changes require backup/recovery awareness, migration review, idempotency, auditability, and explicit safeguards. Never use real personal data in public repository fixtures or test artifacts.
6. Keep this file concise enough to navigate, but sufficiently detailed to serve as the durable handoff for future work.

## 1. Product vision

APPMI is one application with two long-term, connected product horizons:

### Horizon A — Staff operations (current project; priority)
A secure, evidence-driven parish data-management workspace for authorized staff. Staff can manage source documents, map legacy scans to existing records, register new people/families from documents, review and correct data, manage sacramental/events records, and trace important data fields back to their documentary evidence.

### Horizon B — Individual and family self-service (future; do not build before Horizon A is accepted)
After staff have completed and validated the data foundation, each parishioner may access a personal dashboard within the **same APPMI application**. The dashboard will connect the person to their family members, their own source documents, and documents relevant to the family, subject to consent, authorization, privacy, and verified identity.

Longer-term concepts include a Catholic parish identity credential (“KTP khusus umat Katolik”) and Catholic family card (“KK khusus umat Katolik”). These are **future APPMI-issued/community service concepts, not replacements for Indonesian government identity documents**. Their legal basis, issuing authority, data minimization, validity, consent, security, and interoperability must be researched and explicitly approved before design or implementation. Do not imply government recognition or legal equivalence.

The two horizons remain in one application, with separate navigation and authorization boundaries. Horizon B must not delay or compromise completion of Horizon A.

## 2. Non-negotiable product principles

1. **Document is evidence, not the master identity record.** A document may support many people, a family, or an event. A person and a family may each have many supporting documents.
2. **Bidirectional navigation.** Staff can navigate document → related people/family/events and person/family → supporting documents.
3. **Keep source scans visible while working.** Editing a person or family from a document workspace must not make the source scan disappear or force staff into a disconnected page.
4. **Separate family-level and person-level data.** Shared household facts belong to the family record; personal identity and sacramental facts belong to the individual record. Do not model the family address as an attribute of the current head of household.
5. **Human approval is authoritative.** OCR, matching, confidence scores, and AI extraction create suggestions only. They never independently approve identity, family relationships, sacramental events, or canonical data changes.
6. **Preserve established data.** Existing reviewed/canonical database values must not be overwritten by OCR or imported files. Differences enter a human confirmation workflow.
7. **Immutable source evidence.** Preserve original scan bytes, checksum, and raw OCR/extraction history. Corrections create versioned/reviewable records; they do not erase the source.
8. **Field-level provenance.** Important fields must be traceable to source document, page/region or row where available, review state, reviewer, and time.
9. **Conflict-aware, not overwrite-first.** Different documents or records may disagree. Retain both evidence paths and ask an authorized staff member to decide.
10. **Audit every consequential action.** Record actor, action, target, before/after values where appropriate, source evidence, reason, timestamp, and outcome.
11. **Private by default.** Personal data and scans remain protected by authenticated, least-privilege access and private object storage. Never expose private scans through public URLs or repository artifacts.
12. **One APPMI application and existing production platform.** Extend the existing application, GitHub repository, Vercel project, and Neon Production database. Do not create a parallel product/database or extra branches unless the owner explicitly changes this constraint.
13. **Responsive staff workflow.** Desktop supports a persistent multi-pane workspace; mobile supports the same capabilities through stacked panels and clear back/selection behavior.
14. **Accessible and understandable Indonesian UX.** Use plain labels, clear statuses, keyboard support, and no reliance on color alone.

## 3. Target information architecture — staff navigation

Replace the current task-fragmented left navigation with grouped, role-aware navigation. Exact labels may be refined in usability testing, but the following information architecture is the baseline.

### Dashboard
- Ringkasan
- Antrean pekerjaan saya (if staff assignment is implemented)

### Master Data
- Data Umat
- Data Keluarga
- Peristiwa & Sakramen

### Document Management
- Document Center
- OCR & Pemeriksaan
- Mapping & Rekonsiliasi
- Upload Dokumen

### Data Quality
- Kelengkapan Dokumen
- Konflik & Duplikasi
- Audit & Riwayat Perubahan

### Reports
- Statistik Umat
- Statistik Dokumen

### Administration
- Pengguna & Hak Akses
- Pengaturan
- Cadangan & Pemulihan

Navigation rules:
- OCR is a processing/review stage, not the entire document-management product.
- Mapping is a first-class workflow for legacy documents that are not linked to records.
- Upload is a first-class entry point for both new people/families and existing people/families.
- A document, person, or family detail view must link to the other related views without losing the user's place.
- Hide or disable functions according to authorization; do not merely hide buttons while leaving APIs unprotected.
- The future parishioner portal is a separate navigation experience within the same application and must not appear to staff as an unfinished staff menu item.

## 4. Core records and relationship model

The conceptual model must support:

- One source document → zero, one, or many person links.
- One source document → zero, one, or many family links.
- One person → many source documents.
- One family → many source documents.
- One person → family membership relationships with role/relationship and effective dates where needed.
- One source document → one or many proposed/verified events, with the event recipient/participants explicitly identified.
- One event → one or more supporting source documents where applicable.

Required relationship metadata (adapt to existing schema after audit):
- relationship type (e.g. listed member, head of household, subject of certificate, parent/guardian, spouse, supporting evidence);
- page number and row/region/reference within the document, where available;
- match method and confidence as non-authoritative metadata;
- review status and reviewer;
- effective/validity dates where applicable;
- created/updated timestamps and audit reference.

**Important:** do not assume current table names or constraints match this target model. Audit the existing schema, API contracts, migrations, indexes, and production data before proposing changes. In particular, verify that the current document-person matching constraints allow multiple approved people per document. If a uniqueness constraint prevents a family card from linking to multiple members, design a safe migration with duplicate checks, rollback/recovery plan, and tests. Do not mass-approve legacy links.

## 5. Primary staff workflows

### 5.1 Legacy document mapping
Purpose: connect existing unlinked or incompletely linked archive documents to existing family/person records.

1. Staff opens Mapping & Rekonsiliasi.
2. Queue supports filters: belum terhubung, kandidat ditemukan, perlu konfirmasi, konflik, sebagian terhubung, sudah terhubung, ditolak/diarsipkan.
3. Selecting a document opens the Document Workspace with original scan, page navigation, zoom/rotate, metadata, and OCR evidence.
4. System proposes possible families and people using available identifiers (e.g. KK number, NIK, name, date of birth) and displays why each candidate was suggested.
5. Staff searches manually by name, NIK, APPMI person ID, family number, or family ID.
6. Staff can select an existing family and map each listed person individually; one document can be approved for multiple members.
7. If a listed member is not found, staff can start a staged new-person flow without losing the current mapping work.
8. Save a draft; review and approve only confirmed links.
9. Record decisions and reasons. Uncertain matches remain pending; do not force a match.

Acceptance:
- Staff can map one family card to multiple existing people.
- Staff can leave some rows unlinked while approving confirmed rows.
- Duplicate or conflicting candidates are surfaced before approval.
- Reopening the document shows all linked people/family and the exact relationship/review state.
- The scan remains visible throughout the workflow.

### 5.2 Upload and new-person/family intake
Upload must support two explicit entry paths:

**A. New person/family (document-first registration)**
1. Upload one or multiple documents.
2. Classify document type manually or accept a machine suggestion.
3. Store originals privately; verify size/checksum and storage status.
4. Extract candidate fields and household members into a reviewable draft.
5. Search for possible existing family/person matches before creating anything.
6. Let staff choose: link to existing record, create new family, create new individual without a family, or defer.
7. Review and correct each field against the visible scan.
8. Confirm family membership and relationships individually.
9. Create staged records and document links with idempotent operations; avoid partial duplicate creation on retries.
10. Finalize only after staff approval. Keep a clear audit trail.

**B. Add a document to an existing person/family**
1. Upload and verify the source document.
2. Search/select existing person or family.
3. Propose the relationship and any event supported by the document.
4. Review extracted values and compare them with canonical data.
5. Preserve established values; send differences to conflict review.
6. Approve document link and event/data changes separately as appropriate.

Rules:
- A person may be registered before a family card exists (e.g. first document is a baptism certificate).
- A later family card can connect that existing person to a family; do not create a duplicate person.
- Upload of a document does not itself authorize creation of a new canonical person, family, or event.
- Handle batch upload, retry, partial failure, file-size limits, compression of image derivatives, and PDF preservation according to the existing accepted intake architecture and storage safeguards.
- Never claim private-storage verification unless the actual production object and checksum/size were verified.

### 5.3 Document Workspace
A persistent work surface with:
- Source scan viewer: page thumbnails/navigation, zoom, fit, rotate, download only when authorized.
- Related-record panel: linked family and people, with relationship and review status.
- Context-sensitive editor: family editor, individual editor, event editor, or document metadata editor.
- Evidence panel: OCR raw value, corrected value, confidence, source page/region, approval state.
- Conflict panel: current canonical value vs proposed value(s), source/date, decision controls.
- Save draft, discard local edits, submit for review, approve/reject/needs-confirmation controls according to role.

Desktop: scan and data panels side-by-side; related members remain accessible.  
Mobile: stacked panels with persistent document context, clear selected person, and return-to-document action.

The scan must not be replaced by a mock image or a different file. Use the exact private source document with authorized preview access.

### 5.4 Family Editor
Family-level information includes only attributes genuinely shared by the family/household, such as:
- civil family-card number and source;
- address as recorded on that document;
- administrative area (RT/RW, village/kelurahan, district/kecamatan, city/regency, province, postal code) where present;
- head-of-household relationship;
- document history and validity/effective dates.

Distinguish civil-document address, current residence, and parish/community service area. They may differ and must not be collapsed into one field.

### 5.5 Individual Editor
Person-level information includes:
- full name and aliases/alternate spellings where needed;
- NIK or other identifiers, protected by access controls;
- place/date of birth, sex, and other source-backed identity fields;
- family relationships and effective dates;
- parish membership/administrative status;
- sacramental and other event history;
- individual document evidence and change history.

Do not infer or overwrite a personal fact from a family-level field.

### 5.6 Events and sacraments from documents
A document may propose an event, but the system must identify the event subject and participants explicitly. For example, a baptism certificate may mention the baptized person, parents, godparents, minister, parish, date, and registry number; only the correct event subject is recorded as recipient. Event proposals and document links are reviewed separately from identity matching.

## 6. Document Center and work queues

Document Center is the searchable registry of source documents, not merely an OCR queue.

Minimum capabilities:
- search by filename, document type, family/person, identifier, KUB/community, date, review state, and storage verification;
- filters for unlinked, partially linked, linked, pending, needs confirmation, rejected, duplicate candidate, storage pending/failed, and archived;
- visible distinction between OCR status and human document-review status;
- source file metadata, page count, checksum, private-storage state, and original/derivative relationship;
- bulk selection only for safe non-destructive operations; never bulk-approve identity links or conflicting values;
- clear queue counts computed from database state, not hard-coded or illustrative values.

Do not treat OCR confidence as document authenticity or proof of the truth of a field.

## 7. Field-level evidence and provenance

For important canonical fields, support an evidence relationship that can identify:
- entity type and entity ID (person, family, event);
- field key;
- current canonical value (or version reference);
- source document ID;
- extracted/corrected proposed value;
- page and region/row reference where available;
- OCR engine/run and raw extraction reference;
- human review state, reviewer, timestamp, and reason;
- superseded evidence/history.

Evidence status should distinguish at least:
- no evidence recorded;
- OCR suggestion only;
- pending human review;
- verified by authorized staff;
- conflicting evidence;
- superseded/expired evidence.

The UI must communicate that “verified” means reviewed under APPMI's process; it must not overstate legal authenticity unless that has separately been established.

## 8. Conflict, duplicate, and history handling

- Compare proposed values against existing canonical values before updates.
- Keep existing reviewed values intact when a new scan disagrees; create a conflict item.
- Present competing source documents and their dates/contexts side by side.
- Allow staff to retain current value, accept a new value, mark needs confirmation, or record a reasoned resolution.
- Preserve prior values and evidence in history.
- Duplicate person/family suggestions must show matching reasons and must not automatically merge records.
- Merge, if ever authorized, must be a separately audited operation with reversible mapping/recovery safeguards.
- A newer document is not automatically authoritative solely because its date is later.

## 9. Data completeness and operational dashboards

Provide family/person/document completeness views that are explainable and configurable:
- required/recommended evidence by record type and workflow;
- missing, pending, conflicting, and verified indicators;
- links directly to the work item needed to resolve the gap;
- no arbitrary percentage that hides the underlying checklist or treats irrelevant documents as mandatory;
- report counts must derive from live database state and identify their calculation scope.

## 10. Security, privacy, and roles

- Staff access remains authenticated and role-based.
- Enforce authorization server-side for every API and storage operation.
- Private scans require authorized, short-lived preview/download access.
- No personal data or scans in Git commits, public test fixtures, logs, analytics, or error traces.
- Apply least privilege, secure sessions, CSRF/CORS protections, rate limits, and auditable access where appropriate.
- Treat family links and access to another person's documents as sensitive permissions, not implied access.
- Future self-service access requires explicit identity proofing, consent, account recovery safeguards, and access revocation.
- Never expose a child's or another family member's personal documents to a user merely because they share a household; define guardian/representative authority and age-appropriate access before release.

## 11. Future horizon — parishioner and family self-service (deferred)

This is a planned continuation **inside the same APPMI application**, after staff operations and data quality have reached accepted status.

### 11.1 Individual dashboard
Each eligible parishioner may eventually:
- sign in to a personal dashboard;
- view their own profile and permitted event/sacramental history;
- view documents linked to them;
- request corrections rather than silently edit verified canonical records;
- see family relationships and shared documents only where they are authorized;
- manage consent and access where applicable.

### 11.2 Family connections
- Show family members and relationships with verified/pending states.
- Provide controlled family-document access based on explicit roles and consent.
- Support adult members, minors, guardians, deceased persons, and representatives with separate policy.
- A shared family card does not imply unrestricted access to every person's private documents.

### 11.3 APPMI Catholic identity credential and family card concepts
Potential future outputs:
- APPMI parishioner identity card (“KTP khusus umat Katolik” concept).
- APPMI Catholic family card (“KK khusus umat Katolik” concept).

These are not government-issued KTP/KK and must not imitate official government documents, logos, seals, numbering conventions, or claims of legal status. Before proceeding, conduct legal/privacy/security review, define issuing authority (parish/diocese/community), data fields, consent, revocation, verification, fraud prevention, accessibility, and whether a digital credential is safer than a physical card. The owner must explicitly approve the product definition.

### 11.4 Release gate
Do not begin Horizon B implementation until:
- staff workflows in Horizon A are accepted;
- person/family/document relationships are reconciled and quality-reviewed to an agreed threshold;
- security and privacy model for self-service is approved;
- guardian/minor and family-sharing rules are specified;
- account lifecycle, identity proofing, recovery, and revocation are tested;
- the owner explicitly authorizes the next phase.

## 12. Phased delivery and acceptance gates

Horizon A is the current delivery priority. Suggested sequence:

| Phase | Scope | Minimum acceptance |
|---|---|---|
| A0 | Baseline audit and UX foundation | Existing routes, roles, APIs, schema, storage and data inventory documented; no production data mutation |
| A1 | Staff navigation and shell | New grouped sidebar, route map, responsive behavior, permissions and deep links |
| A2 | Document Center | Search/filter, accurate live queue counts, storage/review/OCR statuses |
| A3 | Document Workspace | Persistent scan viewer, linked-record panel, context editors, draft/review flow |
| A4 | Legacy mapping | One document → multiple people/family; partial linking; duplicate/conflict safeguards |
| A5 | Family and individual editors | Separate ownership of fields, cross-navigation, evidence/history |
| A6 | New/existing intake | Document-first new person/family and add-document-to-existing flows, dedupe, retry/idempotency |
| A7 | Evidence, events, conflicts | Field provenance, event proposals, conflict resolution, full audit |
| A8 | Data quality dashboards | Completeness, duplicate/conflict queues, actionable reports |
| A9 | Hardening and staff acceptance | Regression, security, privacy, accessibility, responsive browser UAT, backup/restore evidence, production release acceptance |
| B0 | Future citizen portal discovery | Research, legal/privacy model, user research, product requirements |
| B1 | Future individual dashboard | Authorized personal view and correction requests |
| B2 | Family sharing | Explicitly authorized family relationships and shared documents |
| B3 | APPMI identity/family credentials | Only after legal, governance, privacy and security approvals |

Each phase must have:
- implementation commit/PR or exact main-branch commit;
- automated test evidence;
- migration and rollback evidence where schema changes;
- authenticated browser UAT for user-facing workflows;
- security/privacy checks;
- updated status in this document and the acceptance matrix.

## 13. Global acceptance scenarios

The complete staff product must pass at least these scenarios:

1. A legacy family card is unlinked; staff maps it to an existing family and four existing people.
2. A family card contains five people; four are existing, one is new; staff links four and stages the fifth without duplicating records.
3. A person arrives with only a baptism certificate; staff creates a staged individual without requiring a family card.
4. A later family card links that person to an existing family without duplicate creation.
5. An existing person uploads a new sacramental document; the scan is linked and an event proposal is reviewed.
6. One document supports several people, while only the correct person is recorded as event recipient.
7. A document conflicts with a previously reviewed field; the canonical value is preserved and a conflict is created.
8. A family address changes; family-level address is updated without rewriting unrelated personal identity fields.
9. A person moves to another family; historical membership and source links remain auditable.
10. A storage verification fails; the document cannot be marked fully verified or used for approval that requires the original.
11. A user without permission cannot preview/download a private scan, even by calling the API directly.
12. A retry after partial upload/registration does not create duplicate documents, people, families, or events.
13. Staff can complete the core workflows on desktop and mobile without losing document context.
14. Every approved important field can navigate to its evidence and review history.

## 14. Current baseline and implementation status

This section is intentionally conservative. It records the known starting point, not a claim of completion.

### Known repository/database baseline from the current audit session
- Repository: `saintmi/APPMI`.
- Required working/release branch per current owner direction: `main`; no extra branches should be created.
- Existing app URL: `https://appmi.vercel.app`.
- Existing Neon database: `neondb`, with the Production branch identity already recorded in the repository's acceptance/operations references. Verify branch identity from live configuration before any write.
- Existing schema concepts/tables observed include `umat`, `kk`, `dokumen_sumber`, `storage_objects`, `dokumen_ocr_field`, `dokumen_umat_match`, `dokumen_peristiwa_proposal`, and `dokumen_review_audit`. Verify exact schemas and constraints before migrations.
- A previous database inspection observed a unique constraint/index behavior that appeared to limit one document to one approved person match. This must be re-verified against the live schema and data before designing a migration.
- Existing intake implementation has been documented as requiring an existing `umatId` in at least one path. Re-audit the current API before changing it; document-first registration must not bypass duplicate checks or human approval.
- Existing acceptance records identify authenticated browser UAT and private-storage application-credential verification as important evidence gates. Recheck the latest acceptance matrix before release.

### Read-only baseline audit — 26 November 2026

- GitHub `main` HEAD before A1 work: `7e114fe319abbbcfa8c88f431090c2ad479e6495`. No additional branch was created.
- GitHub Actions quality workflow for that HEAD: run `45789980499`, **SUCCESS**. The immediately preceding docs-only run `45789910065` was cancelled by the subsequent push; the newer run supersedes it.
- Live Neon Production identity was read and confirmed as branch `br-quiet-tooth-a1qh85gb`, database `neondb`. Read-only row counts: 314 Umat, 95 KK, 784 source documents, 85 document-person match rows. No production data was changed.
- Existing navigation was a task-oriented menu with Beranda, Data, Peristiwa, Perlu Ditindaklanjuti, Rekap, Impor/Ekspor, and Pengaturan/Cadangan. The hash router already supports Umat, KK, peristiwa, OCR review, conflict reconciliation, duplicates, changes, import/export, settings, and backup routes.
- Existing document review is implemented in `OcrNeedsReview.tsx` and `api/ocr-review.js`; its API is admin-only and returns OCR fields, candidate matches, event proposals, review status, and storage verification state. This is an OCR/review queue, **not yet the full Document Center or multi-record Document Workspace**.
- `api/source-documents.js` currently serves authorized, verified document previews in specific Umat/event contexts; it is not yet a general document workspace API.
- Existing source-document intake and OCR review are human-gated. The operations runbook and acceptance matrix still identify authenticated browser UAT, application-credential storage verification, and other production acceptance gates as open.
- The current acceptance matrix contains historical branch/HEAD metadata from the prior `develop/production-readiness` workflow. The current owner-directed work is on `main`; do not infer that the historical matrix metadata identifies the current deployed Production application.
- The repository tree includes legacy source-scan assets under `docs/BERKAS UMAT ...`. Treat these as sensitive personal records; do not copy them into new fixtures, logs, generated artifacts, or public URLs.

### Production document-link baseline — read-only verification

- Live Neon Production (`br-quiet-tooth-a1qh85gb`, `neondb`) currently contains 784 source documents and 784 storage-verified source objects.
- There are 85 person-link candidate rows: 35 `PENDING` and 50 `NEEDS_CONFIRMATION`; no person-link row is currently `APPROVED`.
- Across the 784 documents, 711 have no person-link row at all and 73 have candidate links that are not approved.
- These are read-only counts. No relationship was auto-approved and no Production data was changed. The new dashboard distinguishes no-link documents from pending matches.

### A1 — staff navigation foundation

- Implemented on `main`: six workflow groups — Dashboard, Master Data, Dokumen & Bukti, Kualitas & Rekonsiliasi, Laporan, and Administrasi.
- Existing route destinations are preserved. Existing labels are clarified (for example, Data Umat, Data Keluarga, Peristiwa & Sakramen, Pemeriksaan Dokumen (OCR), Konflik Data).
- The menu intentionally does **not** advertise Mapping Dokumen, Document Center, or Upload Dokumen Baru as completed destinations before those screens and workflows exist.
- App shell navigation landmark now has an accessible label; the sidebar has the matching `id` referenced by the mobile menu button; mobile menu button has explicit open/close accessible labels.
- Navigation acceptance tests were updated for group order, route round-tripping, existing destinations, and the rule against advertising unimplemented routes.
- Code commits: `f7712008eaa1886220e14e74df2b3d7bce86239d` (navigation), `e6693e14661afb9d1cac55d6c3a99aa79c725140` (tests), `e398cbfb7c81298145e31713a24f5935fcf1b390` (app-shell accessibility).
- A1 is **IMPLEMENTED; automated CI for the final A1 HEAD is pending**. No Production deployment or Neon migration was performed.

### A2 — Document Center registry

- Implemented on `main`: new staff Document Center screen at `#/document-center` and dedicated `GET /api/document-center`.
- Registry reads existing `dokumen_sumber` rows; it does not create, update, approve, or delete source records and does not run a migration.
- Search covers source path, document ID, KUB, folder category, and detected category. Review-status filter supports all, pending, needs confirmation, approved, and rejected.
- Summary reports total, open, approved, and rejected counts across the registry. Each row reports storage verification and counts of person links, event proposals, and OCR fields.
- Original scan link is shown only where `storage_objects` has a VERIFIED record; the existing source-document API remains responsible for authenticated access.
- The endpoint independently requires a valid session and admin role. Query length and page size are bounded; invalid filters are rejected. The API and screen support bounded incremental pagination (100 records per page) so staff can traverse the complete registry without loading the archive in one request.
- Code commits: `64a9151b24e1b76ab141b90911d1e78d8ea9f32b` (API), `2674095bff05a99ac4a471273e53eb6e51a74c1c` (screen).
- A2 is **IMPLEMENTED; automated CI, authenticated browser UAT, and production API verification pending**. Navigation acceptance now covers the Document Center route and page title. No Neon migration or Production data mutation was performed.

### Status at document creation
All redesign features in Sections 3–13 were initially **PROPOSED / OWNER-DIRECTED BASELINE**. A1 is now tracked separately above.

| Workstream | Status | Evidence required to advance |
|---|---|---|
| Living UX reference | IMPLEMENTED | Canonical reference committed and linked from README; maintain with every approved change |
| Navigation redesign | IMPLEMENTED; AUTOMATED TESTED PENDING | A1 menu groups and shell accessibility committed on main; CI and responsive browser UAT remain open |
| Document Center | IMPLEMENTED; TESTS/UAT PENDING | Read-only registry, search/status filter, global counts, storage and relationship indicators committed on main; cursor pagination and authenticated UAT remain open |
| Document Workspace | PROPOSED | Authenticated scan + linked records + editing UAT |
| Legacy mapping | PROPOSED | Multi-person approved links and partial-link regression |
| Family/individual editors | PROPOSED | Field ownership, provenance and audit tests |
| Document-first intake | PROPOSED | New individual/family staged registration, dedupe and retry tests |
| Evidence/provenance | PROPOSED | Field-level evidence linked to actual source documents |
| Conflicts/duplicates | PROPOSED | Human decision workflow and no-overwrite regression |
| Staff portal acceptance | PROPOSED | Full acceptance scenarios and security/browser UAT |
| Parishioner dashboard | DEFERRED | Horizon A accepted and Horizon B release gate met |
| APPMI Catholic identity/family credentials | DEFERRED | Legal/governance/privacy/security research and owner approval |

### A9 — hardening and release-gate status — 26 November 2026

- Tested code HEAD immediately before this documentation-only update: `6301978d17e599cf3ceb5fd62b05b0d08e266d7f`.
- Quality workflow run `45797092029`: **SUCCESS** — TypeScript/production build, ESLint, dependency vulnerability gate, 17-sheet workbook export, manifest evidence, and all unit/regression tests passed.
- API function inventory: 12 deployable functions under `api/`; Document Center, Workspace, manual mapping, and registry summary are multiplexed through `api/source-documents.js`. No 13th function remains.
- Vercel Hobby deployment remains paused with the project's Ignore Build Step set to `exit 0`; recent Git-triggered deployment records were canceled before deployment. Vercel deployment policies are unavailable on Hobby (Pro/Enterprise only). No production deployment has been attempted after the consolidation.
- Neon Production snapshot inventory was rechecked on 26 November: exactly one manual snapshot exists (`APPMI-production-post-consolidation-2026-11-23`, 50,200,576 bytes). It is retained as the only available manual recovery point; there are no other snapshot objects that can safely be deleted. Several non-default recovery/rehearsal branches exist but are not snapshots and were not deleted as part of this request.
- Migration 0025 was applied successfully to the already-existing `appmi-production-migration-rehearsal-20261123` branch (no new branch created). Verification confirmed the updated nine-argument `apply_dokumen_review` signature and removal of the single-approved-person-per-document unique index; source document and match row counts remained 784 and 85. Neon Production remains at migration 0024; no Production schema or data was changed.
- The latest documentation commit workflow `45797575472` is **SUCCESS** for TypeScript/production build, ESLint, dependency vulnerability gate, 17-sheet workbook export, manifest evidence, and unit/regression tests. The code HEAD tested by the prior workflow remains `6301978d17e599cf3ceb5fd62b05b0d08e266d7f`; the latest commit only updates documentation.
- Vercel remains intentionally held by Ignore Build Step `exit 0`; latest Production deployment is CANCELED and project `live:false`. No production deployment has been made. Authenticated browser UAT and the Production migration/deployment release sequence remain open. Do not deploy the multi-person approval workflow until the Production migration is safely applied and verified.
## 15. Decision log

| ID | Decision | State |
|---|---|---|
| D-001 | Document-centric, evidence-driven staff workflow is the target direction. | OWNER-DIRECTED |
| D-002 | One document may support multiple people/family records; one person/family may have multiple documents. | OWNER-DIRECTED |
| D-003 | Staff must be able to map legacy unlinked documents and upload documents for both new and existing records. | OWNER-DIRECTED |
| D-004 | The scan remains visible while staff edits related family/person/event data. | OWNER-DIRECTED |
| D-005 | Family-level and individual-level data must have separate editors and ownership. | OWNER-DIRECTED |
| D-006 | Future parishioner dashboards, family connections, and Catholic identity/family credentials are later phases in the same APPMI application, after staff project completion. | OWNER-DIRECTED / DEFERRED |
| D-007 | No parallel database/application and no extra branch creation as a routine workflow. | OWNER-DIRECTED; see existing operational reference |
| D-008 | Existing canonical reviewed data is not silently overwritten by OCR or imported source files. | EXISTING OWNER DECISION; RETAINED |

New decisions must be added with an ID, date, rationale, impact, and state. Superseded decisions remain in the log with a replacement reference.

## 16. Change log

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-26 | Initial living reference created: staff document-centric redesign, navigation, mapping, document-first intake, family/person editors, evidence/provenance, conflict handling, and deferred self-service/identity-card horizon. |
| 1.1 | 2026-11-26 | Added read-only main/Neon Production baseline findings; recorded A1 grouped staff navigation, route-preservation and accessibility changes; documented CI/UAT and current Document Center limitations. |\n| 1.2 | 2026-11-26 | Implemented A2 read-only Document Center registry, authenticated API, search/status filters, global counts, scan verification and relationship indicators; documented test/UAT limitations. |
| 2.2 | 2026-11-26 | Updated A9 with the final documentation CI result, Neon snapshot inventory, and successful migration 0025 rehearsal on the existing migration-rehearsal branch; confirmed Production remains unchanged and Vercel deployment remains held. |

## 17. Next execution step

Before implementing A1, perform a read-only baseline audit of:
1. current `main` HEAD and working tree/CI state;
2. current sidebar, router, route guards, and role model;
3. current Document Center/OCR/mapping/upload screens and API contracts;
4. current Neon Production schema, constraints, indexes, row counts, and migration ledger;
5. private object-storage configuration and authenticated preview/download behavior;
6. latest acceptance matrix and outstanding UAT gates.

A1 navigation foundation and A2 Document Center registry with pagination are committed. Production schema inspection identified a legacy unique index that prevents one document from linking to multiple approved people. Migration 0025 and an explicit person-target selector for OCR field approval are prepared in code; the migration is not yet applied to Neon Production.

### A3/A4 — Document Workspace and manual mapping foundation

- Document Center opens an in-context workspace with the original private scan alongside all linked Umat records and their family-card context.
- Staff can open the existing individual or family editor in a separate tab; the original Document Workspace remains open with the source scan visible.
- Staff can submit additional person links from the workspace. New links are created as `PENDING` review candidates; they do not alter canonical Umat/family records and must be approved through the existing audited OCR review flow. Candidate creation itself is recorded in the append-only `dokumen_review_audit` table as a `MATCH`/`LINK` event.
- Workspace reads and manual mapping share the existing source-document serverless function; no additional Vercel function is introduced.
- Automated API tests cover multi-person workspace results and pending-link creation. Authenticated browser UAT and production migration remain outstanding.

### A5 — Family-level editor completion

- The existing `KartuKK` editor now exposes all family-owned fields: family-card number, head of household, address, KUB, RT/RW, postal code, village, district, city/regency, province, issue date, base/station, phone, email, marital status, registration date, and notes.
- Duplicate family-card numbers are rejected before saving; member-level data remains in the individual Umat editor and is not rewritten by a family-card edit.
- UI regression tests cover field persistence and duplicate-number rejection.

### A8 — Completeness dashboard foundation

- Home now combines canonical-data completeness indicators (Umat missing core identity fields, Umat without a family link, and empty family cards) with live source-document counts (unlinked documents, unverified scans, and open review queue).
- Dashboard metrics link directly to Document Center, OCR review, and conflict reconciliation. The dashboard distinguishes documents with no person-link row from documents that have only pending/unapproved match candidates. Metrics are triage indicators only; they do not approve or overwrite canonical data. The registry API is multiplexed through the existing source-document function to remain within Vercel Hobby's 12-function limit. A3 Document Workspace, A4 multi-person relationship candidates, A5 family editor, and A8 dashboard are implemented. Migration 0025 is now applied and verified on Neon Production. Remaining release gates are authenticated browser UAT and a controlled single Production deployment.


## 14. Document Relationship UX 2.0 — keputusan implementasi 1 Desember 2026

Pada Document Workspace, pengaitan adalah relasi dokumen-ke-orang, bukan pendaftaran orang/keluarga. Label UI: Hubungkan dokumen dengan Umat. Umat terdaftar adalah individu dalam master APPMI, bukan khusus kepala keluarga; pengaitan tidak membuat Umat/KK baru dan tidak mengubah master sebelum review.

Pencarian mencakup nama, ID Umat, NIK, KUB, alamat, nama kepala keluarga, nomor KK, dan ID KK. Hasil dikelompokkan per KK dengan kepala keluarga sebagai judul; individu tanpa KK tetap terlihat. Multi-orang diperbolehkan, tetapi tiap orang diajukan sebagai relasi terpisah dan menunggu pemeriksaan.

Peran ditampilkan dengan istilah yang menyesuaikan kategori dokumen (KK, permandian/baptis, umum). Kategori hanya membantu bahasa UI dan tidak memicu pengaitan otomatis.

Backend menggunakan endpoint relasi yang sudah ada untuk setiap orang. Endpoint tetap memverifikasi admin, dokumen, Umat, allowlist peran, idempotensi, status PENDING, dan audit. Multi-select adalah batch UX dengan hasil parsial, bukan transaksi atomik. Tidak ada mutasi Umat/KK. Draft Umat/KK baru tidak dibuat dari alur pengaitan; gunakan workflow master data agar pemeriksaan duplikasi dan audit tetap berlaku.

Acceptance: pencarian orang/keluarga; pengelompokan KK; individu tanpa KK; no auto-select; multi-select; partial failure; duplicate protection; relasi baru PENDING; tidak ada perubahan data canonical.


## 15. Pengesahan langsung tautan dokumen — 1 Desember 2026

Petugas sensus dengan akun admin adalah aktor berwenang. Tautan manual dari Document Workspace langsung disimpan sebagai APPROVED, mencatat reviewed_by/reviewed_at, memperbarui status dokumen menjadi APPROVED, dan menulis audit MATCH/LINK serta DOCUMENT/APPROVE secara atomik. Backend hanya mengizinkan dokumen dengan storage VERIFIED dan Umat canonical yang valid. Tidak ada antrean konfirmasi kedua. Master Umat/KK tidak diubah. NEEDS_CONFIRMATION tetap untuk konflik OCR/data yang belum tervalidasi, bukan langkah tambahan setelah tautan manual.


## 16. Ruang Baca Dokumen frontend-only — 1 Desember 2026

Document Center menyediakan pembesaran hingga 4x, rotasi, grayscale, pengaturan kontras/kecerahan, perbandingan dengan scan asli, dan cache hasil lokal IndexedDB. Semua manipulasi gambar dilakukan di browser. Tidak ada file turunan yang diunggah; penyimpanan private tetap menyimpan dokumen asli dengan ukuran/checksum yang sama.

Cache dibatasi 40 MB total dan 8 MB per hasil, TTL 7 hari, pembersihan otomatis saat kedaluwarsa/kapasitas penuh, serta penghapusan manual per dokumen. Cache lokal bersifat per perangkat/browser dan tidak tersinkron antar perangkat. Fitur peningkatan tidak menjamin pemulihan detail yang tidak tertangkap pada scan.
