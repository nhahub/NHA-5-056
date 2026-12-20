# Admin Arabic and English localization — implementation and acceptance report

## 1. Scope and status

Baseline: the complete cumulative `tabibi-go-brand-notifications.zip` (1,567 files). The work is confined to the Admin application and two read-only booking API files needed for the Home dashboard queue. Client frontend/backend, package lockfiles, shared database schemas and existing brand assets are preserved. No live records were accessed or changed. No commit or push was made.

**Acceptance: PARTIALLY VERIFIED / NOT ACCEPTED AS 100% LOCALIZED.** Static checks succeeded, but no installed application or authenticated browser session was available. Source coverage is not equivalent to rendered UI coverage.

## 2. Existing architecture and what changed

The existing Admin runtime language mechanism is `adminweb/src/features/services/i18n.ts`, using `useAdminLocale` and inline `t(en, ar)` calls. Although the dependency manifest includes i18next packages, this UI already uses the custom hook; a parallel translation system was not introduced.

- Extended the existing hook with a single shared `useSyncExternalStore` state and a `text(key, params)` catalog resolver. Existing bilingual calls are retained.
- Added `adminweb/src/features/services/adminMessages.ts`, a 1,514-entry catalog of canonical English source messages and Arabic equivalents; English uses the canonical wording. Named interpolation preserves input data rather than translating it.
- Kept `tabibi_admin_locale` as the persisted browser preference. Initialize document `lang` and `dir` in `main.tsx` before React renders. `setAdminLocale` updates subscribers and the document direction. React hook test supplied; actual browser persistence is unverified.
- Existing language toggle remains in Admin navigation. Added language control in `components/auth/LoginPage.tsx` for pre-authentication use.
- `components/providers.tsx` adds Radix direction context, and aligns the toast corner with the selected language. Shared breadcrumbs, dialogs, sheets, tables and pagination use direction-aware presentation; sidebar/mobile navigation and command search were updated.
- `lib/format.ts` provides locale-aware date, time, relative time, numeric and currency formatting; `lib/queryError.ts` resolves known system error messages through the catalog. Known service mutation errors also pass through the catalog.
- Added 133 previously absent exact backend-error messages. The static `new AppError('literal', ...)` inventory has 173 occurrences, all with exact catalog entries. Dynamic/template errors and other error constructors are outside that exact-match measurement.
- Existing backend enum values, IDs, filters, database values, form payloads and permission checks are retained. Only display labels are localized. Bilingual catalog service names are used in booking summaries where existing source values support them. Names, user-authored reviews, report replies, document content, IDs and other user-entered values are not automatically translated.

## 3. Admin source coverage by module

| Area | Source reviewed / updated | Runtime status |
|---|---|---|
| Home and Overview | Header, KPI cards, attention, onboarding pipeline, growth, schedule, activity, charts | BLOCKED |
| Providers | Applications list/review, profile, documents, interview and status labels | BLOCKED |
| Patients | Patient list/detail, identity verification list/detail, statuses | BLOCKED |
| Services | Catalog, forms, details, categories, access applications, document decisions, practical assessment, question bank, exam builder and grading | BLOCKED |
| Bookings | List/details, status, actions, filters, date and service display | BLOCKED |
| Finance | Overview, provider balances, top-ups, ledger, commission, adjustments, reconciliation, reports, simulation journal | BLOCKED |
| Staff | Staff list/detail, creation, role labels and permissions | BLOCKED |
| Reports and complaints / reviews | Existing bilingual feedback UI reviewed by scanner; retained existing functionality and messages | BLOCKED |
| Notifications | Existing notification UI preserved, common controls and locale store shared | BLOCKED |
| Audit / profile | Audit log and staff profile display and security-related labels | BLOCKED |
| Authentication | Login and MFA enrollment/verification, recovery-code display and errors | BLOCKED |
| Shared layout | Navigation, breadcrumbs, command palette, theme switch, dialogs, pagination, labels and loading controls | BLOCKED |

The full per-file audit is `admin-localization-evidence/source-localization-inventory.csv`; route declarations are listed in `route-audit.csv` (28 rows including index/fallback declarations). These inventories are exhaustive for the scanner's source-file scope, not a claim that every interaction rendered correctly. No new route is invented for an absent module.

## 4. Automated source audit results

| Check | Actual result |
|---|---:|
| Admin source TS/TSX files scanned (tests excluded) | 217 |
| Catalog entries | 1,514 |
| Unique literal catalog references checked | 1,064 |
| Literal reference occurrences | 1,588 |
| Existing/added inline bilingual calls | 749 |
| Dynamic catalog call sites inventoried | 173 |
| Missing literal keys | 0 |
| Duplicate catalog keys | 0 |
| Empty catalog values | 0 |
| Placeholder mismatches | 0 |
| Invalid empty bilingual call arguments | 0 |
| TS/TSX parser diagnostics | 0 |
| Direct raw JSX text/display attribute candidates | 4 |

