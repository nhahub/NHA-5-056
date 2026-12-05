# Tabibi Go — Patient and Provider runtime test report

**Milestone acceptance: BLOCKED.** Source fixes and automated non-browser validation have been completed. Actual page testing was attempted but the supplied application could not be started in this environment.

## Executed evidence

| Check | Result | Evidence |
|---|---|---|
| Initial localization audit (before fixes) | FAILED | Missing source keys and namespace scope defect identified |
| Final localization scan | PASSED | 975 literal/conditional call keys; 338 source files; 101 dynamic sites inventoried |
| Localization unit tests | PASSED | 6/6 |
| Theme initializer VM tests | PASSED | 9/9 |
| Dependency installation | BLOCKED | npm registry DNS EAI_AGAIN; offline npm ci ENOTCACHED for zod-validation-error 4.0.2 |
| Development server | BLOCKED | `npm run dev`: `next: not found` |
| Production build | BLOCKED | `npm run build`: `next: not found`; no successful compilation |
| Actual Chromium initial connection | BLOCKED | `net::ERR_BLOCKED_BY_ADMINISTRATOR` at localhost:3000/services |
| Live backend / dedicated development account availability | BLOCKED | No reachable development instance or dedicated test sessions available |
| Browser console and screenshots | BLOCKED | No application page rendered |
| Live booking data mutation, authorization, database workflow | NOT TESTED | No real development backend/account; no mock substitution or production changes |

Node 22.16.0 / npm 10.9.2. Actual logs are included under `documentation/runtime-evidence/`. The browser probe is an actual Chromium invocation, not a mock screenshot or claim that the app rendered.

## Page acceptance matrix

| Page | Arabic RTL | English LTR |
|---|---|---|
| Public services | BLOCKED | BLOCKED |
| Service details / provider listings | BLOCKED | BLOCKED |
| Patient home / dashboard | BLOCKED | BLOCKED |
| Patient navigation | BLOCKED | BLOCKED |
| Patient profile | BLOCKED | BLOCKED |
| Patient verification / Back to Profile | BLOCKED | BLOCKED |
| Patient requests / booking forms | BLOCKED | BLOCKED |
| Patient bookings / booking details | BLOCKED | BLOCKED |
| Patient notifications / chat | BLOCKED | BLOCKED |
| Provider dashboard | BLOCKED | BLOCKED |
| Provider profile | BLOCKED | BLOCKED |
| Provider services | BLOCKED | BLOCKED |
| Provider applications / details | BLOCKED | BLOCKED |
| Provider bookings / visits | BLOCKED | BLOCKED |
| Provider notifications / chat | BLOCKED | BLOCKED |

## Acceptance criteria

| Requirement | Static/source test | Actual application |
|---|---|---|
| patient.catalog.delivery.home | PASSED | BLOCKED |
| patient.profile.body | PASSED | BLOCKED |
| patient.profile.actions.backToProfile | PASSED | BLOCKED |
| patient.nav | PASSED | BLOCKED |
| Patient and Provider localization | PASSED for literal-key scan and covered finite domains | BLOCKED |
| Namespace selection | PASSED for unit coverage | BLOCKED |
| Arabic RTL / English LTR | Source direction configuration inspected | BLOCKED |
| NextThemesProvider warning | Client-rendered script path removed; source diagnosis | BLOCKED |
| Light / dark / system | PASSED (initializer VM) | BLOCKED |
| Persistence | PASSED (initializer reads storage) | BLOCKED |
| Browser console | NOT TESTED on rendered app | BLOCKED |
| Production build | — | BLOCKED |

## Re-run in a functioning development environment

Retain your existing local environment configuration (the delivered ZIP deliberately excludes `.env`). Use the original API on its configured development port and a non-production database, and dedicated development accounts. Do not put secrets into reports or screenshots.

```sh
npm ci
npm run test:localization
npm run test:theme
npm run build
npm run dev
```

The additional `tests/browser_smoke.py` uses real Playwright navigation. Install Python Playwright and its browser (`pip install playwright`, `playwright install chromium`). Save two real authenticated development browser storage states outside source control, using Playwright codegen or your own safe test setup. Set these environment variables:

- `TABIBI_BASE_URL` (defaults to http://localhost:3000)
- `TABIBI_PATIENT_STATE` and `TABIBI_PROVIDER_STATE`: paths to dedicated authenticated storage states
- `TABIBI_SERVICE_ID`, `TABIBI_BOOKING_ID`, `TABIBI_PROVIDER_BOOKING_ID`, `TABIBI_APPLICATION_ID`: existing development resource IDs
- `TABIBI_CAPTURE_SCREENSHOTS=1` only when the test accounts contain no sensitive personal data
- Optional `TABIBI_TEST_OUTPUT`: directory for results and screenshots

Run `python tests/browser_smoke.py` with the server running. Its coverage checks response status, locale/direction, related console messages and uncaught errors, the verification back button, and persisted theme values after refresh. It does not verify the full booking transaction or initial pre-paint timing, does not exhaust all form/chat interactions, and does not replace manual visual and real account workflow checks. Confirm theme switching from the actual UI, pre-paint behavior, in-place locale switching, complete booking forms, notifications and chat, and repeat in production mode before signing off. Screenshots must be real captures; none are included because no real page could render.

## Delivery and remaining risks

Frontend ZIP and patch are based on the uploaded snapshot, not a verified remote Git branch. Neither archive supplied Git history. No remote push, production access, database mutation or backend edits were performed. The wider booking/authentication/UI milestone is not certified by these localization/theme changes. Dynamic translation calls, unknown stored delivery values, actual browser warning removal and hydration remain open verification items.
