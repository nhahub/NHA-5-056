# User and Technical Manual

Practical guide for patient, provider, staff and developer.

**DEPI 2026 · NHA-5-056 · Submission candidate**

## Public site and patient journey

![Original landing asset; not an application screenshot.](assets/home-care.jpg)

| Action | Expected behavior |
| --- | --- |
| Visit localhost:3000 | Arabic home; choose English to switch to /en. |
| Register / sign in | Follow the existing OTP and role flows; complete profile and identity steps as required. |
| Search | Select a service category or enter service and supported governorate/district. |
| Create request | Enter supported service, coverage and appointment information. |
| Review offers | Compare eligible offers, select one, continue to pending payment. |
| Manage booking | Use patient bookings, messages, notifications, feedback and reports. |

Use a dedicated demonstration account and fictional data. If the catalog or providers are empty, ask staff to verify the demo fixtures rather than creating fake production data.

## Provider and staff journeys

| Provider action | Expected behavior |
| --- | --- |
| Register as provider | Complete profile, upload required documents and submit application. |
| Verification | Staff review and interview/assessment as required; status shown in workspace. |
| Service access | Apply for approved catalog services; obtain service-specific access. |
| Marketplace | View eligible requests and submit an offer. |
| Visit management | Manage schedule, availability and assigned visits; update permitted visit states. |
| Communication | Use booking-scoped chat and notifications; review wallet/feedback. |

### Staff console

Open localhost:5173. Sign in using an authorized staff account and complete MFA. Review provider applications and patient verification, manage catalog and assessments, monitor requests/bookings and view financial journal and audit records according to permissions.

![Supplied staff dashboard crop; values are illustrative development data.](assets/admin-overview-reference.png)

## Developer quick start

Open the repository root in VS Code. Install Node 22.22.2+ (22.x), use four independent npm lockfiles, and configure isolated MongoDB and R2 credentials.

| Terminal directory | Command / address |
| --- | --- |
| apps/client/web | npm ci; npm run dev \| localhost:3000 |
| apps/client/api | npm ci; npm run dev \| localhost:5000 |
| apps/admin/web | npm ci; npm run dev \| localhost:5173 |
| apps/admin/api | npm ci; npm run dev \| localhost:5001 |

### Environment configuration

Copy each .env.example locally, never into a public commit as a real .env. Set both APIs to the same database name. Keep independent Client and Admin signing secrets, required internal review HMAC, and storage/email configuration. See docs/ORIGINAL_SETUP_GUIDE.md.

### Build and verification

Client Web and Admin Web: npm run lint and npm run build. Client API: npm run test:session, test:marketplace, test:payment, test:chat and other scripts in package.json. Admin API: npm run test:r2. Root: node scripts/source-audit.cjs after installing TypeScript dependencies.

> Do not run database resets or seed scripts against shared or existing accounts.

## Troubleshooting and safe demo

| Symptom | Resolution |
| --- | --- |
| MongoDB querySrv ECONNREFUSED | Check DNS and Atlas network access. Windows local workaround: DEV_GOOGLE_DNS=true with NODE_ENV=development if approved. |
| Port already in use | Stop only the conflicting process you own or use documented configuration. |
| FORMATTING_ERROR count / price | Check landing copy uses raw templates before actual count/price substitution; verify both locales. |
| Blank catalog | Check actual API response, published catalog and coverage; do not invent data. |
| 401 / 403 | Check session, role, verification and service access; do not bypass guards. |
| Payment decline | Use approved simulator-only test cards; retry on pending payment. |
| Missing images | Check public/images/landing and public/videos/landing; use /images and /videos URLs. |
| Build failed | Read exact diagnostic and fix scoped issues. Do not force dependency upgrades. |

### Demo safety

Use fictional accounts, dedicated development data and simulator cards only. Avoid real medical documents or card data. Never display environment secret values in the presentation.

For remaining bugs, record exact path, role, locale, expected/actual result, screenshot without private data, and reproduction steps.
