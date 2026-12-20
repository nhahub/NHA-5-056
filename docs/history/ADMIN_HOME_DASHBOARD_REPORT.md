# Admin Home / Overview — dashboard redesign report

**Source implementation delivered; browser and real-data acceptance BLOCKED.** The screenshots provided show repeated operational cards, a lower full-width attention block, tall schedule and activity cards, and duplicate verification information. They are references to the existing UI, not a source of metrics. All displayed quantities continue to come from the Admin APIs.

## 1. New information hierarchy

Both the existing Home index and `/dashboard` use `DashboardOverview` and `OverviewGrid`. The compact page has the following order:

1. Heading, context and last updated timestamp.
2. Essential KPI strip (approved provider applications, total patients, pending provider/patient review, commission when permitted and available).
3. Attention queues alongside Verification & Onboarding near the top. Desktop uses a bounded 5/12 + 7/12 grid; smaller viewports stack.
4. Growth & Onboarding alongside compact Assessment Schedule.
5. Operational analytics for service availability, finance, commission, tracked booking states and staff, restricted to available permitted sections.
6. Compact latest five recent activities; full audit-log link for owner where authorized.

Existing brand assets and theme tokens are preserved. No new chart dependency was added. Existing other Admin pages were not redesigned beyond localization and shared controls.

## 2. Recent Bookings removal

`Home.tsx` and `DashboardOverview.tsx` no longer mount the Recent Bookings widget. `useHomeOverview.ts` no longer fetches the recent bookings list. Aggregate booking data stays in the operational panel. Existing `/bookings` route, booking list/details, records and endpoints remain. No database record was deleted.

## 3. Charts and data sources

| Panel | Existing data source | New presentation / limitation |
|---|---|---|
| Growth | `/reports/overview`, current and previous equal-length windows | Proportional paired bars, 7/30/90-day selector, total and actual period comparisons. Endpoint provides period totals, not daily registration time series. No fictitious line chart. |
| Provider applications | `/dashboard` providers section | Stacked status distribution, counts and filtered links. |
| Patient verification | `/dashboard` patients section | Stacked pending/verified/rejected stages and filtered links. |
| Services | `/dashboard` services section | Active/inactive distribution; separate counts for open access requests, assessments and published cards. These are not a single mutually exclusive population. |
| Financials | `/dashboard` balance section | Pending top-ups/count/value and zero/negative legacy balances. These are not simulated payment revenue or earnings. |
| Commission | `/dashboard` commission section; `/reports/overview` money totals | Current configured percentage and separate permission-scoped historical KPI; no invented percentages. |
| Bookings | `/dashboard` bookings section | Tracked open status distribution, recent aggregate counts; no listing. The source only covers pending_provider, confirmed, upcoming and in_progress in this distribution. It is not a total of all lifecycle statuses; cancelled last 7 days follows existing updatedAt proxy. |
| Staff | `/dashboard` staff section | Total and active/inactive distribution. |
| Assessment | `/dashboard` assessment and upcoming service exam sections | Up to six next scheduled events and a compact empty state, no invented records. |
| Activity | `/dashboard` operations | Latest five existing events, actor, role and relative time. |

Total patient count uses existing paginated patients endpoint's total, not screenshot counts. Unavailable permission-scoped sections are not substituted with invented data. The attention section differentiates unavailable queue data from a zero count and still shows known actionable rows when available.

## 4. Actionable attention and filtering

`AttentionCard` is a compact neutral card without the oversized gradient. Queue rows are built from actual positive counts in `useHomeOverview`. Existing provider and patient queues receive status query parameters. Top-ups receive `?status=pending`. Stale bookings receive `?stale=true`.

The existing Admin booking list lacked the stale filter, so `adminapi/src/validators/bookingValidator.js` validates it and `adminapi/src/services/bookingService.js` applies the same read-only predicate used by `dashboardService`: confirmed/upcoming/in_progress and scheduledAt older than 24 hours. Existing date filters are intersected. Booking list responses also expose existing bilingual service names, where present, for display. No new endpoint, mutation, collection or permission rule was added. `BookingsPage.tsx` and `TopupsPage.tsx` consume the URL filter. Existing owner and role checks remain.

Known link limitations: the overdue assessments row opens a general provider queue, and service assessment links open the existing assessment management list rather than every individual record. Exact filtered navigation for every queue, especially service access and assessments, remains to be verified/completed. Do not treat all links as browser-tested.

## 5. Components and code

- `adminweb/src/features/dashboard/pages/Home.tsx`, `DashboardOverview.tsx`
- `components/OverviewGrid.tsx` and new `OperationalAnalytics.tsx` (under dashboard)
- `components/AttentionCard.tsx`, `PlatformGrowthCard.tsx`, `VerificationOverviewCard.tsx`, `ScheduleCard.tsx`, `ActivityFeedCard.tsx`, `StatCard.tsx` and shared chart/status components
- `hooks/useHomeOverview.ts`
- Admin booking and top-up page filter handling and booking display types
- Two Admin API files described above; no Client API change.

Full file list is in `admin-localization-evidence/file-inventory.json`.

## 6. Verification and limitations

Static parsing of the complete Admin source and two changed backend JS files passed. Five pure localization tests passed; these are not dashboard browser or API tests. Real dashboard statistics, chart rendering, role permissions, queue navigation, responsive desktop/tablet/mobile, keyboard/accessibility and Arabic/English rendered views are NOT VERIFIED. Dependency installation failed, so Vite build, lint, React tests and browser verification are blocked. Refer to `ADMIN_LOCALIZATION_REPORT.md` and actual logs.

No after screenshot is supplied because no running browser page could be captured. Source-level responsive grid classes and semantic text alternatives are implemented, not visually verified. No mock production metrics are included.
