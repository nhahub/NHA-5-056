# Tabibi Go — Localization audit

**Scope:** uploaded Client V2 source snapshot; Arabic and English. **Static validation: PASSED. Actual page acceptance: BLOCKED.** No backend, booking business rules, database, or unrelated financial changes were made.

## Root causes and corrections

| Finding | Source evidence | Source correction |
|---|---|---|
| `patient.catalog.delivery.home` | Both languages contained `home_visit`, not `home`. `deliveryTypeKey()` emits `home` for the home/default case; both catalog components use its output. | Added `home` in both patient bundles; retained `home_visit`, `clinic`, and `online`. |
| `patient.profile.body` | Missing from both locale bundles despite PatientHome using it twice. | Added localized profile summary in both bundles. |
| `patient.profile.actions.backToProfile` | Existing label lives under `patient.verification.actions`, while verification calls the profile namespace. | Added the exact existing equivalent to `patient.profile.actions` for both languages; navigation now explicitly targets the localized patient profile and directional icon/margins follow direction. |
| `patient.nav` | Namespace exists in both JSON files. PatientShell called `useTranslations` before its own nested provider took effect; root provider exposes only `common`. | Moved translated shell into a child component below PatientLocaleProvider. |
| Additional missing namespaces | Provider applications, catalog, assessments, exam, practical and auth verification referenced messages absent in both locales. | Added required messages, status/enum labels and related catalog/filter keys. |
| Booking, chat and notifications | Booking text was selected from inline bilingual dictionaries, bypassing the existing localization mechanism. | Moved the shared dictionary and status labels to `common.booking`; migrated relevant booking components and selected inline labels. |

## Message loading architecture

`src/i18n/request.js` imports `common`, `auth`, `provider`, `patient`, and `public` dynamically by requested locale and returns the existing Africa/Cairo time zone. Its server loading model is preserved. Nested client providers replace the messages object rather than deep-merging it. Root supplies common; public supplies common/public/patient/provider; landing supplies common/public/patient; provider supplies common/provider; auth supplies common/auth. Patient workspace now uses `getMessages({locale: language})` for each supported locale and explicitly selects common/patient. `pickMessages` fails on missing namespaces instead of silently dropping them. PatientLocaleProvider also supplies Radix direction for in-place locale changes. Actual in-place navigation and server/client locale synchronization remain browser-unverified.

## Delivery values and data contract

The backend catalog service returns `doc.pricing?.deliveryType || "home_visit"`. The schema permits strings, rather than enumerating every stored value. The existing frontend mapping recognizes `home`/`home_visit` and default, `clinic`/`clinic_visit`, `online`/`teleconsultation`. The helper was extracted to a testable module and re-exported at the existing import path without changing its behavior. Both patient and provider catalog keys were checked. Live database delivery values could not be enumerated; unknown persisted values still follow the existing home default (not a newly added fallback). No claim is made that all production values conform.

## Scope of the automated audit

- All five namespace files in each language checked for structural leaf parity; **306 new keys per language**, **1,314 total leaf messages per language**; no existing English or Arabic message values changed.
- TypeScript AST scan checked 975 literal/conditional translation call keys in 338 source files; 101 dynamic call sites are inventoried in the test output. This is not proof of all possible dynamic values or runtime ICU interpolation.
- Six Node test groups passed, including finite delivery/status keys, profile, navigation, booking/document/setup labels and layout namespace selection.
- Patient and provider source paths reviewed include public catalog and details, profiles and verification, navigation, booking forms/statuses, applications, assessments, notifications and chat. Remaining dynamic translation call sites and legacy inline text need runtime confirmation; not all text has been proven localized.
- Validation does not suppress next-intl errors. The source fixes require real browser acceptance before the milestone is closed.

## Files and keys

See [added-key manifest](documentation/localization-added-keys.md) for every new key, [changed-file manifest](documentation/changed-files.txt) for exact files, and the supplied patch for source changes. Main areas: `src/messages/{ar,en}`, `src/i18n/pick-messages.js`, patient layout/shell/locale provider, patient verification, provider route constants, shared delivery helper, booking and service catalog components, `scripts/check-localization.cjs`, and `tests/localization.test.mjs`. TypeScript 6.0.3 was promoted from the existing lockfile resolution to a direct development dependency for the AST audit.

## Reproduce

```sh
npm ci
npm run test:localization
```

The audit was executed with the available global TypeScript using `NODE_PATH=$(npm root -g) npm run test:localization` because dependency installation was blocked. See the [actual test log](documentation/runtime-evidence/localization-test.log) and [runtime report](PATIENT_PROVIDER_RUNTIME_TEST_REPORT.md). No missing-message-free browser result is claimed.
