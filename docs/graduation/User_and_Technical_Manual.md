# User & Technical Manual

Safe setup, role-based workflows, configuration & troubleshooting

**DEPI 2026 · Task 13 source baseline · release candidate**



## 01. Before you start: safe project merge

Use a backed-up local copy; do not replace the owner’s private configuration or public assets.

### Merge procedure
1. Back up or commit the current project. Extract the final ZIP into a separate folder. Compare `reference/Baseline_File_Manifest.csv` with local source; inspect conflicts.
2. Copy/merge the source into your working folder without deleting files. Retain `apps/client/web/public` exactly where it is and retain all actual `.env`/`.env.local` files. The delivered source is intentionally not a complete local media/credential backup.
3. Use a separate disposable test checkout with no real `.env` files for acceptance scripts. Use synthetic patient/provider/staff records, isolated Mongo database names, Redis instances and R2 buckets. Do not run seed/reset/migration or destructive scripts against existing data.
4. Check supported runtimes and lockfile consistency. Inspect the code's existing environment templates; do not paste credentials into docs, frontend variables or public Git.
### Toolchain
Node 22.22.2+ in the 22.x line, Python 3.11, npm access, transaction-capable Mongo, Redis roles, optional R2/SMTP/ClamAV and AI model packages. Install/verify actual target versions. Feature flags remain optional.
```powershell
node --version
npm --version
python --version
node scripts/verification/check-dependency-locks.cjs
python scripts/verification/check-python-dependencies.py
```



**Source anchors:**

- `docs/acceptance/DEPENDENCIES-11.6.md`

- `docs/verification/Task-13-Final-Acceptance.md`



## 02. Install dependencies and configure applications

Fix the known Client API lockfile gate before trying a reproducible build.

### Connected test machine
In an isolated copy, resolve the Client API manifest/lock mismatch. The known missing lock roots are ioredis and bullmq. Review any npm errors and resulting lockfile change before installation; do not use --force or remove packages. Other three app manifest/lock roots were previously checked structurally, not installed in the audit environment.
```powershell
cd apps/client/api
npm install --package-lock-only --ignore-scripts
npm ci
```
From the project root, open each of the other app folders (`apps/admin/api`, `apps/client/web`, `apps/admin/web`) and run `npm ci`. Re-run the dependency lock checker and `npm audit` in each app with registry access. Review vulnerabilities instead of blindly forcing major updates.
### Environment
Both APIs must point to the same isolated core Mongo database. Configure independent Client/Admin secrets, correct proxy/base URLs, exact CORS origins, private evidence and catalog/community media bucket settings, and enabled feature-specific keys. Use `.env.example` templates and `reference/Environment_Variables.csv`. Never place API secrets in public browser variables.
### Python
```powershell
py -3.11 -m venv .venv-ai
.\.venv-ai\Scripts\Activate.ps1
python -m pip install -r apps/ai/verification/requirements-test.txt
```
Optional real model installation requires reviewed packages/weights and isolated test conditions. See the AI runbook.



**Source anchors:**

- `docs/acceptance/DEPENDENCIES-11.6.md`

- `apps/ai/verification/requirements-test.txt`

- `reference/Dependencies.csv`



## 03. Start all four applications and supporting services

Run separate terminals; use actual configured ports, not hardcoded assumptions.

Start your disposable Mongo replica set and Redis role instances first. If using approved isolated external R2/SMTP/scanner, verify configuration. The four app commands below are run in separate PowerShell terminals starting from project root.
```powershell
# Terminal 1
cd apps/client/api
npm run dev
# Terminal 2
cd apps/admin/api
npm run dev
# Terminal 3
cd apps/client/web
npm run dev
# Terminal 4
cd apps/admin/web
npm run dev
```
Client Web usually :3000; Admin Web :5173; Client API :5000; Admin API :5001. Read actual console ports (e.g. Next may choose :3001). Keep the proxies and exact origins synchronized. If optional feature flags are enabled, start dedicated worker terminals from project root:
```powershell
cd apps/client/api
npm run community:worker
# Separate terminal, same folder:
npm run verification:worker
```
Configure isolated AI service and its secret before starting verification. Avoid running more than one Community worker until shared-stage behavior is tested. Read readiness result, then exercise actual feature flow.



