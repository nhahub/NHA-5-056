# Tabibi Go — Theme runtime compatibility

**Source-level remediation implemented. VM tests: PASSED (9/9). Browser warning resolution and initial-paint acceptance: BLOCKED.**

## Investigation

The supplied lockfile resolves Next.js 16.4.6, React/React DOM 19.3.0, next-themes 0.4.6 and next-intl 4.16.2. These are archive declarations/resolutions, not locally installed packages. The locale root renders AppProviders, which originally wraps the client subtree in next-themes. Source inspection found one original theme provider, not duplicate instances. The next-themes inline theme initialization script inside a React client component is consistent with the reported React 19 script-tag warning. A real reproduction was not possible here, so this is a source-supported diagnosis, not a confirmed browser trace.

## Implementation

- Replaced runtime use of next-themes with a small local provider while retaining the package and its version in the lockfile. No framework/dependency upgrades.
- `src/providers/theme/ThemeBootstrap.jsx` uses Next's `useServerInsertedHTML` to emit the blocking initialization script from the server HTML path; the client component itself returns null. The root locale layout mounts this once. This is intended to avoid client-rendered script elements without removing initialization.
- `src/providers/theme/theme-runtime.mjs` shares initialization between the script and the runtime: storage key `tabibi-theme`, system preference via `matchMedia`, existing `data-theme` on document root. CSS continues to own `color-scheme`. Storage denial and invalid values use the system preference.
- `src/providers/theme/ThemeProvider.jsx` supplies theme state, setter, resolved/system preference, OS preference and cross-tab storage listeners, effect cleanup and temporary transition disabling. Initial React state is hydration-neutral. Updated existing theme consumers and account menu selection to use this provider, including system mode.
- Existing root `suppressHydrationWarning` on the HTML element was preserved only for the root attribute changed during initialization. No console filters or new warning suppression were introduced.

References: [Next.js server HTML insertion API example](https://nextjs.org/docs/app/guides/css-in-js), [next-themes project](https://github.com/pacocoursey/next-themes), [React script behavior](https://react.dev/reference/react-dom/components/script). The implementation uses Next's documented insertion API; initial placement before visible paint must still be confirmed against the exact deployed Next.js version.

## Executed tests

`npm run test:theme` — **PASSED**, 9 Node VM tests covering the actual bootstrap code and shared initializer: explicit light/dark, system light/dark, invalid/absent storage, denied storage and explicit/system switching. These tests use a minimal DOM/window context, not an actual React or Next.js render.

| Test | Status |
|---|---|
| Bootstrap function and `data-theme` output | PASSED (VM) |
| Initial server HTML script placement and before-paint behavior | BLOCKED |
| React hydration, warning elimination and remount behavior | BLOCKED |
| Actual light/dark/system UI controls | BLOCKED |
| Actual hard refresh, saved theme and navigation | BLOCKED |
| Live OS theme and cross-tab changes | NOT TESTED |
| Arabic and English theme rendering | BLOCKED |
| Production build | BLOCKED — Next executable unavailable |

See [theme test log](documentation/runtime-evidence/theme-test.log), [runtime report](PATIENT_PROVIDER_RUNTIME_TEST_REPORT.md), and [changed-file manifest](documentation/changed-files.txt). No assertion of a warning-free browser, no flash, or successful production compilation is made.
