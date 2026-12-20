# Feature 13 — Tabibi Go Full Application Acceptance, Integration, Stabilization & Performance

## PROJECT FINAL OBJECTIVE

This is the final major development and acceptance phase of Tabibi Go.

The objective is to bring the ENTIRE Tabibi Go project to a fully integrated, stable, tested, maintainable, and release-ready state.

The project already contains its core architecture, database schemas, Backend applications, Frontend applications, Admin Dashboard, and previously implemented features.

Your responsibility is NOT to rebuild the project.

Your responsibility is to thoroughly inspect, verify, integrate, fix, clean, and finalize everything that already exists.

We want the final application to work as ONE integrated healthcare platform across:

- Patient Application.
- Provider Application.
- Admin Application.
- Client Backend.
- Admin Backend.
- Shared MongoDB Atlas Database.
- All existing API integrations.
- All existing business workflows.
- All existing file storage integrations.
- All existing real-time communication integrations.

The final result must be production-oriented, secure, stable, clean, and ready for deployment after the required environment-specific configuration.

IMPORTANT:

Do not assume everything works just because the frontend builds successfully.

Do not assume database schemas are correct just because models exist.

Do not assume integrations work just because API endpoints respond.

Verify actual end-to-end functionality using real backend persistence.

Do not replace existing working implementations with unnecessary new implementations.

Do not invent new business requirements.

Preserve all previously agreed business rules and architecture.

---

# EXECUTION RULES — FOLLOW THESE STEPS IN ORDER

You MUST execute the steps sequentially.

For every step:

1. Inspect the existing implementation.
2. Identify problems.
3. Fix the problems.
4. Run relevant verification.
5. Record the actual results.
6. Only then move to the next step.

Do not skip steps.

Do not mark a step complete without verification.

Do not hide failing tests.

Do not claim the project is ready while known critical issues remain.

If a required external service or environment credential is unavailable, document the blocker and test everything possible without pretending the missing integration was verified.

---

# STEP 0 — SAFE PROJECT BASELINE AND REPOSITORY AUDIT

Before making changes:

1. Inspect the entire repository structure.
2. Identify all applications and packages.
3. Identify all Backend services.
4. Identify all Frontend applications.
5. Identify all shared libraries and components.
6. Identify all database models and schemas.
7. Identify all API clients and integrations.
8. Identify existing tests.
9. Identify existing scripts.
10. Identify existing environment configurations.
11. Inspect the current Git branch and working tree.
12. Identify uncommitted user changes.

IMPORTANT:

- Do not delete or overwrite uncommitted user work.
- Do not reset the Git repository.
- Do not discard existing changes.
- Do not remove important project history.
- Do not force-push.
- Do not commit secrets.
- Do not modify deployment configurations unnecessarily.

Create a baseline report before modifying anything.

Identify the exact applications that must be tested and how each one is started.

---

# STEP 1 — COMPLETE ARCHITECTURE AND DATABASE SCHEMA AUDIT

The database schema and application architecture are already established.

Your job is to verify their correctness, consistency, and compatibility.

## 1.1 Backend Architecture

Inspect the independent Client and Admin Backend applications.

MANDATORY:

- Keep Client Backend independent.
- Keep Admin Backend independent.
- Do not merge their Express servers.
- Preserve the shared MongoDB Atlas architecture.
- Preserve existing authentication separation.
- Preserve existing route responsibilities.
- Preserve existing authorization boundaries.

Do not introduce another database.

Do not introduce duplicate application servers.

## 1.2 Database Schema Verification

Review all existing models, schemas, indexes, and relationships.

Verify relationships among:

- Users.
- Profiles.
- Patients.
- Providers.
- Staff.
- Services.
- Service Catalogs.
- Provider Service Access.
- Service Requests.
- Provider Offers.
- Bookings.
- Schedules.
- Conversations.
- Messages.
- Notifications.
- Reviews.
- Reports.
- Payments.
- Wallets.
- Ledger Entries.
- Refunds.
- Withdrawals.
- Audit Logs.
- Platform Settings.

