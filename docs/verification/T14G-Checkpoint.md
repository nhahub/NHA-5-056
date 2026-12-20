# T14G — Performance & failure recovery (development checkpoint)

Baseline: `Tabibi-Go-V2-T01-T14F.3-Full-Source.zip`. The existing four applications, review policies, pilot feature flags, and Community source are preserved. No production systems or real identity data were contacted.

## Implementation

- The dedicated verification worker now checks outstanding BullMQ work before admitting more jobs. A single dispatcher targets at most 12 outstanding deliveries (including active, delayed and paused work); a rotating fair-share budget serves patient identity, provider identity and professional document lanes. Existing over-capacity work is drained rather than deleted. MongoDB remains the durable work ledger, queue payloads contain IDs and kind only, and stable job IDs preserve deduplication. This is a **single-dispatcher** capacity policy, not an atomic global admission limit across replicas. Run exactly one dedicated worker/dispatcher for the pilot; do not scale replicas until distributed admission control is verified. The Community queue is unchanged.
- The Python service still accepts at most one inference at a time. It returns an explicit `503` capacity marker and `Retry-After: 30` if already busy. The identity and document workers distinguish that marker from ordinary upstream errors, release their own lease, refund that claim attempt and schedule a 30-second retry. A 24-hour consent/work-age boundary still limits deferrals. Ordinary transport/model HTTP failures retain the existing three-claim retry policy. Failed model checks within a valid response remain advisory/manual review, not automatic approval.
- Completion, retry and busy-deferral writes now recompute the consent-age and live-lease guards at the time of each write. Document results additionally require unexpired advisory metadata. An expired claim cannot publish a result after the work window, nor replace a newer claim. Document dispatch excludes future-dated consent. These are database predicates, not a substitute for live race testing. They do not cancel native processing already underway when consent is withdrawn.
- Both background paths share a bounded JSON reader (16 KiB identity, 4 KiB document) that cancels response streams on overflow or failure. The dedicated worker uses a four-connection Mongo pool with 10-second server selection and 30-second socket timeouts, and a five-second Redis producer command timeout; the BullMQ consumer retains its required unlimited request retry setting. These defaults require infrastructure measurement.
- The AI Docker image now configures a 180-second native inference watchdog and an HTTP liveness health check. If enabled, the watchdog terminates the isolated Python process with exit code 70 rather than unlocking while a hung native task still runs. A supervisor/restart policy must restart the process. A Python thread watchdog cannot guarantee recovery from all native deadlocks, e.g. a call holding the GIL. `/health` adds a non-sensitive busy flag; it is **liveness only**, not model readiness. Standalone Python defaults to watchdog off unless configured; accepted values are 0 (debugging only) or 30–210 seconds. Model loading remains lazy; the first load may exceed the pilot deadline. Pre-stage licensed weights offline and measure cold start before using real data.
- Worker shutdown now stops fetching immediately, allows active work and dispatch to settle, and exits with failure if shutdown exceeds 270 seconds. Durable leases support recovery after interruption. A supervisor must allow the grace period or accept lease-based recovery (existing lease length 10 minutes). No new npm or Python dependency added.

## Local pilot upgrade

Apply the overlay only to T14F.3, or extract the full cumulative archive. Preserve local `.env`, public assets and private storage. Use synthetic accounts and isolated infrastructure. Follow `T14B.12-AI-Setup.md` and `T14F.3-Checkpoint.md` with the following additional settings:

```dotenv
# apps/ai/verification/.env — private local container configuration
AI_INFERENCE_DEADLINE_SECONDS=180
```

Rebuild the AI image. If testing with Docker, replace only your own stopped pilot container (do not stop Community or unrelated AI containers); keep the existing private environment configuration and any approved offline model cache. Example for a fresh container name/unused port:

```powershell
docker build -t tabibi-verification-ai:t14g apps/ai/verification
docker run -d --name tabibi-verification-ai-t14g --restart unless-stopped --env-file apps/ai/verification/.env -p 127.0.0.1:8002:8000 tabibi-verification-ai:t14g
Invoke-RestMethod http://127.0.0.1:8002/health
```

The default image is quality-only; the experimental model build flag from T14B.12 remains available, with unresolved model dependency/licensing gates. Keep the worker and AI flags off until ready to test. Run one `npm run verification:worker` from `apps/client/api`, using the dedicated non-evicting Redis instance; do not flush Redis or remove queue records to recover work. The restart policy handles process exits, not arbitrary unhealthy states. Use external monitoring and a bounded supervisor restart policy in a real deployment. Existing pending reviews remain manually reviewable when the worker is down.

## Actual validation

| Suite | Passed / run |
|---|---:|
| Client API selected verification, provider, patient profile and Community regressions | 156 / 163 |
| Admin API selected review, concurrency, staff and privacy regressions | 83 / 83 |
| Client Web selected profile, request, registration and privacy regressions | 28 / 28 |
| Python AI service (unittest) | 22 / 22 |
| Total | 289 / 296 |

The seven failed cases are all `MODULE_NOT_FOUND: mongoose` in the pre-existing patient profile matching tests. They are not passing tests. Ten newly added cases (seven Node and three Python) passed. The new tests cover bounded admission, lane rotation, empty lanes, capacity response discrimination, retry updates, current lease predicates, bounded response reads, watchdog configuration/arming/cancellation, and concurrent synthetic HTTP busy/recovery. The watchdog exit is mocked; the HTTP concurrency test runs against the in-process FastAPI app with a synthetic inference function. Four changed/new JavaScript implementation files passed `node --check`. Python tests use installed local libraries, not a freshly resolved pinned Docker image. Test logs are under `docs/verification/T14G-*-tests.log`.

## Remaining acceptance gates

No real BullMQ/Redis, MongoDB, R2, ClamAV, Docker, browser/camera, full dependency installs, production build, model weights, performance/load benchmark or multi-replica failure simulation was run here. Verify job count semantics against the installed BullMQ version, durable recovery after Redis loss, worker restarts and lease expiry, concurrent reviewer and withdrawal races, backpressure under sustained interactive preflight load, cold model startup, memory/CPU caps, shutdown grace, and non-impact on booking/Community. The 12-job queue target, timeout values and one-inference policy are conservative pilot choices, not measured throughput. Queue admission is bounded but durable Mongo backlog is not globally capped; measure indexes and consider per-user admission/operational backlog limits before scale. Existing raw-document retention/erasure, scanned PDF processing, model calibration and active liveness are unresolved release gates. No pilot was enabled automatically. Continue T14H live integration/E2E and T14I final acceptance; do not consider this production-ready.
