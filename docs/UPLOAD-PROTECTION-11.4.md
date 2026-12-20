# Upload protection (Task 11.4)

This change preserves every existing project file and route. No new upload formats or video upload endpoint are introduced. The current user-facing upload paths accept images, with PDF allowed for evidence. Static local Client Web public assets remain outside this release as requested.

## New admission limits

| Scope | Limit | Enforcement |
|---|---|---|
| Authenticated Client multipart uploads | 50 admitted attempts / account / fixed 24-hour window from first attempt | Existing Mongo `authratecounters` collection, separate HMAC namespace, atomic majority-acknowledged update, Mongo server clock |
| Each existing Client upload | 5 MiB file, one file per request; declared HTTP body max 5 MiB + 128 KiB | Existing Multer limits + early declared-size guard; chunked requests still rely on Multer and ingress limits |
| Client uploads per API process | 8 active requests; 2 per account | In-process admission guard, not distributed concurrency |
| Generic legacy disk uploads | 500 MiB and 1,000 files per user directory, conservative two-upload headroom | Directory inspection, rejects unexpected links/entries; not atomic across replicas or other writers |
| Legacy disk / Community staging | 256 MiB minimum free capacity, plus 5 MiB headroom | Filesystem check before write; approximate and subject to concurrent writes |
| Admin catalog | Existing 8/min plus 100 admitted attempts / staff / 24-hour fixed window | Existing distributed Mongo rate counter; 4 concurrent requests per API process before raw parser; existing 2 active image processors retained |

A Client account has a worst-case 250 MiB/day of admitted raw file input in one fixed window; Admin has 500 MiB. Smaller files, invalid admitted requests, smart preflight, multipart reports without files and failed storage requests count as full attempts. No refunds. The next window is measured from the first admitted attempt (not midnight); bursts around boundaries and credential rotation can reset the effective allowance. All replicas must share Mongo and the same access-token secret (at least 32 characters for Client); no automatic local fallback on counter outage. The limits do not imply an exact daily bandwidth limit (headers, derived images, and refused traffic are not counted).

## Validation and storage

- Complaint attachments now pass the existing evidence scanner before R2, including fail-closed production scanning. Existing document and capture scanner paths stay unchanged. Avatars and public Catalog/Community images retain decoded image normalization/pixel limits; Community rejects mismatched magic bytes before staging and queue submission. Signature checks alone cannot prove an image safe.
- Private R2 helpers reject public bucket or credential reuse when matching public settings are present. Community checks distinct HTTPS S3/public origins, dedicated bucket/key, and free stage space. Production Community worker/API need the private bucket/key identifier in their environment for the comparison (never send secrets to clients). The worker's existing processing and retirement paths use the same configuration guard. Catalog isolation from previous tasks is retained. Set least-privilege bucket-scoped R2 tokens, keep evidence private, and separately verify R2 policies; config checks cannot verify cloud ACLs.
- Existing deletion/replacement/retirement behavior is unchanged; this task adds no deletion of existing assets, records, files or dependencies. No real storage data was accessed.

## Deployment gates

1. Use a clean test copy, install dependencies, and verify the existing `authratecounters` TTL index and `admin_rate_counters` index. Test real Mongo atomic updates across two API replicas, including outages, window expiry, duplicate insert races and authenticated uploads with actual Multer/Sharp.
2. Confirm every role can complete verification and required document replacements within the allowance. Tune limits after observing legitimate usage; all values here are conservative initial engineering defaults.
3. Configure and verify isolated R2 buckets, actual credentials and ClamAV on a private network. Test benign and unsafe fixtures, quota exhaustion, malformed multipart, concurrent requests and low-capacity disk/stage in a disposable environment.
4. Enforce bounded upload body size, request/idle timeouts, per-volume filesystem quotas and connection limits at ingress. Local counters release on response close; downstream work can outlive a disconnected client. Shared-stage handling and cross-replica concurrency require Task 11.5. Directory checks are advisory under concurrent writers. Windows/filesystem support for `statfs` must be checked on target host.
5. A strict lifetime aggregate quota for all R2 objects is NOT implemented: document versions, report evidence, derived Community images, orphaned objects and existing records require an authoritative storage inventory and atomic reservation/reconciliation policy. Do not automatically delete medical evidence or history to enforce a quota. Review retention requirements and approve a quota policy before implementing it. Current admission limits reduce abuse but do not cap total historical cloud storage.

## Offline verification

```
node --test scripts/verification/upload-protection.test.cjs scripts/verification/admin-distributed-rate-limit.test.cjs
```

These are dependency-isolated tests using a synthetic atomic Mongo double, synthetic filesystem and R2 configuration, plus static integration checks. Live services, real multipart processing and load acceptance remain pending.