Verify:

- Correct references.
- Correct ownership.
- Correct required fields.
- Correct enum values.
- Correct validation.
- Correct indexes.
- No unintended duplicate records.
- No orphaned relationships.
- No conflicting schemas between Client and Admin.
- No inconsistent shared collection definitions.

## 1.3 Safe Schema Changes

Do not redesign the entire database schema without a demonstrated technical reason.

If an issue requires a schema change:

1. Explain the issue.
2. Identify the affected collections.
3. Identify dependent APIs.
4. Implement a backward-compatible change where possible.
5. Provide a safe migration strategy.
6. Verify existing data remains valid.
7. Run regression tests.

Never perform destructive database operations to make tests pass.

Do not delete production-like records.

---

# STEP 2 — COMPLETE API AND BACKEND INTEGRATION AUDIT

Inspect every API used by the three applications.

Verify:

- Routes.
- HTTP methods.
- Request payloads.
- Response structures.
- Validation.
- Authentication.
- Authorization.
- Error handling.
- Pagination.
- Filtering.
- Sorting.
- File uploads.
- Database persistence.
- Status transitions.
- API ownership restrictions.

## 2.1 Client Backend

Verify the complete Patient and Provider API functionality.

## 2.2 Admin Backend

Verify all Admin APIs and administrative actions.

## 2.3 Cross-Backend Compatibility

Ensure Client and Admin read and update shared records consistently.

Verify that a change made by one application is correctly reflected in the other application where applicable.

Examples:

- Admin approves a Provider registration.
- Provider sees the updated registration status.
- Admin publishes a Service.
- Provider sees the published Service.
- Provider submits a Service Application.
- Admin reviews the application.
- Patient submits a request.
- Provider receives an eligible Marketplace request.
- Patient selects a Provider.
- Booking and payment information are synchronized.
- Admin sees the appropriate administrative records.

Fix API contract inconsistencies.

Remove duplicated or conflicting business logic where safely possible.

Do not bypass Backend validation through Frontend-only behavior.

---

# STEP 3 — COMPLETE FEATURE-BY-FEATURE INTEGRATION AUDIT

Audit every feature in the approved Tabibi Go roadmap.

## Feature 00 — Technical Foundation & API Infrastructure

Verify:

- Application startup.
- Backend startup.
- Database connection.
- Environment configuration.
- Shared infrastructure.
- API connectivity.
- Error handling.
- Logging.
- Existing shared components.

## Feature 01 — Authentication & Account Management

Verify:

- Patient authentication.
- Provider authentication.
- Admin authentication.
- Registration.
- Login.
- Logout.
- Password management.
- Session handling.
- Token validation.
- MFA where applicable.
- Recovery codes where applicable.
- Role separation.
- Authorization.

Preserve the existing Owner account and privileged permissions.

## Feature 02 — Patient Profile & Identity Verification

Verify:

- Patient profile creation.
- Profile editing.
- Identity document uploads.
- Verification submission.
- Admin review.
- Verification status synchronization.
- Ownership protection.

## Feature 03 — Services Catalog & Provider Profiles

Verify:

- Public service catalog.
- Service categories.
- Service details.
- Provider public profiles.
- Provider professional information.
- Service visibility.
- Search and filtering.
- Public profile routing.

## Feature 04 — Patient Service Requests

Verify:

- Request creation.
- Request validation.
- Request details.
- Preferred date and time.
- Patient ownership.
- Request status.
- Provider eligibility.
- Request persistence.

## Feature 05 — Provider Registration & Profile

Verify:

- Personal information.
- Professional information.
- General registration documents.
- Registration submission.
- Registration status.
- Interview workflow.
- Admin document review.
- Provider approval.

Remember:

General registration documents must remain separate from service-specific documents.

Practical exams must not be introduced into general registration.

