# Feature 14 — Tabibi Go Community | Setup and handoff

This is an implementation candidate based on the four latest supplied application archives. It is not a production-certified release. Read `VALIDATION.md` before enabling it. The preferred delivery is the overlay ZIP, merged into the existing repository without deleting existing files. The full-source ZIP contains all four supplied applications, but the client `public/` directory was not supplied. Keep your original `public/`, root files, and `.env` files. Back up or commit your local changes first. Neither delivery contains actual `.env` files.

## 1. Configuration

Use your existing application `.env` files, **append or update only these new variables**. Do not replace old MongoDB, authentication, R2, or payment settings. Keep real passwords and keys local. For production, use separate least-privilege database users and a private network for Redis. The two development Redis instances already exist; use `docker start tabibi-community-cache tabibi-community-queue` if stopped.

Client API (`apps/client/api/.env`):

```dotenv
COMMUNITY_ENABLED=true
COMMUNITY_MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/tabibi_go_community
COMMUNITY_REDIS_URL=redis://127.0.0.1:6381
COMMUNITY_QUEUE_REDIS_URL=redis://127.0.0.1:6382
COMMUNITY_R2_ENDPOINT=https://487baff5f71a2362ec28b87b0c232fce.r2.cloudflarestorage.com
COMMUNITY_R2_BUCKET=tabibi-go-community-media
COMMUNITY_R2_PUBLIC_URL=https://pub-e04c5f7e34cd4f69a7d135d1a3bd7635.r2.dev
COMMUNITY_R2_ACCESS_KEY_ID=<local-key>
COMMUNITY_R2_SECRET_ACCESS_KEY=<local-secret>
COMMUNITY_ATLAS_SEARCH=false
```

Percent-encode special characters in the database password. The R2 endpoint must not contain the bucket suffix. `COMMUNITY_MEDIA_STAGE` is optional; if set, the API and worker must have access to the same private directory, not a public directory. The upload queue must not use the evicting cache Redis. Community write throttling now uses the non-evicting queue Redis by default; optionally set `COMMUNITY_RATE_REDIS_URL` to a dedicated `noeviction` Redis instance. Do not use the cache instance (even a different logical Redis database). Run the infrastructure check before enabling writes; if the hosting provider denies CONFIG GET, verify its eviction policy externally. Distinct DNS names alone do not prove isolation. A dedicated counter instance is preferred for production to avoid queue contention. The worker must use the same client API main-database configuration for existing notifications.

Admin API (`apps/admin/api/.env`):

```dotenv
COMMUNITY_ENABLED=true
COMMUNITY_MONGODB_URI=<same community database URI or a separate authorized database user>
# Match Client API; required for catalog image upload isolation when Community is enabled.
COMMUNITY_R2_BUCKET=tabibi-go-community-media
COMMUNITY_R2_PUBLIC_URL=https://pub-e04c5f7e34cd4f69a7d135d1a3bd7635.r2.dev
```

Client Web (`apps/client/web/.env.local`, or your existing environment file):

```dotenv
NEXT_PUBLIC_COMMUNITY_ENABLED=true
```

Admin Web (`apps/admin/web/.env`):

```dotenv
VITE_COMMUNITY_ENABLED=true
```

Existing account/session email checks continue to apply. The medical approval check for publication is the existing `ProviderProfile.isApproved`; service approval is not checked.

## 2. Install and start

Run in separate PowerShell terminals from the project root. The client API has new dependencies, but its lockfile could not be regenerated in this environment (npm DNS failure). The first `npm install` below is required to synchronize it. Review the generated lockfile before committing. The other three applications retain their original lockfiles.

```powershell
# Terminal 1 — client API
cd apps/client/api
npm install
npm run test:community
npm run dev
```

```powershell
# Terminal 2 — worker (same environment as client API)
cd apps/client/api
npm run community:worker
```

```powershell
# Terminal 3 — admin API
cd apps/admin/api
npm ci
npm run dev
```

