# T14B.04–05 — Secure patient camera capture checkpoint

Baseline: T14B.03 cumulative source. Patient-only, staged rollout. No actual cloud credentials, patient data or external services accessed. The existing two-document (front ID + selfie) review contract is unchanged.

## Implemented

- Authenticated patient QR session issuance, cancellation and owner-only status polling. One bounded MongoDB record per patient, 5-minute expiry with explicit expiry checks and TTL cleanup, 15-second issue cooldown, cryptographically random 256-bit secret stored only as a SHA-256 digest. The QR is generated locally with the existing qrcode dependency; its secret travels in the URL fragment rather than the query/path. The camera page clears the fragment from browser history and keeps credentials in memory. No third-party QR generator or new dependencies.
- The phone must already be signed in to the same patient account. This intentionally avoids bearer-only QR access. If login or refresh discards the fragment, sign in first and rescan (or issue a fresh code). The desktop QR uses the current HTTPS site origin, not an arbitrary host. An ordinary local localhost address cannot work between devices. A touch-device user can use the same-device camera flow.
- Dedicated bilingual camera page with explicit camera permission and a consent checkbox, video preview, JPEG capture using canvas, retake and submit, no gallery picker, track cleanup, local preview URL cleanup and desktop status polling at 3-second intervals while a QR session is active. The server requires an explicit capture-consent header, and records a server timestamp with the uploaded evidence. This is a limited acknowledgment, not complete biometric consent/legal compliance.
- Server authenticates the patient before parsing multipart; checks session ownership, expiry and secret. Sharp decodes and normalizes JPEG, caps input pixels and output dimensions, and strips metadata. R2 uses the existing private server-generated key and evidence digest flow. The existing draft transaction rechecks the QR session after the R2 write and consumes it atomically alongside document metadata. Replaced, cancelled, expired and already-used sessions cannot commit new evidence. Failed or ambiguous storage/DB writes retain the existing T14B.03 cleanup/reconciliation semantics.
- Server-owned capture provenance marker, enforced in the ordinary patient selfie upload routes and at new submission when the rollout switch is enabled. Old gallery-only unsubmitted selfie drafts must be recaptured when enabled. Existing approved patients and already-submitted review records remain on the original workflow. No change to provider verification, admin review API, community, bookings, existing role policy, manifests or existing deployment secrets.

## Test / enable procedure

1. Back up the T14B.03 checkout and use an isolated transaction-capable MongoDB environment and private R2 bucket. Keep existing local `public` assets and private `.env` files; they are not included in the archive. Apply both API versions from the cumulative baseline and run the T14B.03 preflight on an isolated database copy.
2. Default rollout is OFF. To test, add `PATIENT_CAMERA_CAPTURE_REQUIRED=true` to the Client API private `.env` and restart it. The Client API creates the capture TTL index on startup when enabled. The existing verification response exposes the policy to the web UI; no second frontend flag is required. Set false and restart to return to the former workflow during development; do not treat disabling the gate as a secure production fallback.
3. Configure a trusted HTTPS client-web origin accessible from both phone and desktop, with correct `CLIENT_PUBLIC_URL`/proxy/origin/cookie settings. Use synthetic accounts and synthetic test documents only. Avoid exposing private APIs or real identity data through an unaudited public tunnel. Install existing locked dependencies and start the four applications using the usual commands.
4. Sign in on both devices using the same patient account. Upload front ID, proceed to selfie, generate QR, scan, approve camera permission, capture and submit. Desktop should display receipt and permit final submission. Verify admin review receives the correct existing selfie document, and pending/approved status gates are unchanged.
5. Test another account, expired QR, cancellation, reissue, duplicate submit, two simultaneous captures, no camera permission, connection drop, refresh, rejected attempt and legacy draft, Arabic/English and iOS/Android/Desktop. Inspect real R2 private access and MongoDB transaction behavior. Confirm no unauthorized gallery upload/submission when flag is enabled. Do not enable in production before these gates and appropriate privacy review.

## Executed checks (local Node 22.16.0)

| Check | Result |
| --- | --- |
| New capture + existing patient submission/evidence tests | 33/33 passed |
| Targeted Provider and Community regression tests | 67/67 passed |
| Existing Client Web profile/request/localization tests | 22/22 passed |
| Changed API JS and capture API syntax | Passed |
| Five modified/new JSX/page files parsed with TypeScript parser | Passed |

Total executed test cases: 122 passing across three non-overlapping test commands. The new session tests use in-memory transaction/model/storage/Sharp doubles and pure policy checks, not live MongoDB or genuine decoded images. The existing web tests do not exercise the camera UI. No npm install, actual app build, browser tests, live camera, real R2, concurrency/load, real MongoDB or AI tests were performed here. Logs included in this directory.

## Remaining / limitations

- This is not proof of live capture, anti-spoofing or identity matching: a modified browser/API client can submit arbitrary JPEG bytes to the authorized capture endpoint. The session marker proves the server capture protocol was used, not genuine camera provenance. Liveness, face comparison, OCR, manual fallback and risk routing are still pending. Do not deploy to real patients on the strength of this checkpoint.
- Same-account mobile sign-in is an intentional security/usability trade-off. A no-login pairing flow would require a separate desktop-confirmed challenge design and testing. QR tokens last five minutes; lost confirmation can be recovered by reopening verification to read the saved draft. Accessibility alternative for users without camera or a second device remains to be designed.
- Back-side ID capture, document policy/versioning beyond current T14B.03, full retention/consent, malware screening, durable cleanup/outbox, actual network/browser validation and admin UI improvements remain. Per-account issuance is rate-limited; concurrent valid-token uploads may still perform duplicate image/R2 work before one transaction wins. Resource limits and upload-attempt throttling need a dedicated hardening checkpoint.
- Next: T14B.06–07 — front/back evidence and review integration, browser/device acceptance, recovery and accessible/manual alternative; T14B.08–12 — internal AI pipeline and advisory decisions. Then provider reuse, dynamic document intelligence, admin review, security/performance and final E2E. No AI or provider extension implemented in this archive.