## Feature 06 — Provider Service Catalog & Applications

Verify:

- Published services.
- Provider service discovery.
- Service-specific eligibility.
- Service applications.
- Required Documents configured by Admin.
- Service-specific file uploads.
- Document review.
- Resubmission.
- Practical assessment only when configured.
- Provider Service Access synchronization.

General provider registration documents must never be treated as substitutes for service-specific documents.

## Feature 07 — Provider Marketplace & Offers

Verify:

- Eligible request discovery.
- Request filtering.
- Request details.
- Provider eligibility.
- Offer submission.
- Provider-proposed schedule.
- Duplicate offer prevention.
- My Offers.
- Offer editing or withdrawal where allowed.
- Request expiration.
- Multiple provider offers for one patient request.

Preserve the distinction between:

- Patient Preferred Schedule.
- Provider Proposed Schedule.
- Confirmed Booking Schedule.

## Feature 08 — Patient Offers & Provider Selection

Verify:

- Patient retrieves offers belonging to their own requests.
- Provider comparison.
- Offer details.
- Provider selection.
- Exactly one selected provider per request.
- Other offers become not selected or closed.
- Request stops accepting new offers.
- Provider status synchronization.
- Selection persistence.
- Concurrency protection.

A patient must never select two providers for the same request.

## Feature 09 — Complete Booking Management

Verify:

- Booking creation or retrieval from Feature 08.
- Patient bookings.
- Provider bookings.
- Booking details.
- Schedule confirmation.
- Rescheduling.
- Cancellation.
- Booking lifecycle.
- Service execution.
- Service completion.
- Booking history.
- Provider Schedule synchronization.
- Patient and Provider access control.

Verify cancellation rules:

- Patients can cancel before the service enters In Progress.
- Providers can cancel before the service enters In Progress.
- Cancellation reason is recorded.
- Permitted cancellation updates booking status.
- Provider schedules are updated.
- In-progress exceptional cancellations require authorized Admin handling.
- Completed bookings cannot be normally cancelled.

Do not invent different cancellation policies.

## Feature 10 — Chat & Messaging

Verify:

- Complete Backend implementation.
- Conversation creation and retrieval.
- One conversation per booking.
- Real-time messages.
- Message persistence.
- Delivery and read status.
- Unread counters.
- Participant authorization.
- Patient and Provider chat interfaces.

Verify lifecycle:

- Chat becomes available after booking confirmation.
- Chat remains available during the booking lifecycle.
- Rescheduling does not automatically close the chat.
- Pending cancellation requests do not automatically close the chat.
- Final booking completion or cancellation makes the chat read-only.
- Historical messages remain accessible.
- Closed conversations cannot receive new messages.

## Feature 11 — In-App Notifications

Verify the complete in-application notification system.

This feature is In-App only.

Verify:

- Patient notifications.
- Provider notifications.
- Admin notifications.
- Notification Bell.
- Notification Center.
- Unread counter.
- Read/unread status.
- Mark as Read.
- Mark All as Read.
- Notification navigation.
- Real-time updates.
- MongoDB persistence.
- Role-based notification access.
- Duplicate prevention.
- Arabic and English localization.

Do not introduce Gmail SMTP, Email Notifications, SMS, or external Push Notification services.

## Feature 12 — Reviews, Ratings, Reports & Complaints

Verify:

### Ratings & Reviews

- Patient reviews eligible completed bookings.
- One review per booking.
- Rating between one and five stars.
- Written review persistence.
- Review moderation.
- Provider average rating.
- Total review count.
- Rating distribution.
- Published reviews appear in Provider Public Profile.

The rating must appear beside the Provider's name where the profile design supports it.

### Reports & Complaints

Both Patient and Provider can report each other.

Verify:

- Report submission.
- Correct reporter and reported user.
- Booking association where applicable.
- Supporting evidence.
- Admin Reports Management.
- Admin investigation.
- Private Admin replies.
- User replies.
- Report status management.
- Complete audit history.

