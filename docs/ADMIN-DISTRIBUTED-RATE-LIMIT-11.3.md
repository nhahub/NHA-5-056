# Admin distributed rate limits — Task 11.3

The Admin API now uses the existing MongoDB dependency for all five rate-limit policies; no additional Redis instance or dependency is needed. Every replica must use the same `MONGO_URI`/`MONGO_DB_NAME`, `JWT_SECRET`, rate-limit settings, and proxy trust topology. No existing application data is migrated. The only new collection is `admin_rate_counters` with an `expiresAt` TTL index. The counter window is set atomically using MongoDB's clock and the generation of that window. HMAC keys avoid storing raw IP/staff identifiers. TTL only removes expired counter records; it is not the enforcement mechanism. Secret rotation resets the rate-limit namespace.

| Policy | Identity | Existing limit |
|---|---|---|
| Global | resolved IP (IPv6 subnet grouping via express-rate-limit) | 300/10 min by default (`RATE_LIMIT_GLOBAL_MAX`) |
| Login | IP | 20 failed/15 min |
| MFA | IP | 30 failed/15 min |
| Reauthentication | staff ID | 10 wrong passwords/15 min |
| Catalog media upload | staff ID | 8 requests/min |

Pending requests count, completed successes are refunded only for policies which previously skipped successes; aborted requests remain counted. A refund is asynchronous and cannot affect a new generation. A failed refund leaves a conservative count until expiration and logs a fixed warning without DB details. A database or key failure yields an operational 503, never an in-memory fallback. Health endpoints mounted before the `/api` limiter remain accessible. 429 responses expose the rate limit headers and Retry-After. Existing `TRUST_PROXY` hop setting is unchanged; a deployment must prevent direct backend access and spoofed forwarding headers. The middleware uses Express's resolved `req.ip`, not raw forwarded headers. This change does not prove the proxy topology is safe.

## Deploy safely

- Back up and use an isolated staging environment first. Use MongoDB with update-pipeline support (4.2+) and a production-supported version compatible with the installed driver; use a replica set for production. Ensure the app DB account can read/write `admin_rate_counters` and that the provisioning role can create its TTL index. Use consistent secrets and configurations on all replicas, and deploy all replicas together (mixed old/new processes have different counters).
- Run `npm run db:indexes -- --check` inside `apps/admin/api` with the intended staging config. If missing and after reviewing results, run `npm run db:indexes` with the approved provisioning role; then repeat the check. This existing tool creates missing indexes, never drops indexes. It checks all registered models, not only this collection. Do not run it against production without reviewing permissions and pending changes.
- Majority-acknowledged counter writes add DB traffic (at least one write per `/api` request). Timeout budget is 2.5 seconds per driver operation; duplicate first-upsert retries are bounded at three attempts. Benchmark latency, storage, connection pools, index readiness and concurrent traffic in staging. A datastore outage intentionally returns 503 for protected API requests, including global requests; do not deploy without testing this availability tradeoff.
- The existing health readiness endpoint checks Mongo connectivity, not collection permissions or rate-counter write success. Test this separately. The existing `express-rate-limit` dependency is retained, including its IPv6 normalization helper.

## Verification

Run in a clean test copy without real `.env` files:

```
node --test scripts/verification/admin-distributed-rate-limit.test.cjs
```

For the live gate, start a disposable loopback replica set, install Admin API dependencies, and set the following variables (PowerShell example):

```powershell
$env:TABIBI_LOCAL_ADMIN_RATE_TEST='1'
$env:TABIBI_TEST_MONGO_PORT='27017' # replace with your disposable replica-set port
$env:TABIBI_TEST_REPLICA_SET='rs0'
node --test scripts/verification/admin-rate-mongo.integration.cjs
```

The live test uses two independent Mongo clients and two ephemeral loopback Express listeners, a unique synthetic database, and no actual app credentials. It checks shared cap, window rollover, and stale refund. It performs no explicit deletes; synthetic rows expire by TTL. It is also wired to the opt-in local services release gate. Passing isolated tests is not a live acceptance or load-test certificate. No changes to Client Web or local `public` media paths.