**Source anchors:**

- `apps/client/api/package.json`

- `apps/admin/api/package.json`

- `apps/client/web/package.json`

- `apps/admin/web/package.json`

- `docs/OPERATIONAL-HEALTH-11.2.md`



## 04. Community and AI configuration runbooks

Enable optional subsystems only in controlled test environments.

### Community
Align COMMUNITY_ENABLED in both APIs and public flags in both web apps. Configure separate Community database, evictable cache Redis and non-evicting queue/rate Redis. Dedicated `COMMUNITY_RATE_REDIS_URL` is optional; default rate store is queue Redis. Never use the cache instance for rate or jobs. Configure separate Community R2 and a private shared `COMMUNITY_MEDIA_STAGE`. Ensure Admin knows Community bucket for catalog isolation. Start the Community worker, then run its infrastructure check with authorized disposable resources. See docs/community/SETUP.md for the full original setup instructions; use your own approved endpoint and credentials.
### AI
Start in base quality-only mode, model flags false, with a private >=32-character service secret shared with Client API worker. For local isolated service, activate Python 3.11 environment and configure the AI process through its environment, then:
```powershell
cd apps/ai/verification
python -m uvicorn main:app --host 127.0.0.1 --port 8002 --workers 1 --no-access-log
```
Client API and worker `VERIFICATION_AI_URL` must target this actual private endpoint. Use VERIFICATION_AI_ENABLED and relevant provider/service flags only after review. For real models, install requirements-models.txt in approved isolated environment and validate exact dependencies/weights, set AI_FACE_ENABLED/AI_OCR_ENABLED when ready. Dockerfile exposes internal port 8000; map host port separately if using a container. Do not publish biometric endpoints or real patient data.



**Source anchors:**

- `docs/community/SETUP.md`

- `docs/verification/T14B.12-AI-Setup.md`

- `docs/verification/Task-13-Identity-Model-Acceptance.md`

- `apps/ai/verification/Dockerfile`



## 05. Patient journey

Use a disposable patient account for the graduation demonstration.

1. Open Client Web. Choose language; register as Patient and complete email/OTP verification using your approved test setup. Sign in and open profile.
2. Fill full name, birth date, gender, governorate and city/area. Add relevant care information if needed. Open Patient Verification; upload valid synthetic ID evidence, front and back if required.
3. When secure camera is enabled, select Use this device, accept capture consent and camera permission, take a selfie, preview/retake, confirm and wait for receipt. Use a physical camera only with consent. Alternatively use QR on a phone accessing the same trusted reachable HTTPS origin and account. Localhost cannot be scanned from another phone; use direct camera locally.
4. Optional AI consent is separate from final review. Submit verification; status remains pending until Admin approves/rejects. If rejected, follow reviewed evidence/resubmission instructions; assistance is optional where enabled.
5. Browse services/providers, use recommendations as suggestions, create open request or direct request. Review received eligible offers, select one, then choose supported payment method. Use documented simulation card only. Confirm booking details, chat when eligible and respond to time proposal if needed.
6. Track provider visit progression. On completion, review or report through the owned booking. Read notifications, view history and payments. Community: browse, like/comment/save/report when authorized; cannot publish.
### What to check
Arabic/English, responsive layout, pending/verified status, correct request/offer/booking links, failure messages, privacy and logout. Never use actual cards or production patient identity documents in a demonstration.



**Source anchors:**

- `apps/client/web/src/app/[locale]`

- `apps/client/api/src/routes/patient.routes.js`

