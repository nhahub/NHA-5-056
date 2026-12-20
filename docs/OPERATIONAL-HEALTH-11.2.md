# Operational health and worker monitoring (Task 11.2)

This is an additive operational check, not a production acceptance certificate. No new package dependencies, migrations, credentials or asset changes are required. The old Client `/` and Admin `/api/v1/health` endpoints retain their original behavior.

## API probes (both APIs)

- `GET /health/live`: HTTP 200, `{"status":"alive"}`; the HTTP process is responding.
- `GET /health/ready`: HTTP 200 only if the existing default MongoDB connection is connected and its read-only ping succeeds; otherwise HTTP 503. The response is `{"status":"ready","checks":{"database":"ok"}}` or `not_ready` / `unavailable`. No credentials, addresses, exception text, or customer data are returned.
- Health does not prove transaction/index permissions, complete feature availability, schema migrations, or storage access. Optional Community and AI outages do not remove the core APIs from service.
- Checks are coalesced, cached for two seconds and bounded to two seconds per dependency. A hung dependency does not cause a new concurrent operation per probe. An existing operation may continue until the driver's own timeout; after it settles later probes can recover.

## Dedicated workers

In **your local Client API `.env`**, enable listeners for workers you actually run:

```dotenv
COMMUNITY_WORKER_HEALTH_PORT=5102
COMMUNITY_WORKER_HEALTH_HOST=127.0.0.1
VERIFICATION_WORKER_HEALTH_PORT=5103
VERIFICATION_WORKER_HEALTH_HOST=127.0.0.1
```

An empty port disables that listener (backward-compatible default). If deploying into containers, explicitly bind `0.0.0.0` only on a protected internal network, with ingress restricted to probes. Use distinct ports for replicas sharing a host. Start workers using existing commands `npm run community:worker` and `npm run verification:worker` from `apps/client/api`, only if their corresponding features are enabled and configured. A configured listener must bind successfully or the worker startup fails.

Worker `/health/live` and `/health/ready` use the same status contract. Community checks its default and Community MongoDB connections, BullMQ worker running/unpaused state and Redis ping, and a recently successful outbox cycle. Verification checks its default MongoDB, producer Redis, BullMQ consumer Redis and a recently successful dispatch cycle. Before the first successful cycle, after a top-level cycle error, or if no cycle succeeded within 120 seconds, readiness returns 503. Later successful cycles restore readiness. The threshold is an initial operational default, not measured against production workload. A temporarily busy AI service is not necessarily unhealthy; the separate AI `/health` endpoint is process liveness only. Worker liveness is not proof that every job succeeds. Individual job failures, retries, retention-cleanup failures, queue backlog/age, per-replica metrics and request-timer progress still require monitoring. Configure process supervisors and alerts independently; readiness should not trigger automatic job termination during an outage. Do not expose these health endpoints unnecessarily on public ingress.

## Unified command (project root)

```sh
node scripts/verification/check-operational-health.cjs --web --community --verification-ai
```

Omit flags for features not deployed. Without flags both APIs are checked. `--web` checks both web roots for HTTP 2xx only (not browser behavior). `--community` checks the Community worker. `--verification-ai` checks the Verification worker plus the AI HTTP process. Use the flags for all enabled features; otherwise they appear as `not_checked`, not ready. Defaults: Client API 5000, Admin API 5001, Client Web 3000, Admin Web 5173, worker ports 5102/5103, AI port 8002. Override actual addresses via the operator's shell environment (not the app `.env`): `CLIENT_HEALTH_URL`, `ADMIN_HEALTH_URL`, `CLIENT_WEB_HEALTH_URL`, `ADMIN_WEB_HEALTH_URL`, `COMMUNITY_WORKER_HEALTH_URL`, `VERIFICATION_WORKER_HEALTH_URL`, `AI_HEALTH_URL`. Set trusted HTTP(S) URLs with no credentials, query strings or fragments. Web redirects are not followed; target a known 2xx route if the root redirects. CLI exit 0: all selected checks passed; 1: one or more selected checks unavailable; 2: invalid arguments. The CLI does not load configuration files or contact unselected services. It never prints remote bodies or target URLs.

## Validation still required

Run `node --test scripts/verification/operational-health.test.cjs` from project root. Then test actual isolated services: stop/restart MongoDB, queue Redis, worker and AI process, observe readiness failure/recovery; run the real Community media/outbox and verification workflow. Test both workers with actual installed BullMQ/ioredis, multi-replica deployments, probes and shutdown. Test Community cache and rate Redis separately; inspect queue backlog, R2 read/write and IAM permissions, shared media staging, SMTP, ClamAV, Google, and real model inference with the existing isolated acceptance procedures. They are not proven by health checks and remain release gates.
