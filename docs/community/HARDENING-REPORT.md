# Tabibi Go Community — hardening and validation, revision 2

**Release status: not certified for production.** This revision fixes confirmed source defects and adds stronger checks. It does not claim that dependency-blocked or live integration checks passed.

## 1. Changes made

| Area | Finding and repair |
|---|---|
| Community composer | `initialCategory` was referenced outside its scope, causing a ReferenceError during render for any role. It is now an explicit prop with a default. |
| Provider feed navigation | Remount feed when the provider URL parameter changes; search now respects the provider filter. |
| Edit form | Use a null sentinel for loading existing content instead of replacing intentional empty input with stale content. |
| Private feed | Reset private feed mode on sign-out; do not expose report action before ownership state is known. |
| Provider photos | Reuse platform photo URL normalization and display an initial on image error. |
| UI integration | Add the existing public footer to community routes; fix shell width and avatar cropping. |
| Identifiers | Normalize hexadecimal IDs and reject duplicate image IDs even when case differs. |
| Save vs moderation | Insert bookmark and update a post moderation fence in one MongoDB transaction, preventing a new bookmark from committing behind a concurrent removal. Runtime concurrency remains to be tested. |
| Database reads | Add bounded query timeouts to community comments and admin lists. |
| Cache | Batch author-summary cache writes; confirm single-flight fallback and fail-closed writes with Redis unavailable. |
| Media | Extract real image conversion into a reusable tested module, retain object key on retry, reject invalid keys, limit pixel count, restrict formats, strip metadata, and produce three sizes. Producer commands have a bounded timeout. |
| Validation | Add standalone infrastructure read checks, opt-in disposable MongoDB/BullMQ/R2 probes, and a clean-install/build/audit runner. |

The existing professional profile approval remains the publishing condition. Service approval and practical assessments remain unrelated. Reports and moderation deletion still produce no author notifications. No existing core verification, booking or payment logic was changed in this revision.

## 2. Actual results in this environment

Node 22.16.0; npm 10.9.2. The source archive lacks Client Web public assets and installed npm dependencies. A fresh `npm ping` again returned `EAI_AGAIN` for registry.npmjs.org; no dependency installation was possible.

| Executed check | Passed | Dependency-blocked / failed | Total |
|---|---:|---:|---:|
| Community policies, hardening, wiring and image tests | 43 | 0 | 43 |
| Client API all discovered unit test files (excluding community suite) | 156 | 14 | 170 |
| Client Web all discovered unit test files | 128 | 1 | 129 |
| Admin API all discovered unit test files | 1 | 9 | 10 |
| **Total Node test runner results** | **328** | **24** | **352** |

The expanded suite includes previously omitted tests; counts are not directly comparable to the first delivery. All 24 failing entries report missing packages (`mongoose`, `multer`, `sift`, `dotenv`, or `@tanstack/react-query`), including whole test files that could not load. They are not counted as passed. No assertion failure was identified among the executed tests, but that does not establish that the blocked tests would pass with dependencies installed. The Community suite ran against the preinstalled **Sharp 0.34.1** available here, rather than the project's pinned Sharp 0.35.6. Real conversion tested three WebP sizes, metadata removal, transparent small images, invalid formats, and the pixel limit. Cache outage tests ran without Redis and do not validate the live Redis protocol. Some other tests are static source assertions. The six auth-flow checks pass, including a new feature-enabled routing check.

Static localization check passed. Ten community UI source modules transpiled without syntax errors and the targeted undefined-name check passed. These are not a full Next.js/Vite build or a visual review. Community JS syntax checks passed.

Raw logs: `evidence/recheck/`.

## 3. How to complete remaining gates on the developer workstation

1. Merge the updated overlay into the original repository without deleting anything. Back up or commit first. Keep the original public assets and `.env` files.
2. From the repository root, run `node .\scripts\validate-community.cjs --sync-lock`. This copies four apps without secrets to a temporary folder, performs dependency installation, executes unit tests and frontend builds, runs npm audits, and records results outside the repository. The only original source-tree write is the Client API lockfile, and only after a successful installation when `--sync-lock` is explicitly passed. Unit tests run with feature flags off for legacy behavior plus a targeted enabled-mode test; builds enable the community. Builds use an unavailable dummy upstream: if build-time fetching requires the API, rerun against an isolated fixture API. The script does not start servers or use production medical data. It is new and has been syntax-checked here; full execution requires npm access.
3. In the original repo's `apps/client/api`, run `npm ci` after lock synchronization (or `npm install` if synchronization has not yet succeeded), `npm run test:community`, and `npm run community:check-infra`. The infrastructure check is read-only. Its Redis checks expect the local policies configured earlier. For managed services, validate policy separately if `CONFIG GET` is disabled.
4. With explicitly disposable community infrastructure, `npm run community:probe` performs actual Mongo transaction/index, BullMQ worker round trip, and WebP/R2 PUT/GET/public download/delete probes. It uses randomly named temporary objects and attempts cleanup in `finally`. It never accesses the core database. If a probe is interrupted or cleanup fails, use the printed suffix to inspect only its disposable resources. No probes have been run here.
5. Configure the four apps and start the worker using `SETUP.md`. Run `scripts/community-smoke.cjs` only with isolated fixture accounts and databases (the script requires explicit opt-in). Then perform browser review, load testing with k6, notification delivery/retry checks, concurrency tests, and regression tests of all platform flows. Do not use real medical data in fixture testing.

## 4. Remaining limitations

- The client API lockfile still needs regeneration with real npm access. Do not fabricate it or bypass integrity checks. Full dependency and security audits, framework builds, live MongoDB/Redis/BullMQ/R2 integration, browser review, E2E and measured performance remain unverified.
- The original public assets, full repository root, and secrets were not included in the supplied four source archives. The full-source archive cannot replace the original repository. The cumulative overlay is the recommended delivery.
- Public images are generated before publication and have unpredictable object keys, but the public R2 development endpoint is not a private quarantine. Use private staging and a reviewed public delivery design for production. Image cleanup is asynchronous, and old public CDN/browser copies may persist temporarily. Do not publish sensitive clinical data; text checks cannot guarantee privacy compliance or detect all misinformation.
- Existing notification outbox processing assumes an initial single worker deployment. Multi-worker crash/lease recovery and rate-limit behavior under Redis eviction require further validation. No guarantee of zero vulnerabilities is made.
