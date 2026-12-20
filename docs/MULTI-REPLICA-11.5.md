# Multi-replica consistency — Task 11.5

## Implemented

- Request reminder, direct-request expiry/offer closure and unpaid-booking cancellation now commit each state change and its in-app notification records in a MongoDB transaction, with snapshot reads and majority writes. A compare-and-set filter checks the selected request's current state, expiry, recipient/response and timestamp (when present). Booking cancellation checks its state and scheduled time. A competing worker that loses the guard reports no success. A notification write error aborts the entire transition, enabling a future retry. Existing reminder windows, batch sizes, statuses, text and recipient rules remain.
- Client API ensures the existing notification event-key unique index before starting request timers. Existing notification uniqueness across both API and worker processes remains necessary.
- Community outbox claims one row at a time with an atomic native MongoDB update, unique claim token and a five-minute lease based on the database clock. The success/retry writes are fenced by claim token and unexpired lease. Failed events back off; abandoned claims become eligible again. This is **at-least-once**, not exactly-once delivery: an external effect can occur before a crash or lease expiry. Existing idempotent event keys and removed-post cleanup semantics are retained. No new user-facing data deletion behavior introduced.
- Community worker shutdown stops new outbox iterations and waits for the active iteration and BullMQ worker before closing connections, with a five-minute process shutdown deadline. Both Community model definitions retain identical schemas, adding optional outbox lease metadata only. No data migration required for existing rows without a lease.

## Deployment requirements / unresolved risks

- MongoDB must be transaction-capable (replica set or suitable sharded deployment); no non-transactional fallback. Verify indexes on a disposable copy first, including existing duplicate event keys. All replicas must use the same database/collections and compatible configuration. Upgrade worker replicas together; old worker code does not respect new leases. Keep clocks synchronized for request scheduling. Request scans still run per enabled API instance; row-level guards provide consistency, not a cluster-wide scan singleton. For large installations, measure transaction cost, contention and backlog; a persistently malformed expiry/booking row can block part of the bounded batch. No live load test completed.
- Outbox lease duration and shutdown deadline are initial five-minute defaults; lease expiry does not cancel an already-started external operation. Monitor processing times and lease loss. Existing retry semantics remain; no exactly-once guarantee for R2 effects. Old in-flight worker code may ignore leases; stop/drain it before rolling out this worker change.
- **Do not horizontally scale the Community media pipeline yet.** `COMMUNITY_MEDIA_STAGE` must resolve to a common staging filesystem visible to API and media worker (or keep both on the same host with a common stage directory). Use one Community worker process until the staging design, image processing/expiry races and R2 partial-write/recovery are validated. BullMQ's existing job locks and verification AI's existing durable row leases remain; this task does not redesign them. An expired image job and an in-flight/stalled processor can still race; this is a release gate. No claim of distributed storage reservation or exactly-once external writes.
- Task 11.4 per-process upload concurrency and approximate filesystem headroom are not global byte quotas. Distributed permanent R2 storage quotas, shared-volume reservation, multi-process upload concurrency, cross-host staging, real ClamAV/R2/Redis and load testing remain separate gates. Do not use production credentials in tests.
- Client Web, public asset paths, Redis/BullMQ configuration, package manifests/locks and environment files untouched. All existing project files retained. Existing runtime cleanup policies remain unchanged (they are not source-file removal).

## Verification

Offline tests (from project root):

```sh
node --test scripts/verification/multi-replica-regression.test.cjs
```

Live acceptance (only in a clean test copy without .env files, with dependencies installed and a disposable loopback replica set):

```powershell
$env:TABIBI_LOCAL_MULTI_REPLICA_TEST='1'
$env:TABIBI_TEST_MONGO_PORT='27017'
$env:TABIBI_TEST_REPLICA_SET='rs0'
node --test scripts/verification/multi-replica-mongo.integration.cjs
```

This optional suite uses two independent timer processes and two Mongo connections, creates only randomly named synthetic fixture DB records, and retains the fixture DB (no explicit deletion). It is registered in the guarded release runner and skipped by default. The offline suite exercises simulated atomic writes/transaction rollback, not the real MongoDB driver or server. Live suite not executed in this environment.