Reports must remain private.

Reports must not automatically affect public ratings.

---

# STEP 4 — FINANCIAL MANAGEMENT AND PAYMENT SIMULATION AUDIT

Financial Management is an additional integrated module.

Verify the full implementation without creating real payment infrastructure.

## Patient Payment

- Payment Summary.
- Simulated Visa Checkout.
- Successful payment.
- Declined payment.
- Insufficient funds.
- Expired card.
- Failed processing.
- Payment persistence.
- Duplicate payment protection.

The simulator must clearly state:

SIMULATION MODE — NO REAL MONEY WILL BE CHARGED.

Never store card numbers or CVV.

Never process real financial transactions.

## Admin Commission

- Admin-configured commission.
- Permission validation.
- Commission updates.
- Commission snapshots.
- Historical transaction consistency.

## Provider Wallet

- Pending Balance.
- Available Balance.
- Total Earnings.
- Commission.
- Transaction History.
- Withdrawal Simulation.
- Payout Method Simulation.

## Refunds

Verify:

- Full pre-service cancellation refund.
- Provider cancellation refund.
- Exceptional Admin-reviewed refund.
- Refund transaction references.
- Duplicate refund protection.
- Financial ledger reversal.
- Historical record preservation.

## Financial Consistency

Use the original commission snapshot for every transaction.

Do not recalculate historical commission using a newly updated Admin rate.

Ensure monetary calculations use safe integer minor units or a suitable decimal monetary representation.

Never use uncontrolled floating-point calculations for financial records.

Verify that booking, payment, wallet, commission, refund, and ledger records remain synchronized.

---

# STEP 5 — COMPLETE UI/UX AND VISUAL CONSISTENCY AUDIT

Review all three applications.

Do not redesign the application unnecessarily.

Ensure:

- Consistent visual identity.
- Correct component usage.
- Consistent typography.
- Consistent spacing.
- Correct layout hierarchy.
- Functional buttons.
- Correct navigation.
- Good form usability.
- Proper loading states.
- Proper empty states.
- Proper error states.
- Clear confirmation dialogs.
- Consistent status indicators.
- Responsive tables.
- Responsive cards.
- Correct dialog behavior.
- No overlapping elements.
- No broken images.
- No distorted logos.
- No horizontal overflow.

## Admin Dashboard Specific Requirements

Verify the latest approved Admin Home redesign:

- Overview statistics use meaningful visualizations.
- Platform Growth & Onboarding is organized.
- Verification & Onboarding is clear.
- Assessment Schedule is compact.
- Recent Platform Activity is readable.
- What Needs Your Attention Today is positioned near the top and has appropriate width.
- Recent Bookings listing is removed from Home Dashboard only.
- Booking Management remains available elsewhere.
- All important dashboard actions navigate correctly.

## Brand Identity

Verify the official Tabibi Go logo usage:

- Full transparent logo in spacious layouts.
- Icon-only transparent logo in compact layouts.
- Full logo in expanded sidebar.
- Icon-only logo in collapsed sidebar.
- Matching official icon used as browser Favicon.
- No inconsistent legacy logos.

---

# STEP 6 — COMPLETE ARABIC AND ENGLISH LOCALIZATION

This is a strict acceptance requirement.

The entire Patient, Provider, and Admin applications must support complete Arabic and English experiences.

DO NOT leave untranslated interface text.

## Arabic

Verify:

- All UI text translated.
- Correct RTL.
- Navigation.
- Tables.
- Forms.
- Dialogs.
- Buttons.
- Status labels.
- Validation messages.
- Charts.
- Empty states.
- Errors.
- Tooltips.
- Dynamic interface content.

## English

Verify:

- All UI text translated.
- Correct LTR.
- Correct layout.
- Consistent terminology.
- Correct formatting.

## Language Switching

Verify:

- Immediate language updates.
- Language persistence.
- Correct direction changes.
- Route navigation.
- Refresh behavior.
- Correct Arabic and English notification content.

