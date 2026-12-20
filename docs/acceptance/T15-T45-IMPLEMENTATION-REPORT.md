# Tabibi Go — UI, Catalog & Finance Candidate

**Baseline:** `Tabibi-Go-V2-T01-T14I.5-Full-Source.zip`. This delivery is cumulative and is not a final T45 release. It includes targeted T15–T27 improvements and a partial T28–T45 acceptance run. The original business workflows and verification engine are retained; there were no direct Community source changes. No live infrastructure or user device was modified.

## Implementation

- Admin login focus/spacing and reduced-motion handling; responsive service application review layout and tabs; remove two duplicate language switchers; patient/provider/verification search alignment; identity evidence guidance aligned to existing configurable front/back ID and selfie flow.
- Compact offer cards for patients, compact marketplace request/application cards for providers. Existing animated Radix details sheets retain full data and offer/selection controls, with focus restoration and responsive placement. No booking state transition changed. Existing direct-request detail sheet retained.
- Scrollable patient/provider sidebar navigation; collapsed patient submenu hover popovers were removed because overflow containers clip them. Expand the sidebar for nested links. Admin sidebar unchanged.
- Patient dashboard search/completion responsive sizing and accessible independently collapsible profile sections, keeping mounted form data. Provider service applications in a responsive grid.
- Service/category image upload from the Admin editor with optional existing HTTPS URL, preview, upload/error states, image removal and disabled submit during upload. New role-gated raw image route, dedicated public R2 catalog storage and private evidence credentials kept separate. Sharp bounds decoded pixels, normalizes to WebP and limits concurrency to two uploads per process. Optional service/category images propagated into client catalog and recommendations, service cards and category filters. Category art is a fallback where applicable.
- Additional authorized profile photos in Admin patient and provider lists/details and Client visit/chat views; fallback initials when unavailable. Patient chat response returns only first-party protected photo route, not object key. Public marketplace does not expose private patient photos. Whole-platform exhaustive rendered avatar audit not complete.
- Provider light/dark/system theme uses the existing transition helper and global 550 ms theme animation with reduced-motion handling.
- Finance continues to read the existing simulated transaction journal and provider balance from project APIs. Invalid finance filters now return a validation error rather than silently broadening the query; withdrawal requires a valid loaded balance; Admin clearly distinguishes global totals from filtered transaction rows. The simulation and legacy credits remain separate. No payment gateway or real-money functionality added.

## Executed evidence

| Suite | Baseline | Candidate |
|---|---:|---:|
| Client API | 308/317 | 309/318 |
| Admin API | 114/120 | 121/127 |
| Client Web | 144/145 | 148/149 |
| Admin Web | 12/12 | 14/14 |
| Python AI | 30/30 | 30/30 |
| Loopback AI HTTP | 7/7 | 7/7 |
| **Total** | **615/631** | **629/645** |

14 added tests passed. The 16 failing cases are the same dependency/module-load failures in the baseline: missing Mongoose, Multer, Sift, dotenv or TanStack Query. The regression process exited 1. These are not green acceptance results and are not skipped successes. No new failing test was observed in the executed suites. See `T15-T45-regression.log` for exact results.

Additional checks:
- TypeScript 5.8.3 source parser inspected 1,236 JS/TS/JSX/TSX source files before the final packaging step: zero parse errors; this is not semantic typechecking or a production build.
- Admin API dependency manifest and lock root consistency passed; `npm ci --offline --ignore-scripts --dry-run --no-audit --no-fund` accepted the lock resolution. No native pinned dependency installation was performed.
- Real image encoding with the container's Sharp 0.34.1 passed: 1600 × 1000 PNG → 1200 × 750 WebP, malformed image rejected. The project pins Sharp 0.35.6 from the supplied Client lock; that precise version still needs runtime validation.
- Final acceptance entry point plan executed successfully. Its run mode correctly returned exit 2 because the container has Node 22.16.0, below required 22.22.2. No Docker, MongoDB, Redis, full installed web dependencies, production build, or actual mobile/physical camera test was available. No claim of complete E2E, performance or security acceptance is made.

## Decisions and open risks

1. Public service artwork is not verification evidence. A dedicated public catalog bucket, scoped write credentials and HTTPS public origin must be configured in the eventual isolated environment. No real bucket upload was performed. The old image URL option remains usable. Cancelled or replaced uploads may leave unused public art; no automatic deletion was enabled to avoid removing referenced assets. A cleanup inventory/approval step is required.
2. Admin avatar signing and all new image paths must be validated against real R2 and actual browser CSP/CORS and access rules. Existing avatars with no image or broken URL fall back. Private evidence photos must not be substituted as public avatars.
3. Source-level responsiveness, transitions, accessibility, RTL and translations were improved in selected screens but are not visually certified across all routes. The provider theme uses the existing patient transition helper; no new dependency was added for animation.
4. Finance requires real isolated-database reconciliation of ledger and wallet totals, including refunds/settlements, before calling it complete. Production real-money functionality remains out of scope.
5. See `T15-T45-RELEASE-GATES.md` for the ordered task register and end-to-end test plan. Remaining T28–T45 gates include dependency installation/build, browser, DB and service integration, complete verification model validation, R2, security and load tests. The user requested that device tests be deferred until the final project-wide validation. Do not run against live patient data.

**Release status:** development candidate, not final T45 acceptance. `node scripts/run-final-acceptance.cjs --plan` lists the automated gates; `--run --install` is intended only for a clean isolated test copy with compatible runtime. The runner deliberately does not report a full release pass while live gates remain outstanding.
