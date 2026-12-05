# Admin localization and Home dashboard handoff

This is cumulative source based on tabibi-go-brand-notifications.zip. Read ADMIN_LOCALIZATION_REPORT.md and ADMIN_HOME_DASHBOARD_REPORT.md first. Prior features and existing brand assets are retained. Do not overwrite local .env or Git history. Four lockfiles are unchanged.

Acceptance remains open, not 100% localized. Install original dependencies with a compatible Node version, run the pure catalog check and scanner, then the existing npm test, lint and build scripts. In adminweb use:

```sh
npm ci
node --experimental-strip-types --test tests/admin-localization-catalog.check.mjs
node scripts/audit-admin-localization.cjs ../admin-localization-evidence/localization-audit.json
npm run test
npm run lint
npm run build
```

In an isolated development environment verify actual Admin API and database behavior, permissions and all route interactions listed in admin-localization-evidence/route-audit.csv. Review 173 dynamic translation calls and the server-error inventory. Correct remaining untranslated system messages, form validation and chart labels. Test locale switching, refresh, RTL/LTR, light/dark and mobile layouts. Validate dashboard queues and exact filters, real data and period comparison; do not invent statistics. Deploy matching Admin frontend/backend together. No live database changes or new schema migration required by this delivery.