Inspect every route and every interactive state.

Search for hardcoded user-facing strings and missing translation keys.

Do not remove localization to hide translation problems.

Dynamic user-generated content must retain its original meaning and must not be automatically translated.

Acceptance:

100% of user-facing application interface text must be correctly localized in both languages, with no unintended mixed-language text or unresolved translation keys.

---

# STEP 7 — COMPLETE SEO AUDIT

Strengthen SEO across all relevant public pages.

Audit:

- Public Landing Page.
- Public Service Catalog.
- Service Category Pages.
- Public Service Details.
- Provider Public Profiles.
- Public informational pages.

Verify:

- Unique titles.
- Unique meta descriptions.
- Correct heading hierarchy.
- Semantic HTML.
- Canonical URLs.
- Open Graph metadata.
- Social sharing metadata.
- Image alt attributes.
- Sitemap.
- robots.txt.
- Arabic and English metadata.
- hreflang where applicable.
- Valid structured data where appropriate.
- Correct indexing rules.

Private pages must not become publicly indexable.

Do not expose patient details, private provider documents, booking records, reports, or financial data through SEO metadata or structured data.

Only use accurate information from the existing database.

---

# STEP 8 — SECURITY AND ACCESS CONTROL AUDIT

Review security across all applications.

Verify:

- Authentication.
- Authorization.
- Patient ownership.
- Provider ownership.
- Admin roles.
- Owner permissions.
- Super Admin permissions.
- MFA.
- Session management.
- Token validation.
- API protection.
- File access.
- Upload validation.
- Socket authentication.
- Rate limiting where appropriate.
- Sensitive data handling.
- Environment secrets.
- CORS.
- Error messages.
- Audit logs.

Test IDOR and unauthorized access scenarios.

Examples:

- Patient A cannot access Patient B's bookings.
- Provider A cannot access Provider B's wallet.
- An unrelated user cannot access another conversation.
- A patient cannot modify another provider's offer.
- Unauthorized staff cannot access restricted Admin functions.
- No user can manipulate commission or payment status through the Frontend.

Preserve existing Owner account credentials and permissions.

Never expose secrets in logs, responses, or Git.

---

# STEP 9 — COMPLETE END-TO-END WORKFLOW ACCEPTANCE TESTING

This is a mandatory major step.

Test the application using three real authenticated roles:

- Patient.
- Provider.
- Admin.

Do not stop at testing individual pages.

Test complete business journeys from beginning to end.

## 9.1 Patient Journey

Test:

1. Registration.
2. Authentication.
3. Profile completion.
4. Identity verification.
5. Service discovery.
6. Service request creation.
7. Receiving provider offers.
8. Comparing offers.
9. Selecting a provider.
10. Payment simulation.
11. Booking confirmation.
12. Booking details.
13. Chat access.
14. Rescheduling.
15. Cancellation.
16. Refund result.
17. Service completion visibility.
18. Booking history.
19. Review submission.
20. Provider profile rating visibility.
21. Report submission.
22. Report replies.
23. Notification Center.

Test both successful and failed paths.

## 9.2 Provider Journey

Test:

1. Provider registration.
2. Profile completion.
3. General documents.
4. Registration submission.
5. Admin review.
6. Interview workflow.
7. Registration approval.
8. Service discovery.
9. Service-specific document submission.
10. Service application.
11. Admin service review.
12. Service approval.
13. Marketplace access.
14. Request eligibility.
15. Offer submission.
16. Offer management.
17. Provider selection result.
18. Confirmed booking visibility.
19. Provider calendar.
20. Chat access.
21. Rescheduling.
22. Cancellation.
23. Service execution.
24. Service completion.
25. Pending earnings.
26. Available wallet balance.
27. Withdrawal simulation.
28. Received reviews.
29. Provider report submission.
30. Report communication.
31. Notification Center.

Test both successful and failed paths.

