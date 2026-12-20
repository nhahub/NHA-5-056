# Tabibi Go V2 — Maintenance checkpoint T01–T03

## Scope and status
Base: Tabibi-Go-Community-v2-Full-Source.zip. This is an incremental maintenance checkpoint, not the final 45-task delivery. No source files deleted. Community V2, admin sidebar, authentication and service/profile verification architecture preserved. No live credentials included. The supplied source omits original public assets; merge the overlay into the existing V2 project instead of replacing its assets or configuration.

| Task | Investigation | Implemented | Status |
|---|---|---|---|
| T01 Patient Add Request | `/patient/requests/new` had no static page and matched the dynamic request-ID route | Added the guarded, localized static route and service selector with search, 12 items per page, loading/error/empty states and existing RequestSheet | Code + available tests passed; live UI/API acceptance pending |
| T02 Practical Exam | Existing start action was missing from the action whitelist; admin detail may remain stale after provider action | Expose start only for scheduled assessment; keep outcome recording; clarify automatic approval on passing; refresh detail on focus, reconnect, mount and every 20 seconds while focused | Contract tests passed; live scenario pending |
| T03 Interview | Admin actions were shown only for `scheduled`, not `confirmed`; outcome notes payload did not match server contract | Show result/reschedule controls for confirmed interviews in eligible application state; keep approval gated on required passing result; align types, notes and refresh behavior | Mocked service tests passed; component test added but not executed |
| T04–T45 | Remaining approved maintenance scope | Not completed in this checkpoint | Pending |

## Acceptance rules
- Existing patient role and identity eligibility rules remain enforced. Select a published catalog service and submit via the original request form/API. No duplicate request endpoint or authentication flow introduced.
- A provider confirming attendance does **not** mean that an exam or interview was passed. Practical assessment approval still requires the original assessment and application eligibility conditions. For required provider interviews, record the passing result before final approval. No forced removal of disabled guards.
- Admin detail refresh interval (20 seconds while focused) and catalog page size (12) are implementation decisions. Actual load impact remains to be measured.

## Test evidence
Node v22.16.0; tests executed locally in the development environment, not on the user's infrastructure.

| Check | Result |
|---|---|
| Client web targeted (new-request, localization, patient-selection) | 17/17 |
| Full client web suite, includes targeted tests | 135/136; query-runtime test cannot import @tanstack/react-query |
| Client API service contract (mocked) | 5/5 |
| Admin API provider approval separation (mocked) | 5/5 |
| Community policy/hardening regression | 43/43 |
| Changed JS/TS/JSX/TSX syntax parsing | 13/13 (not a full type-check or build) |
| Static translation parity and call keys | Passed; dynamic call sites require separate review |
| Admin interview component test (Vitest) | Added, not run |
| Full builds / browser / live DB / load and security acceptance | Not run in this checkpoint |

The 17 targeted web checks overlap the full web suite and must not be added again. API contract and policy tests use isolated or static test fixtures rather than live databases. npm registry access failed with EAI_AGAIN; dependencies were unavailable. The outstanding UI/type/build/runtime checks cannot be certified. No claim of zero issues or production readiness.

## Local verification (PowerShell)
Run in the original V2 root after merging the incremental overlay, keeping your existing `.env` files and public assets. Use test/staging accounts and databases, not real medical or booking records.

```powershell
Push-Location apps/client/web
npm install
node --test tests/patient-new-request.test.mjs tests/localization.test.mjs tests/patient-selection-feature08.test.mjs
node --test tests/*.test.mjs
npm run build
Pop-Location
Push-Location apps/client/api
npm install
node --test tests/admin-service-contract-feature06.test.cjs tests/community-policy.test.cjs tests/community-hardening.test.cjs
Pop-Location
Push-Location apps/admin/api
npm install
node --test tests/provider-approval-separation.test.js
Pop-Location
Push-Location apps/admin/web
npm install
npm run test -- src/features/providers/components/ProviderApplicationDetail.test.tsx
npm run build
Pop-Location
```

Manual acceptance after starting the four apps with staging settings:
1. Patient: Dashboard > Add Request > search/select an active service > fill and submit existing form > verify detail/list; verify ineligible account cannot submit.
2. Practical exam: schedule, confirm as provider, start/record actual result as authorized admin. Before passing do not bypass approval requirements; after a qualifying pass check application/service access state.
3. Interview: provider confirms appointment; admin sees available outcome controls; early/duplicate outcome attempts rejected; qualifying passed outcome enables final approval under existing rules. Repeat after reload.
4. Community smoke checks and Arabic/English visual checks in browser.
