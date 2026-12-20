# T14E — Unified Admin Verification Review

Baseline: `Tabibi-Go-V2-T01-T14D.2-Full-Source.zip`. This is a cumulative development checkpoint, not production acceptance.

## Delivered

- Shared bilingual identity advisory panel reused by Patient and Provider review screens; explicit manual-review and stale states, no authenticity or active-liveness claims.
- Provider general-registration document review now displays version-checked advisory results, suggested requirement labels, current/pending/missing counts, manual-review flags, and replaced-document history. Flagged pending files are prioritized in the sequential viewer. The reviewer can refresh independently of the AI worker.
- The existing authorized provider application detail endpoint adds a redacted `advisory` projection per current document and an availability indicator; no new public endpoints, grants, or write paths. Bounded, owner-scoped batch reads from `documentadvisories` and `User_Documents`; current document version, account, application, profession, configured rule fingerprint, name fingerprint, storage reference and evidence digest must agree. Expired or superseded results are suppressed. Raw OCR, hashes, consent timestamps, and storage credentials are not returned by the new projection.
- Individual approval and document correction/rejection continue through existing permission-checked and audited endpoints. The review viewer hides decisions on replaced versions or closed applications. Existing provider resubmission and notification flows are reused, not replaced.
- Optional human-reviewed batch: after opening an image or PDF, a staff member explicitly marks that they reviewed it. No AI-based selection. Existing individual endpoints are called sequentially; each is its own decision and audit event. Stop at first failed/ambiguous response, report partial completion, refresh before retry; no automatic retry or atomicity claim. Marks are local to the open viewer and not persisted. A browser load event is not proof that a human inspected the file; explicit staff confirmation remains essential.

## Enable in isolated development

Admin API `.env`:

```env
PROVIDER_DOCUMENT_ADVISORY_REVIEW_ENABLED=true
```

Default is false. Existing flags and verification queue/service settings from T14B–D remain unchanged. Configure actual dynamic profession requirements first: legacy defaults have a different Client description contract, so their advisories intentionally remain stale/manual until a compatible rule snapshot is available. Never change an existing profession solely to demonstrate the panel without evaluating impact on existing applications.

The AI remains advisory even if every check passes. The panel never approves identity or professional eligibility, changes requirement classification, or grants a service. Individual correction preserves the existing per-document workflow; patient and service-specific selective resubmission are still separate work. Service-specific document AI processing is not introduced by T14E. Community files are unchanged.

## Tests executed

| Suite | Result |
|---|---:|
| Admin API targeted advisory, patient AI, provider identity and approval | 15/15 |
| Client API targeted document, identity, registration and Community regression | 79/79 |
| Client Web targeted source/contract tests | 10/10 |
| Admin Web pure TypeScript sequential-batch tests | 3/3 |
| Python AI service | 18/18 |
| Total | 125/125 |

Nine new executable tests (six Admin API, three batch helper) are included in the totals. Three React/Vitest panel tests were added but could not be run because Admin Web dependencies are unavailable. Eight modified/new TypeScript/TSX source and test files passed syntax-only transpilation (global TypeScript 5.8.3); backend JavaScript syntax checks passed. This is not a full TypeScript type check, React browser test, or production build. Model inference, real MongoDB/R2/Redis, end-to-end resubmission, simultaneous staff decisions, batch UI/browser behavior, dependency security, and load tests remain outstanding. No new secret values or actual environment files were included.

Next: T14F security hardening; T14G performance and failure recovery; T14H integration/E2E; T14I final acceptance. Pay special attention to existing cross-path decision concurrency, retention/consent withdrawal, private document access, and actual model accuracy before enabling the pilot.
