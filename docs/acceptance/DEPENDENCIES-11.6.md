# Dependency preflight and isolated installation (Task 11.6)

This candidate is not yet install/build certified. Preserve the original project, all existing files, credentials and Client Web `public` folder. Use a **new clean extracted test copy** without real `.env` files for every command below. Do not use a real database, cloud storage or existing node_modules directory. Do not delete any existing project files. No automatic dependency upgrades, forced audit fixes or peer bypasses are approved.

## Prerequisites

- Node **22.22.2 or newer within 22.x**, already required by the release runner and Admin Web jsdom dependency. Windows x64 is the expected local architecture; optional native packages are platform-specific.
- Python **3.11.x** for the AI service; use a dedicated virtual environment. The model bundle is experimental and optional.
- Working npm registry access and sufficient disk space. Review any custom npm registry settings locally; do not expose tokens or `.env` contents.

From the clean project root in PowerShell:

```powershell
node --version
npm --version
npm ping --fetch-retries=0
node scripts/verification/check-dependency-locks.cjs
```

The structural check is read-only and is expected to block the current Client API lock. It does not replace npm resolution or verify package archives.

## Repair the existing Client API lockfile (explicit local action)

The manifest already declares `ioredis: ^5.4.1` and `bullmq: ^5.34.0`. Both root lock declarations and installed-package records are absent. Do not remove these libraries: the Community and Verification workers require them. Resolve their actual versions/transitive dependencies with npm on a connected machine. Do not hand-write package hashes or substitute versions from another app.

In the clean copy only, preserve a backup and generate the lockfile:

```powershell
Push-Location apps/client/api
Copy-Item package-lock.json package-lock.before-11.6.json
npm install --package-lock-only --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'Lock resolution failed; stop here.' }
# If Git is available, review this diff (exit 1 indicates differences):
git diff --no-index -- package-lock.before-11.6.json package-lock.json
Pop-Location
node scripts/verification/check-dependency-locks.cjs
```

Inspect changes to existing versions, peer dependencies, platform-specific optional records, registry origins and integrity hashes before accepting the lock. No unrelated dependency removal or major upgrade is authorized; retain the backup. If npm reports a resolution conflict, investigate it instead of using `--force` or `--legacy-peer-deps`. The optional Tailwind WASM bundle in Client Web also warrants review if targeting WASM: static metadata references four bundled dependencies without separate records, but the Linux x64 npm dry-run passed. Do not transplant records from Admin Web, which uses a different Tailwind release.

## Verify installation and audit separately

After review of the generated lock, run the following in each of the four app directories (`apps/client/api`, `apps/admin/api`, `apps/client/web`, `apps/admin/web`). Run in a fresh test copy without existing `node_modules`: npm ci can replace that directory. Do not run in the original working project.

```powershell
npm ci --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'Installation failed; stop and inspect.' }
npm audit --json
npm ls --all
```

Audit may return nonzero for vulnerabilities; retain output and review affected dependency paths before proposing fixes. A network error is not a clean audit. Validate native Sharp modules on each intended deployment platform. Do not run `npm audit fix --force`.

## AI test environment

From the clean root with Python 3.11 installed:

```powershell
py -3.11 -m venv .venv-ai-test-11-6
& .\.venv-ai-test-11-6\Scripts\python.exe -m pip install -r apps/ai/verification/requirements-test.txt
& .\.venv-ai-test-11-6\Scripts\python.exe -m pip check
& .\.venv-ai-test-11-6\Scripts\python.exe scripts/verification/check-python-dependencies.py
$env:TABIBI_TEST_PYTHON = (Resolve-Path .\.venv-ai-test-11-6\Scripts\python.exe).Path
```

For the separate approved model environment, install `requirements-models.txt` plus `requirements-test.txt` and run the pin check with `--models`. This is not model certification or a fully resolved transitive Python lock. Check model licensing, weights and runtime compatibility separately. Do not modify the global Python environment.

## Next release gate

Once lock resolution, actual installation and the pinned Python environment pass, run `node scripts/run-final-acceptance.cjs --run` from the clean copy. It now includes a structural lockfile guard and the Python pin check; full build/lint/regression and isolated live integration remain separate acceptance criteria. Use the user-managed original Client Web public folder in the isolated copy for visual acceptance. Keep all actual `.env` files at the original location; use synthetic service credentials only in dedicated live-test setup as documented. The runner deliberately cannot certify production readiness by itself.