## 9.3 Admin Journey

Test:

1. Owner login.
2. Super Admin login.
3. Admin login.
4. Role permissions.
5. Staff management.
6. Provider registrations.
7. General document review.
8. Patient verifications.
9. Interview management.
10. Service catalog management.
11. Required Documents configuration.
12. Service application review.
13. Practical assessment configuration where applicable.
14. Booking visibility and management where authorized.
15. Commission configuration.
16. Payment transactions.
17. Provider Wallet visibility.
18. Refund management.
19. Financial reporting.
20. Reviews moderation.
21. Reports & Complaints management.
22. Admin replies.
23. Audit Logs.
24. Notifications Center.
25. Dashboard statistics and actions.

Verify restricted actions for each Admin role.

## 9.4 Cross-Role Integration

Run complete scenarios involving multiple accounts.

Example:

- Admin publishes a Service.
- Provider applies with required documents.
- Admin approves Provider Service Access.
- Patient submits a request.
- Provider submits an Offer.
- Patient selects the Provider.
- Patient completes Payment Simulation.
- Booking becomes Confirmed.
- Provider sees the booking.
- Patient and Provider access the correct Chat.
- Provider completes the service.
- Earnings are updated.
- Patient submits a Review.
- Review appears on the Provider Public Profile.
- Patient or Provider submits a Report.
- Admin investigates and replies.
- Both users see their permitted report updates.

Every stage must be verified in the actual applications and database.

---

# STEP 10 — AUTOMATED TESTING AND ISSUE REPAIR

Run all existing and relevant tests.

Include:

- Backend unit tests.
- Backend integration tests.
- Frontend unit tests.
- Component tests.
- API tests.
- End-to-end tests.
- Authorization tests.
- Database consistency tests.
- Financial calculation tests.
- Booking lifecycle tests.
- Chat tests.
- Notification tests.
- Localization tests.
- SEO validation tests.
- Regression tests.

Fix discovered issues.

For every failure:

1. Identify the exact error.
2. Identify its root cause.
3. Determine the correct responsible application or layer.
4. Apply the smallest safe fix.
5. Run the affected test again.
6. Run relevant regression tests.

Do not disable failing tests simply to achieve a green test report.

Do not replace real API integrations with mock responses.

Do not mark failed or unexecuted tests as passed.

---

# STEP 11 — PERFORMANCE AND APPLICATION STABILITY

Now perform the final performance and stability checks.

Review:

- Frontend bundle size.
- Unnecessary JavaScript.
- Duplicate dependencies.
- Slow API requests.
- Inefficient database queries.
- Missing indexes.
- Repeated network requests.
- Unnecessary component re-renders.
- Large image assets.
- Loading behavior.
- Code splitting.
- Route loading.
- Pagination.
- Real-time connection stability.

Apply optimizations only where measurable improvements are justified.

Do not perform risky architecture changes for insignificant improvements.

Use existing application conventions.

Verify that optimizations do not change business behavior.

---

# STEP 12 — CODE QUALITY AND COMPLETE FILE CLEANUP

This is a mandatory repository-cleanup phase.

The goal is to leave the project organized, understandable, and maintainable.

Inspect the entire repository for:

- Unused files.
- Unused components.
- Unused hooks.
- Unused utilities.
- Unused services.
- Duplicate components.
- Duplicate API clients.
- Duplicate types.
- Duplicate translation entries.
- Unused assets.
- Outdated images.
- Obsolete logo assets.
- Dead code.
- Unnecessary dependencies.
- Temporary debugging files.
- Development-only leftovers.
- Unused CSS.
- Duplicate styles.
- Abandoned implementations.
- Obsolete documentation.
- Redundant configuration.

## 12.1 Safe File Deletion

Do not delete files merely because they appear unused.

Before removing a file:

