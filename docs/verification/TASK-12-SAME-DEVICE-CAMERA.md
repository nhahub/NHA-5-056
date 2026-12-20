# Task 12 — Patient same-device camera verification

## Scope and behavior

Baseline: Task 11.8 release candidate. This task enhances the existing secure patient selfie step, not the ID document upload, identity approval, AI or provider onboarding rules. When secure capture is enabled, the patient sees two responsive choices: **Use this device** (primary) and **Use another device** (QR). The former is not restricted to touch devices and needs no staff acknowledgement. The latter uses the existing one-time pairing capability and remains available on a reachable HTTPS origin. Both share the existing authenticated capture API, consent header, private R2 document pipeline and five-minute session rules.

Same-device capture stays inside the current verification wizard: create session → explicit consent → browser permission → camera preview → take selfie → review or retake → secure upload → receive original `documentId` → continue. The session capability and preview remain in memory; no localStorage, sessionStorage, URL fragment or gallery input is introduced for the direct route. The QR route still uses its existing fragment mechanism and authenticated owner checks. The UI stops the media tracks on capture, cancellation, and unmount. Cancellation uses the existing backend endpoint, and the status poll remains available to recover an upload receipt when a network response is lost. A cancelled camera UI may still need a server cancellation confirmation or session expiry. Navigation buttons are disabled while the secure capture is active. This is camera acquisition, not biometric liveness or proof of genuine capture provenance.

## Local activation (no deployment needed)

Use a separate test copy, preserve your existing `.env` and `apps/client/web/public` folder, and merge without deleting files. Install and configure the existing dependencies/services following the Task 11.8 guide. The production-readiness blockers from that task still apply.

In your **Client API** environment (`apps/client/api/.env`), review and set:

```env
PATIENT_CAMERA_CAPTURE_REQUIRED=true
```

Restart the Client API and Client Web. The feature flag intentionally stays opt-in in the provided template; if it is false, the original file-upload selfie route is unchanged. Do not enable against live patient accounts before isolated acceptance, since arbitrary uploaded selfies are no longer valid evidence when secure capture is required.

Open `http://localhost:3000` (or the actual local Client Web port), sign in to a disposable patient account, complete the required profile and ID steps, then choose **Use this device camera**. Chromium-based desktop browsers generally allow camera access on HTTP localhost; a real webcam, camera permissions, and a supported secure browser context are still required. The backend, configured private R2, database, and other required services must be functioning to complete the upload. The same inline flow is available on a compatible mobile browser accessing trusted HTTPS. No public deployment or tunnel is needed for same-device desktop capture.

| Origin | Current device | QR handoff |
|---|---|---|
| HTTP localhost / 127.0.0.1 | If browser exposes camera in secure context | Disabled |
| HTTPS localhost / 127.0.0.1 | If trusted and camera permitted | Disabled |
| Plain HTTP LAN IP | Generally unavailable | Disabled |
| Trusted reachable HTTPS (LAN, test tunnel or deployed site) | If camera permitted | Available; phone must reach the same origin and sign in to the same account |

No public URL, tunnel, certificates, R2 credentials, or other deployment infrastructure is provisioned by this change. An HTTPS URL is not proof that a phone can actually reach the site. Do not expose real patient data through a public test tunnel.

## Acceptance checklist (fresh disposable fixture)

- Desktop: verify direct choice is enabled on HTTP localhost; QR is disabled; grant and deny permission, test no-camera and busy-camera scenarios.
- Consent required before opening camera; capture and retake; confirm preview, upload and same wizard/ID draft retained.
- Cancel before permission resolves, during preview and during upload; verify tracks stop, server status reconciles, and new attempts respect cooldown.
- Check expired sessions, foreign authenticated account, replay, and response-loss receipt recovery.
- Mobile: test trusted HTTPS on Android and iOS; check responsive AR/EN, RTL and dark mode. Use the QR flow with a separate device that can reach the HTTPS origin.
- Verify private document metadata, pending patient submission, Admin review and legacy/provider workflows. No automatic identity approval is introduced.

## Tests and current limitations

Run from project root in a clean test copy:

```powershell
node --test apps/client/web/tests/patient-same-device-task12.test.mjs apps/client/web/tests/verification-assistance-t14i5.test.mjs apps/client/web/tests/identity-recovery-t14i3.test.mjs apps/client/web/tests/verification-privacy-t14f2.test.mjs
node --test apps/client/api/tests/patient-capture-t14b05.test.cjs apps/client/api/tests/patient-verification-t14b.test.cjs
node apps/client/web/scripts/check-localization.cjs
python scripts/verification/live-guards.test.py
```

For actual browser acceptance, follow the disposable fixture and storage-state safety requirements in `T14H.2-Live-Validation.md`. The updated harness runs inline current-device acceptance by default in live mode. Set `TABIBI_LIVE_BROWSER_TEST=disposable-patient-fixture`, `TABIBI_TEST_WEB_ORIGIN=http://localhost:3000` (or trusted loopback HTTPS), `TABIBI_DESKTOP_STATE`, and `TABIBI_FOREIGN_STATE`. State files must be outside the repository, and the patient fixture must have front/back evidence and no selfie. Set `PATIENT_ID_BACK_REQUIRED=true` in this particular pilot fixture. Run `python scripts/verification/browser-capture.integration.py --live --locale en`, and repeat on a fresh fixture for `ar`. For the existing QR browser test, use `--live --qr`, a trusted local `https://tabibi.test` origin (the harness maps this exact hostname to loopback), and add the separate `TABIBI_PHONE_STATE`. Configure the local test HTTPS certificate and origin explicitly; no certificate validation is disabled. This QR test uses separate browser contexts, not a physical phone. The script refuses external origins and is not a deployment tool.

Recorded Task 12 checks: 16/16 targeted frontend unit/static tests, 33/33 isolated API tests, 7/7 Python browser guard unit tests. Localization audit passed (1,848 literal/conditional call keys; 192 dynamic sites still require separate review). Actual Chromium probe was blocked by environment policy (`ERR_BLOCKED_BY_ADMINISTRATOR`); live browser acceptance refused missing disposable fixture opt-in. Actual webcam, real R2/MongoDB, QR cross-device test and production build are not certified. Task 11.8 dependency and production acceptance gates remain outstanding.