```powershell
# Terminal 4 — client web
cd apps/client/web
npm ci
npm run dev
```

```powershell
# Terminal 5 — admin web
cd apps/admin/web
npm ci
npm run dev
```

Check the actual configured port numbers. With the default client API port 5000, public feed smoke check:

```powershell
Invoke-RestMethod 'http://localhost:5000/api/community/posts?limit=12'
```

The database connection is lazy and creates the community collections and indexes on first use. Grant the community database user index/collection creation rights. The existing owner role can access the moderation module; other staff must receive the community permission and re-authenticate if the existing session requires a refresh. Post authors get likes and comment notifications, but not report or moderation notifications.

## 3. Search

The default MongoDB text index does not require Atlas Search. To enable optional Atlas Search, create a search index named `community_posts_search` on the `tabibi_go_community.community_post` collection using `atlas-search-index.json`. Wait for the index to be ready, then set `COMMUNITY_ATLAS_SEARCH=true`. This configuration uses a general analyzer; validate Arabic search quality using real non-sensitive content. The free tier does not guarantee dedicated performance isolation.

## 4. Local staging verification (do not use production medical data)

Use disposable test databases for both the core system and community, and a separate test media bucket. Create active patient, pending provider, approved provider, and authorized admin fixture accounts through existing processes. Do not use real medical records. Confirm client and admin APIs run on ports 5000 and 5001, or adapt the script. Set the fixture session credentials in PowerShell environment variables (the smoke script expects compatible bearer credentials).

```powershell
$env:COMMUNITY_TEST_ALLOW_MUTATIONS='DISPOSABLE_LOCAL_FIXTURE'
$env:COMMUNITY_TEST_PROVIDER_TOKEN='<fixture token>'
$env:COMMUNITY_TEST_PENDING_TOKEN='<fixture token>'
$env:COMMUNITY_TEST_PATIENT_TOKEN='<fixture token>'
$env:COMMUNITY_TEST_ADMIN_TOKEN='<fixture token>'
node scripts/community-smoke.cjs
```

The smoke test mutates only the explicitly selected local fixture databases. It has not been executed here. Check separately: revoked approval, concurrent mutations, worker restart and retry, report delivery only to authorized staff, media cleanup, private saves across sign-out/sign-in, same-origin session checks, deep links, mandatory onboarding, current theme and language, old booking flow, admin delete while other users browse. Manually review the reference-inspired layout with the original client public assets restored. Run client and admin `npm run build`, `npm run lint`, and the app-specific test scripts after installing dependencies. Run `k6 run scripts/community-load.js` against a disposable local environment only; the sample is a read-only 5–20 VU initial load test, not proof of production throughput.

## 5. Production and rollback

Keep flags false until the acceptance checks pass. Set frontend flags at build time. In production, use a real community media domain, private upload staging shared with the worker, TLS Redis, a dedicated persistent `noeviction` queue service, separate cache service, controlled ingress, dependency audit, backups, monitored queue and MongoDB limits, and a documented moderation/privacy process. Do not upload raw patient images or documents to the public media bucket. Basic text privacy filters and EXIF stripping do not detect all personal data, especially within image pixels. No automatic clinical review or OCR is implemented. Indexing is off for new posts until approved by admin; Google indexing is not guaranteed.

To roll back, disable all four feature flags, rebuild frontend apps, and stop the community worker. Keep the original medical system and existing storage configurations. Do not drop collections or delete buckets as part of rollback. Existing saved source and local env files are required for a full restoration.

## Revision 2 — additional validation commands

See [HARDENING-REPORT.md](HARDENING-REPORT.md). From the original project root:

```powershell
node .\scripts\validate-community.cjs --sync-lock
```

After successful lockfile synchronization, from `apps/client/api`:

```powershell
npm ci
npm run test:community
npm run community:check-infra
```

Optional **disposable community infrastructure only** (creates and removes synthetic test objects):

```powershell
npm run community:probe
```

These commands do not constitute proof of full E2E acceptance. The feature remains a release candidate until all gates in the hardening report pass.