- `docs/verification/TASK-12-SAME-DEVICE-CAMERA.md`



## 06. Provider journey

Complete professional approval before applying for official service access.

1. Register as Provider, verify email and sign in. Enter profile, profession, availability, covered location and required professional documents. Submit general application. Complete interview/review as requested. Optional AI advisory does not replace staff approval.
2. After stage-1 approval, open available services and choose an official catalog service. Upload the service's required documents, submit access application, respond to missing information and complete practical assessment if required. Confirm scheduled practical appointment or request reschedule. Wait for service-specific approval.
3. Open requests/schedule. View only eligible public requests and targeted direct requests; send offer, withdraw/reoffer while allowed, or accept/decline/counter direct request. Do not attempt another provider's request or unapproved service.
4. Review assigned booking and schedule. For eligible booking, communicate with patient, propose a time if needed, then progress on-the-way, arrived, start and complete using server-approved transitions.
5. Review wallet/finance, simulated earnings and withdrawal; legacy balance/commission is separate. Inspect notifications, reviews, reports and profile. Use approved Community publication after professional approval: create non-sensitive educational post, upload image, respond to interactions, observe moderation policies.
### What to check
Stage 1 alone does not allow offering an unapproved service. Rejected or revoked access is not eligible. Confirm duplicate offers/payment/completion cannot create duplicate records. Never post private health/identity details publicly.



**Source anchors:**

- `apps/client/web/src/app/[locale]/(provider)`

- `apps/client/api/src/routes/providerWorkspace.routes.js`

- `apps/client/api/src/services/providerEligibility.service.js`



## 07. Admin journey

Use least-privilege synthetic staff accounts for reviews and operational tasks.

1. Sign in to Admin Web with approved test staff credentials and MFA where required. Inspect dashboard and role permissions. Create/manage professions, service categories and published services with price/requirements; verify public discovery reflects changes.
2. Open provider applications, review current evidence, request/handle interview and make professional approval decision. Open service applications separately; review scoped evidence, schedule practical assessment, record result and decide service access. Only authorized scopes may act; revocation may require reauth.
3. Open patient verification queue. Inspect private signed evidence and optional sanitized AI checks. Do not treat `prechecks_passed` as identity approval. Decide approve or reject using human review. Handle assistance/resubmission under appropriate permission if enabled.
4. Review patient requests, bookings and financial views. Check ledger and simulated journal separately. Review reports, ratings and Community moderation; act only under granted scopes. Inspect audit logs and staff management according to permissions.
### What to check
Wrong-role and wrong-permission requests fail. Current evidence/revision is reviewed, not stale material. Decisions appear on Client. Finance changes are traceable and coherent. Community moderation hides removed content and does not expose sensitive records. The supplied dashboard image is a historical reference only, not a test of the new running UI.



**Source anchors:**

- `apps/admin/web/src/features`

- `apps/admin/api/src/routes/index.js`

- `apps/admin/api/src/middlewares/authorize.js`



## 08. Health, build and regression commands

Health checks are diagnostic; full acceptance has additional gates.

### Health and build
```powershell
node scripts/verification/check-operational-health.cjs --web --community --verification-ai
node scripts/verification/run-release-gates.cjs --plan
```
Omit flags for features not deployed. A ready API confirms a limited DB ping, worker ready indicates recent cycle/dependencies, AI /health confirms process only. Do not use them as end-to-end proof. In clean extracted test copy without actual .env and supported runtime, after dependency repair:
```powershell
node scripts/verification/run-regression.cjs
node scripts/verification/run-release-gates.cjs --run
```
The guarded release runner can install with explicit --install and execute disposable loopback Mongo/Redis with --local-services and required port settings; read source/runbook first. It deliberately returns incomplete status unless future full acceptance exists. For manual builds, run `npm run lint` and `npm run build` in each frontend. Use isolated public origin/config, not production credentials.
### Camera troubleshooting
HTTP localhost may allow webcam; QR needs reachable trusted HTTPS. Check OS/browser permission, busy camera, device availability, secure context, feature flags, authenticated same account and private R2. Inspect capture expiry and retry/cancel status, not raw capability logs. If no usable camera, follow supported assistance/review policy. Avoid disabling browser certificate validation.



