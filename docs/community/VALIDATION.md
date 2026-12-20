# Feature 14 — implementation and validation ledger

Status: **implementation candidate; release gate NOT passed**. Code has been written across the four applications, but dependency installation and service/browser integration are not proven. No claims of zero vulnerabilities, completed runtime acceptance, or measured performance are made.

## Task ledger

| Task | Scope | Evidence/status |
|---|---|---|
| T01 | Audit & integration mapping | Static inspection of latest four source archives; reused existing auth and profile approval |
| T02 | Baseline & regression | Partial; dependency-limited tests |
| T03 | Independent MongoDB / Redis / R2 | Connection code and env examples; no live service test |
| T04 | Models/indexes | Separate Mongoose connection and collections; no live index creation test |
| T05 | Auth / permissions | Existing middleware plus profile approval; policy tests passed |
| T06 | Posts/public APIs | Implemented; HTTP contract not run |
| T07 | Likes/comments/replies/save/follow | Implemented; transaction/concurrency integration not run |
| T08 | BullMQ worker/Sharp/WebP | Code implemented; no live media upload or queue test |
| T09 | Reports/moderation | Admin routes and audit implemented; runtime pending |
| T10 | Notifications | Existing notification collections linked by durable outbox; delivery not run |
| T11 | Redis/search/ranking | Bounded cursor feeds and Redis candidate cache; no performance measurement; optional Atlas Search configuration |
| T12 | Community UI | Reference-inspired responsive code; no browser/visual acceptance |
| T13 | Landing/dashboard/home | Feature-flagged code integrations; mandatory onboarding retained; routing not verified live |
| T14 | Provider profile carousel | Public/private profile integration; no browser verification |
| T15 | Admin UI | Navigation, community reports, detail, remove/dismiss, category/SEO actions; no build/browser verification |
| T16 | SEO and privacy | Metadata, canonical post pages, sitemap and structured data implemented; no crawl test |
| T17 | Security/integration/regression | Partial static and unit verification; full security and E2E blocked |
| T18 | Performance/final delivery | Source packaging and setup guide; runtime/load targets not measured |

## Executed tests

| Suite | Passed | Failed/blocked | Total |
|---|---:|---:|---:|
| Community policy / wiring | 32 | 0 | 32 |
| Existing Client API selected regression | 136 | 13 | 149 |
| Existing Client Web selected regression | 113 | 0 | 113 |
| Existing Admin API selected regression | 1 | 8 | 9 |
| Existing selected regression total | 250 | 21 | 271 |

Community tests contain policy unit checks and four static wiring assertions, not real HTTP tests. Missing dependencies (mongoose, multer) caused the blocked regression tests. The static localization script passed; dynamic labels still require manual review. npm package registry access failed with `EAI_AGAIN` and the client API lockfile was not updated. Admin web build/tests, full dependency audits, live database/Redis/R2 integration, browser screenshots, and load tests were not completed. See attached raw logs in `evidence/`. No actual service credentials are included.

## Architecture decisions and limitations

- Main MongoDB remains the source of authentication and professional approval. The community uses an independent connection and its own collections. A lightweight public author summary is cached for 20 seconds; publication permission is checked against the core database, not the cache.
- Redis caches public feed candidate IDs, with a live visibility check on MongoDB reads; a deleted post cannot be fetched through an old candidate ID. This trades some database reads for visibility correctness. Previously rendered browser content and public media may persist briefly until refreshed or cleaned up; public R2 objects are deleted asynchronously by the worker. The sample cache control is 60 seconds.
- Likes are the supported reaction; no downvote action is exposed. Non-provider commenters are displayed using a generic public member label. Saved posts remain private. Following is community-specific. Reply depth and page sizes are bounded. Hot ranking is a simple stored recency/engagement score, not a personalized or Reddit-identical ranking engine.
- BullMQ handles media processing. Notifications and cleanup are delivered by a MongoDB transactional outbox polled by the worker to avoid loss between independent databases. A single worker deployment is recommended for the initial version; validate retries, duplicate delivery and crash recovery before scaling workers.
- Images are compressed into three WebP sizes. Inputs are private while staged but processed images are public; image privacy moderation is not automatic. There is no comprehensive medical misinformation classifier, malware audit, or OCR. Reports are sent to admins only; deletion is silent for authors, by design.
- Newly published and edited posts start noindex; staff with appropriate role can approve indexing. Public SSR and no-store fetching prioritize freshness over maximum CDN HTML caching.
- Default feature flags are false. Client API has new dependency declarations; original lockfile is retained until installation succeeds. The source ZIP does not reconstruct client public assets or original root files not supplied in the latest four archives. The overlay is safest for the real existing repo.

## Acceptance gates before production

All full builds and regression suites pass with dependencies installed; live HTTP permissions, ownership and concurrency tests pass; worker restart and media retention verified; actual admin report/delete flow verified; all main platform flows rechecked; Arabic/English and mobile/desktop visual review; private data exposure audit; measured p95 and database load; npm dependency audit and review. No gate is assumed passed based only on source inspection.

## Revision 2 update

The new [hardening report](HARDENING-REPORT.md) supersedes the numeric test totals above. Actual expanded test runner results: 328 passed, 24 dependency-blocked, 352 total. Community suite: 43/43. Confirmed source defects were fixed; the external npm DNS blocker persists. Runtime and production acceptance remain incomplete.
