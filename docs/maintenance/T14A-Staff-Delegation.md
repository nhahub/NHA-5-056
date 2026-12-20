# Tabibi Go V2 — T14A: Owner-controlled Admin creation

Base: Tabibi-Go-V2-T01-T14-Full-Source.zip. This is an additional security checkpoint before T15 (Admin UI/UX). No client application files, community business logic, admin sidebar layout, or previous source files were deleted or intentionally changed outside staff authorization and its UI contracts.

## Business rule

| Actor | Create Admin | Create Super Admin | Grant or revoke `staff_create_admin` |
|---|---|---|---|
| Owner | Yes | Yes | Yes, on Super Admin accounts only |
| Super Admin without explicit grant | No | No | No |
| Super Admin with explicit grant | Yes, subject to existing rank and grant checks | No | No |
| Admin | No | No | No |

The permission is false by default for all existing Super Admin accounts (no automatic migration/grant). Existing staff-list and existing subordinate management permissions remain unchanged; this change concerns account creation, not reactivation or the editing of existing ordinary Admin accounts. The Owner must revoke the new grant before demoting a Super Admin to Admin, avoiding a dormant privileged grant. A Super Admin cannot grant it to themselves or others, even when holding it. The Owner remains the only role able to create Super Admins.

## Implementation
- Added `staff_create_admin` to the existing permission registry, not a new role or new authentication system. Owner access is implicit; Super Admin access requires the exact grant. Existing broad permissions do not imply this permission.
- `POST /staff` checks the new permission before password reauthentication and validation. The staff service independently checks the authenticated actor and re-reads their current account before creation. Existing strict role hierarchy, explicit grant restrictions, current-password verification, rate limiting, and audit logging remain in effect. Only the approved input fields are passed to staff persistence.
- Permission edits enforce the recipient role, owner-only assignment and revocation, existing compare-and-set update and session invalidation. Role edits cannot demote a staff member while the grant remains attached.
- Frontend: a bilingual Owner-only Staff delegation group, contextual Add Staff action and authorization notice, role-aware grant picker, submit checks in both creation components, and visible errors when permission or role edits fail. A role selection change removes an inapplicable unsaved grant. The existing Staff page and sidebar remain accessible as before.
- The frontend and backend permission registries and evaluation rules are synchronized. No dependency additions or database migration needed. Staff records continue to use their existing permissions array.

## Use in staging
1. Apply the cumulative overlay to the original project root. Preserve the original `.env` and public media files.
2. Restart the Admin API and Admin Web. Sign in as Owner.
3. Go to Staff > target Super Admin > Edit Permissions > Staff delegation · Owner only > Create admin accounts. Save with the Owner's current password. The target's current sessions are revoked, so sign in again as that Super Admin.
4. Check that Add Staff appears and only the Admin role is available to them. They may grant only ordinary permissions they hold explicitly. The privileged creation grant itself cannot be assigned to an Admin.
5. As Owner, remove the grant and save. Reauthenticate as the target; Add Staff is absent. A direct POST request with a valid session lacking the grant must return 403 (a revoked session must authenticate again first). Existing subordinate management is still governed by the original rules.
6. Check audit entries for staff creation and permission changes. Verify the new flow in both Arabic and English. Use staging staff accounts, not production accounts, for these acceptance tests.

## Observed tests (Node 22.16.0)
- New backend policy, service and mocked route pipeline: 22/22 passed.
- Existing staff permission isolation suite: 36/36 passed. Combined targeted backend suite: 58/58 (includes both above).
- Frontend permission parity/role-bound delegation and localization: 9/9 passed; includes 3,120 frontend/backend authorization matrix cases in a single test and 36 delegation combinations in another.
- Community + notification regression: 50/50 passed.
- Full admin API Node suite: 86/92 passed; six dependency-loading failures (five missing mongoose, one missing dotenv). This includes the 58 targeted cases above.
- JS syntax / TS transpile: 15/15 changed code and test files passed. Transpilation is not a full semantic TypeScript build.
- npm DNS resolution returned EAI_AGAIN. Dependencies are unavailable in this execution environment. Live DB/session/password/hash tests, real HTTP integration, browser rendering, production build and npm audit have not been completed. Route tests mock authentication/password verification and persistence, not live Express or MongoDB.
- The service rechecks permissions before insertion, and the existing auth layer reads current grants on each request. A concurrent request already authorized immediately before revocation can still be in flight; strict transactional ordering of that race has not been implemented or validated. No assertion of zero vulnerabilities or production readiness is made.

## Commands
From the project root:
```powershell
node --test apps/admin/api/tests/staff-create-delegation.test.js apps/admin/api/tests/staff-permission-isolation.test.js
node --experimental-strip-types --test apps/admin/web/tests/staff-create-delegation.check.mjs apps/admin/web/tests/admin-localization-catalog.check.mjs
```
After dependency installation, run the Admin API full suite and Admin Web build, and check the real staging flow above. Evidence logs are included in `docs/maintenance/staff-delegation-evidence/`.

T15–T21 have not started in this checkpoint.