1. Search the entire repository for references.
2. Inspect imports and exports.
3. Inspect dynamic imports.
4. Inspect route configuration.
5. Inspect build configuration.
6. Inspect package scripts.
7. Inspect tests.
8. Inspect runtime file references.
9. Check whether the file is used by deployment or migrations.
10. Confirm that removal does not break an existing application.

Only remove files that are demonstrably unnecessary.

Do NOT delete:

- Database migrations that may be needed.
- Important seed files.
- Environment templates.
- Configuration files.
- Deployment scripts.
- Required documentation.
- Dynamically loaded assets.
- Important test fixtures.
- Existing database schema definitions.
- Files referenced by external deployment workflows.

Do not delete user data or configuration secrets.

Do not remove existing Admin financial logic simply because it is not currently displayed.

## 12.2 Code Organization

Improve file organization where necessary.

- Consolidate duplicated utilities where safe.
- Remove genuinely unused imports.
- Fix inconsistent naming.
- Remove dead code.
- Remove debugging statements.
- Remove unnecessary console logs.
- Organize shared components.
- Maintain feature-based architecture.
- Keep backend business logic inside appropriate services.
- Keep controllers focused.
- Keep validation centralized where appropriate.
- Keep types consistent.
- Preserve clear separation between Client and Admin applications.

Do not rewrite the entire repository simply to change its structure.

## 12.3 Dependencies

Inspect package.json files and lockfiles.

Identify:

- Unused dependencies.
- Duplicate dependencies.
- Incorrect package versions.
- Unnecessary development packages.

Only remove dependencies after confirming they are unused across all relevant applications and scripts.

Run installations, tests, and builds after dependency changes.

## 12.4 Documentation

Update existing documentation to reflect the actual final architecture.

Ensure useful documentation exists for:

- Project architecture.
- Client Backend.
- Admin Backend.
- Frontend applications.
- Shared MongoDB.
- Environment configuration.
- Local development.
- Running applications.
- Testing.
- Main API integrations.
- Payment simulation.
- Real-time messaging.
- In-App notifications.
- Deployment requirements.

Remove outdated or contradictory instructions only when their replacements are accurate.

---

# STEP 13 — COMPLETE BUILD, DEPLOYMENT AND RELEASE VERIFICATION

Verify that every application can be installed, configured, started, tested, and built correctly.

Run all applicable:

- Package installation checks.
- Frontend development builds.
- Frontend production builds.
- Client Backend startup.
- Admin Backend startup.
- Database connection checks.
- Required environment validation.
- TypeScript checks.
- Lint checks.
- Automated tests.
- End-to-end tests.

Inspect existing startup scripts.

Preserve independent Client and Admin Backend execution.

Ensure both applications connect to the intended shared MongoDB Atlas database.

Verify that there are no port conflicts, stale server processes, or unnecessary duplicated startup scripts.

Do not assume deployment readiness simply because local builds succeed.

If production secrets, domain configuration, external services, or deployment credentials are unavailable, document those exact requirements.

Do not expose real credentials.

---

# STEP 14 — FINAL ACCEPTANCE GATES

The project must pass the following acceptance gates.

### Gate A — Architecture
- Client and Admin remain independent.
- Shared database relationships are consistent.
- No duplicate backend infrastructure.
- Existing authentication remains functional.

### Gate B — Database
- Schema relationships verified.
- Indexes verified.
- Persistence verified.
- No unexplained orphaned records.
- No destructive changes.

### Gate C — Frontend
- Patient works.
- Provider works.
- Admin works.
- Responsive layouts work.
- Navigation works.
- Main interactions work.

### Gate D — Localization
- Complete Arabic.
- Complete English.
- Correct RTL.
- Correct LTR.
- No missing translation keys.
- No unintended mixed-language UI text.

### Gate E — Integrations
- Frontend/Backend integration works.
- Client/Admin shared-data integration works.
- Booking and Offer integration works.
- Payment and Wallet integration works.
- Chat integration works.
- Reviews and Reports integration works.
- In-App Notifications integration works.