Evidence: `admin-localization-evidence/localization-audit.json` has the exact locations for all detected references, bilingual pairs, dynamic expressions, route declarations and remaining direct candidates. `backend-error-inventory.csv` lists exact static backend error locations. The scanner detects literal `adminText`/`adminMessage` references, direct JSX text, selected literal UI attributes, and inline `t(en,ar)` calls. It is heuristic: it does not prove translation of every conditional, computed string, prop value, server response, CSS pseudo-element, or runtime branch. Do not infer a 100% coverage percentage from these measurements.

### Four remaining direct literal candidates

- `components/auth/MfaVerifyForm.tsx:206`: `XXXX-XXXX-XXXX-XXXX` recovery code format example.
- `features/providers/components/ProviderApplicationDetail.tsx:946`: `https://meet.google.com/...` URL example.
- `features/services/components/PracticalAssessmentSection.tsx:750`: same URL example.
- `features/services/components/QuestionBankDialog.tsx:206`: `infection_control, triage` technical tag example. These are example identifiers rather than prose; changing their meaning or value is not required for localization.

### Important remaining risks / untranslated content

- `adminMessages.ts: resolveAdminMessage` retains unknown source text instead of inventing a translation. `i18n.ts: localizeMap` tries a formatted status label. Unknown backend enum/status values or new messages can therefore remain untranslated. The 173 dynamic references require runtime verification and targeted mappings; exact file/line inventory is supplied.
- `lib/queryError.ts: queryErrorDetails` returns server detail arrays; dynamic error details, MFA lockout templates (`adminapi/src/services/mfaService.js`), and other non-literal validation errors may require further localization. Exact known `AppError` strings are covered by the catalog, not every rendering path.
- Audit event labels and model names (`ActivityFeedCard`, `AuditLogsTable`), notification content, data-driven chart legends, form validation rules and backend-provided single-language service fields can contain source-language text. Do not auto-translate user-authored content; add actual bilingual fields or system-message mappings as necessary. Stored data is unchanged.
- No missing literal catalog key is not proof of no visible fallback keys or mixed-language UI. Full route/dialog/interaction visual testing, bidirectional content review and native-language copy review are outstanding.
- Existing report, review, financial and notification implementation limitations from earlier milestones are not repaired by translating their UI.

## 5. Actual executed checks

| Command / check | Result | Evidence |
|---|---|---|
| `node --experimental-strip-types --test tests/admin-localization-catalog.check.mjs` (adminweb) | PASS 5/5 | catalog-tests.log |
| `node scripts/audit-admin-localization.cjs ../admin-localization-evidence/localization-audit.json` (adminweb, global TypeScript via NODE_PATH) | PASS, zero scanner errors | localization-audit.log |
| `node --check` both changed Admin API JS files | PASS | backend-syntax.log |
| `npm ci --offline --ignore-scripts --no-audit --no-fund` | BLOCKED, ENOTCACHED: zod-validation-error | install-offline.log |
| `timeout 25s npm ci --ignore-scripts --no-audit --no-fund --fetch-retries=0` | BLOCKED, timeout 124 | install-online.log |
| `npm run test` (adminweb) | BLOCKED, vitest not found | test.log |
| `npm run lint` (adminweb) | BLOCKED, eslint not found | lint.log |
| TypeScript build/check (adminweb) | BLOCKED, TS2688 missing vite/client and/or node types | typecheck.log, build.log |
| `npm run build` (adminweb) | BLOCKED at tsc -b | build.log |
| `npm run test:r2` (adminapi) | BLOCKED, dotenv missing | adminapi-test.log |
| React shared-locale test (`adminLocale.test.tsx`) | NOT EXECUTED, Vitest unavailable | included source |
| Authenticated browser, all routes AR/EN, dark/light, desktop/tablet/mobile | BLOCKED | no fabricated screenshots |
| Actual API/Mongo data and permissions regression | NOT TESTED | no development database used |

Node v22.16.0 also produced engine warnings for dependencies requiring a newer Node release; install using a version satisfying the existing lockfile (e.g., a compatible current Node 22 release at least 22.22.2). No dependencies were upgraded. Parsing and pure catalog tests do not substitute for TypeScript/React/Vite integration.

## 6. Acceptance and next verification gate

Use a dedicated development Admin account and non-production database. Preserve the existing `.env` files separately. Install from existing lockfiles. Run full Vitest, lint, build, API integration checks. Manually exercise every route from `route-audit.csv` in both locales, including all modals, empty/error/loading states and actions for authorized roles. Switch language while forms and filters are populated, refresh, and verify persisted preferences and RTL/LTR. Test dynamic values and server errors identified in the inventories. No claim of 100% localization is justified until those checks pass and remaining issues are corrected.

See `ADMIN_HOME_DASHBOARD_REPORT.md` for the separate homepage-specific redesign. See `admin-localization-evidence/file-inventory.json` for the baseline byte comparison and exact changed files.