**Source anchors:**

- `scripts/verification/check-operational-health.cjs`

- `scripts/verification/run-release-gates.cjs`

- `docs/verification/TASK-12-SAME-DEVICE-CAMERA.md`



## 09. Real AI model acceptance and recovery

Use the existing guarded acceptance tools, not production identities.

### Isolated acceptance
Review `Task-13-Identity-Model-Acceptance.md` and `Task-13-Final-Acceptance.md`. Obtain independently labelled, consented, representative fixtures outside the repository. Use private approved weights, Python 3.11 and exact pins. Keep model service loopback/private. Set `TABIBI_AI_MODEL_ACCEPTANCE=isolated-consented-fixtures` and `VERIFICATION_AI_SECRET` privately (same as local service). Do not print real secret or evidence paths publicly.
```powershell
python scripts/verification/check-python-dependencies.py --models
python scripts/verification/identity-model-acceptance.py --manifest "D:\IsolatedAI\fixtures.json" --port 8002
python scripts/verification/identity-cohort-acceptance.py --manifest "D:\IsolatedAI\cohort.json" --port 8002
```
Cohort manifest entries include front, selfie, optional back, fullName, birthDate and independent expected check labels. A zero runner exit means measurements collected under its checks, not model accuracy accepted. Compare rates and unknowns to approved targets, do not use actual patient data. Optional offline `active-liveness-pilot.py --consent` is experimental and not the integrated verification flow.
### Recovery
If model dependencies absent, checks return unavailable/manual review. If worker unavailable, inspect durable queue and current record state; use documented recovery, not manual DB edits to approve. Verify evidence digest, storage access, current revision, consent and lease. Do not expose raw OCR or biometric data in logs. Escalate privacy/security issues and retain audit trail.



**Source anchors:**

- `docs/verification/Task-13-Identity-Model-Acceptance.md`

- `docs/verification/Task-13-Final-Acceptance.md`

- `scripts/verification/identity-cohort-acceptance.py`



## 10. Troubleshooting and rollback

Do not delete data, queues or local media to conceal a blocker.

| Symptom | Investigate / safe action |
| npm ci fails | Client API missing lock deps; resolve in connected isolated copy; inspect package versions |
| Next port 3000 busy | Read console port and align proxy/public/CORS; avoid killing unrelated processes |
| API readiness 503 | Check Mongo connection, DB name, credentials and replica set; inspect sanitized logs |
| Community unavailable | Verify all feature flags, separate DB, Redis roles, worker and scoped R2/stage |
| AI unavailable | Check private URL/secret, worker cycle, base/model deps, consent/current evidence; manual review |
| Camera inaccessible | Check secure context, OS/browser permission, hardware, flag; local current-device vs HTTPS QR |
| Signed evidence missing | Check owner/staff permission, object key/scope and expiry; do not make evidence public |
| Balance inconsistency | Review canonical profile piastres and ledger; read-only reconcile; no blind data edits |
| UI media missing | Restore owner’s original public folder, do not alter source asset paths |
### Rollback
Back up current source/config and review database compatibility before rollback. Disable optional feature flags if unsafe; restart compatible app/worker versions together. Keep review history, evidence and queues; do not flush or delete automatically. Use the recorded manifest to identify file changes. For deployment incidents, preserve sanitized diagnostics, limit access and obtain authorized remediation.



**Source anchors:**

- `docs/OPERATIONAL-HEALTH-11.2.md`

- `docs/UPLOAD-PROTECTION-11.4.md`

- `docs/verification/Task-13-Final-Acceptance.md`