### Gate F — SEO
- Public page metadata works.
- Sitemap is valid.
- Private routes remain protected.
- Arabic and English public SEO are correct.

### Gate G — Security
- Role permissions work.
- Ownership checks work.
- Sensitive data remains protected.
- No unauthorized cross-user access.

### Gate H — Code Quality
- Unused files safely removed.
- Duplicate files addressed.
- Unused dependencies removed where justified.
- Code organized.
- Documentation updated.

### Gate I — Testing and Stability
- Builds succeed.
- Relevant tests pass.
- Critical workflows pass.
- No unresolved critical errors.
- Remaining non-critical issues are documented.

Do not declare a gate passed without actual verification.

---

# STEP 15 — FINAL PROJECT ACCEPTANCE REPORT

At the end, produce a comprehensive final report.

Include:

## 1. Project Architecture
- Applications.
- Backend services.
- Database.
- Shared integrations.

## 2. Feature Completion Matrix
List every Feature from 00 through 13, with actual implementation and test status.

## 3. Database Audit
- Schemas checked.
- Relationships checked.
- Indexes checked.
- Migrations or schema changes.
- Remaining concerns.

## 4. Integration Results
- Patient.
- Provider.
- Admin.
- Client Backend.
- Admin Backend.
- MongoDB Atlas.

## 5. Localization Results
- Arabic.
- English.
- RTL.
- LTR.
- Missing translation audit.

## 6. UI/UX Results
- Patient.
- Provider.
- Admin.
- Responsive behavior.
- Remaining UI issues.

## 7. SEO Results
- Public pages.
- Metadata.
- Sitemap.
- Robots.
- Canonical.
- Structured data.

## 8. Security Results
- Authentication.
- Authorization.
- User isolation.
- Admin permissions.
- Sensitive data.

## 9. Performance and Stability
- Build results.
- Bundle analysis.
- API/database findings.
- Optimizations implemented.

## 10. Repository Cleanup
Provide:
- Files removed.
- Files consolidated.
- Dependencies removed.
- Code organization improvements.
- Documentation updates.

For removed files, explain why removal was safe.

## 11. Testing Report
For every relevant test suite, report:

- Passed.
- Failed.
- Fixed.
- Not executed.
- Blocked.

Include actual test totals where available.

## 12. Remaining Issues

List every unresolved issue.

For each issue, explain:

- Severity.
- Affected application.
- Root cause.
- Whether it blocks release.
- Required next action.

Do not hide known problems.

## 13. Final Release Readiness

Provide one final status:

- READY FOR DEPLOYMENT.
- READY WITH DOCUMENTED NON-CRITICAL LIMITATIONS.
- NOT READY — BLOCKING ISSUES REMAIN.

Use READY FOR DEPLOYMENT only when the required verification has actually passed.

---

# STRICT FINAL RULES

1. Do not rebuild the existing project unnecessarily.
2. Do not replace working architecture.
3. Do not merge independent Client and Admin servers.
4. Do not create a duplicate database.
5. Do not destroy existing data.
6. Do not remove the existing Owner account or permissions.
7. Do not introduce mock production data.
8. Do not use frontend-only workarounds for backend failures.
9. Do not silently change business rules.
10. Do not delete files without proving they are unused.
11. Do not claim tests passed when they were not executed.
12. Do not claim the project is issue-free while known blockers remain.
13. Preserve all previously approved product decisions.
14. Fix discovered issues at their correct architectural layer.
15. Keep all changes documented and verifiable.

**FINAL OBJECTIVE: DELIVER TABIBI GO AS ONE COMPLETE, CONSISTENT, SECURE, CLEAN, FULLY INTEGRATED AND VERIFIED APPLICATION ACROSS PATIENT, PROVIDER, ADMIN, FRONTEND, BACKEND AND DATABASE.**

The project must be ready for final deployment once all required environmental and external configuration is available.

This is the final application acceptance and stabilization phase.

Do not start unrelated new features.