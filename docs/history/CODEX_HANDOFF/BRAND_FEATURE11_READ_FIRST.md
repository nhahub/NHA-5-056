# Brand + Feature 11 handoff

Base is the cumulative payment-simulation archive, not a replacement of earlier features. Read `BRAND_UNIFICATION_REPORT.md` and `FEATURE_11_IMPLEMENTATION_REPORT.md`, then inspect `brand-notification-evidence/file-inventory.json` and the test logs. Preserve local environment files, Git history and unrelated local edits. Do not blindly overwrite your working tree or rerun historical patches.

For both Client and Admin deployments the two canonical images under `public/images/brand` and all six browser icon files are byte-identical. Verify with `python brand-notification-evidence/verify-brand.py` (Pillow required); optionally give the baseline archive path for the original wordmark pixel comparison.

Install existing dependencies from lockfiles using a Node version satisfying all existing package engines. Do not connect test runs to production. Use a dedicated dev MongoDB replica set and existing isolated R2 settings, apply/verify the existing notification indexes safely, and test three authenticated roles. Run `npm run test:notifications` in api and web. Run all existing regression suites and frontend production builds. Inspect logo rendering on all public/auth/dashboard routes, expanded/collapsed navigation, Arabic/English and light/dark at desktop and narrow mobile widths. Verify favicon selection in browser tabs, bookmarks, and installed/mobile shortcuts.

Feature 11 is incomplete until event coverage, authorization, MongoDB persistence, deduplication and live cross-role notification delivery are verified. See detailed remaining work in report. Do not add email/SMS/push, do not start a later feature, and preserve the independent Client/Admin servers.
