# Tabibi Go Admin API: architecture

This is how the Admin API code is organized, and where new code goes. It describes the code as it is now,
not a plan. If you change a convention, update this file in the same change.

- Stack: Node.js 22, Express 4, MongoDB with Mongoose 9, CommonJS.
- The Admin API and the Client API share **one database**. `docs/database/SCHEMA.md` (repository root) is the
  contract: which API writes which field, and the exact enum values. SCHEMA.md wins on the shape of data.

## 1. Directory structure

```
apps/admin/api/
├── ARCHITECTURE.md          this file
├── BACKLOG.md               what was postponed on purpose, and why
├── .env               the secrets and settings (never committed, never shared)
├── .env.example       the variable NAMES .env needs, with comments
├── package.json             npm scripts (section 9)
└── src/
    ├── server.js            entry point: load .env, check it, connect to MongoDB, listen
    ├── app.js               the Express app: security middleware, /api/v1 routes, 404, error handler
    ├── config/              environment, database and CORS settings
    │   ├── env.js           loadEnv, serverEnvProblems, requireEnv, refuseInProduction
    │   ├── database.js      sanitizeFilter, connect / disconnect, runWithDatabase (for scripts)
    │   └── cors.js          allowedOrigins (CORS_ORIGINS)
    ├── constants/           fixed values of the product: one file per topic, one index
    │   ├── index.js         re-exports everything: require('../constants')
    │   ├── roles.js         ROLE_RANK, ROLES, PERMISSIONS
    │   ├── security.js      SESSION_POLICY, MFA, LOGIN_LOCK
    │   ├── audit.js         AUDIT_ACTIONS, AUDIT_TARGET_MODELS
    │   ├── schema.js        SCHEMA_VERSION and the enums copied from SCHEMA.md section 3
    │   ├── messages.js      API messages shared by several services (CHANGED_MEANWHILE)
    │   ├── labels.js        Arabic labels shown to providers and patients (document types)
    │   └── notificationTemplates.js   Arabic title and body of every notification
    ├── security/            security building blocks (no database, no Express)
    │   ├── tokens.js        access token (JWT), two-factor step token, refresh token and its cookie
    │   ├── totp.js          the 6-digit authenticator codes (RFC 6238, node:crypto only)
    │   └── mfaCrypto.js     AES-256-GCM encryption of two-factor secrets, recovery codes
    ├── models/              Mongoose schemas, one file per collection
    │   └── index.js         registers every model (app.js requires it first)
    ├── services/            business logic, one file per domain (section 3)
    ├── validators/          request checks, one file per domain + common.js
    ├── controllers/         HTTP only: read the request, call a service, send the answer
    │   └── helpers/         HTTP helpers shared by controllers (sessionResponse.js)
    ├── routes/              endpoint definitions, one file per resource
    │   └── index.js         mounts every router under /api/v1, plus GET /health
    ├── middlewares/         protect, guards, rate limits, origin check, 404, error handler
    ├── utils/               small helpers with no business meaning
    ├── scripts/             admin and maintenance scripts that are also safe on a real database
    └── dev-data/            development only: fake data seeds and the Postman generator
```

## 2. Responsibility of each directory

| Directory | Holds | Must not hold |
|---|---|---|
| `config/` | Reading and checking environment variables, Mongoose settings, the CORS list | Business rules, secrets written in code |
| `constants/` | Roles, permissions, policies, enums, audit actions, fixed texts | Functions with side effects, values that differ per machine (those go in .env) |
| `security/` | Token signing and checking, TOTP, encryption, hashing | Database queries, `req` / `res` |
| `models/` | Schemas, indexes, schema validation, small model methods (`correctPassword`, `hasPermission`, `revokeAll`) | Workflows across several models |
| `services/` | Business logic: state changes, rules that need the database, transactions, audit, notifications | `req`, `res`, status codes chosen by HTTP (they throw `AppError`) |
| `validators/` | Checks on body, query and route params that need no database; cleaning the body | Database queries |
| `controllers/` | Reading `req`, calling one service function, sending the JSON answer, cookies | Queries, business rules |
| `routes/` | Paths, the order of middlewares, validators and controllers | Logic of any kind |
| `middlewares/` | Code that runs for many routes: authentication, permission guards, limits, errors | Feature logic |
| `utils/` | Generic helpers any project could use | Anything that knows about staff, providers, sessions ... |
| `scripts/` | Scripts Khaled runs by hand, also on production: create the owner, reference data, owner resets | Fake data |
| `dev-data/` | Fake data seeds, the Postman collection generator | Anything production needs |

## 3. The layers

| Layer | Files today (by domain) | Example |
|---|---|---|
| Routes | auth, staff, audit, providerApplication, profession, dashboard, patientVerification, patient, serviceCatalog, serviceAccess, serviceCard, balance, commission, booking, report (`<name>Routes.js`) + `index.js` | `router.patch('/:id/reject', applicationValidator.reject, controller.rejectApplication)` |
| Middlewares | `authenticate` (protect), `authorize` (restrictTo, requirePermission, reauthenticate), `rateLimiters`, `checkOrigin`, `notFound`, `errorHandler` | `router.use(protect, requirePermission('providers'))` |
| Validators | `common`, auth, staff, audit, profession, providerApplication, assessment, patient, catalog, serviceAccess, balance, commission, booking, report (`<name>Validator.js`) | `readReason(req.body.rejectionReason)`: 5 to 500 characters |
| Controllers | one per resource, plus `healthController` and `helpers/sessionResponse` | `sendApplication(res, await providerApplicationService.reject(ctx, id, reason))` |
| Services | auth, session, mfa, staff, audit, notification, profession, providerApplication, verification, assessment, dashboard, patientVerification, patient, serviceCatalog, accessReview, serviceAccess, serviceCard, ledger, topup, balance, commission, booking, report (`<name>Service.js`) | `providerApplicationService.approve(ctx, id)`: checks the blockers, then one transaction |
| Models | one per collection of SCHEMA.md (21 files) + `index.js` | `ProviderApplication.findOneAndUpdate({ _id, status }, ...)` |

### Who may import whom

```
routes ──> middlewares, validators, controllers
controllers ──> services, controllers/helpers, utils, constants, security (cookies only)
middlewares ──> services, config, utils
services ──> models, other services, security, utils, constants
validators ──> utils, constants
models ──> constants, utils
security ──> constants
scripts, dev-data ──> config, models, services, utils, constants (dev-data also its own helper bookingCleanup.js)
config, constants, utils ──> nothing inside src (config/database.js uses config/env.js)
```

Never: a model importing a service, a service importing a controller or `req` / `res`, `utils/` importing a model.
One allowed exception, written in the files: a service may reuse a **pure** check from `validators/assessmentValidator.js`
when the check needs data from the database first (`assessmentService` reschedule and `serviceAccessService` exam
edits use `readSchedule` with the old exam's values).
There are no require cycles today. Keep it that way: if two services need each other, move the shared part down
into a third one.

## 4. The request lifecycle

```
app.js       helmet -> cors -> rate limit (/api) -> express.json (10 kb) -> routes/index.js (/api/v1)
route file   router.use(protect, guards) -> router.param id check -> validator -> controller
controller   ctx = requestContext(req) -> service function -> res.status(...).json(...)
service      rules -> models (conditional updates, inTransaction) -> auditService.record -> notificationService
errors       any throw -> catchAsync -> middlewares/errorHandler.js -> { status, message, code?, details? }
```

A real example, `PATCH /api/v1/provider-applications/:id/reject` with `{ "rejectionReason": "..." }`:

1. `routes/index.js` sends it to `providerApplicationRoutes.js`.
2. `protect` (`middlewares/authenticate.js`) calls `sessionService.authenticate(token)`: no token, an expired
   token, an ended or idle session give 401. `requirePermission('providers')` gives 403.
3. `router.param('id', checkIdParam)`: `abc` gives 400 `Invalid _id: abc.` before any query.
4. `applicationValidator.reject`: a reason shorter than 5 characters gives 400. After it, `req.body` is
   `{ rejectionReason }` (trimmed), nothing else.
5. `providerApplicationController.rejectApplication` builds `ctx` and calls
   `providerApplicationService.reject(ctx, id, rejectionReason)`.
6. The service finds the application (404), checks its status (400), saves the decision with a conditional
   update (409 if another staff changed it first), writes `application.rejected` to the audit log, inserts the
   provider's notification, and returns the application.
7. The controller answers `200 { status: 'success', data: { application } }`.

Answers always have this shape:

- success: `{ status: 'success', data: { ... } }` (lists also have `results`, `total`, `page`)
- error: `{ status: 'fail' | 'error', message, code?, details? }`. In production an unexpected error says only
  `Something went wrong!`.

## 5. Where things belong

**Business logic** goes in a service: anything that reads or writes the database, decides whether an action is
allowed in the current state, or touches several models. A controller never contains an `if` about the
data. Example: "a failed interview rejects the application in the same transaction" is in `assessmentService.update`.

**Validation** has two kinds:
- Shape of the request (types, lengths, enums, ids, required fields): a validator in `validators/<domain>Validator.js`,
  wired in the route. It throws `AppError(message, 400)`, and it may replace `req.body` with the cleaned,
  whitelisted values. Example: `professionValidator.create` trims the names and keeps only the four allowed fields.
- Rules that need the database (status transitions, rank of the actor, a duplicate code): the service.
- Mongoose schema validators stay as the last line of defense (SCHEMA.md shapes).

**Database models** go in `models/<entity>Model.js`: model name singular PascalCase, collection lowercase plural
as in SCHEMA.md (`mongoose.model('ProviderApplication', schema, 'providerapplications')`). Every new model is
added to `models/index.js`. Indexes are declared in the model file next to the schema.

**Shared utilities** go in `utils/` only if they know nothing about Tabibi Go: `appError`, `catchAsync`,
`requestContext`, `paginate`, `pick`, `objectId` (isId), `escapeRegex`, `inTransaction`, `time` (MINUTE, HOUR, DAY).
A helper that knows about a domain belongs to that domain's service.

**Constants** go in `constants/<topic>.js` and are exported through `constants/index.js`. Enums shared with the
Client API go in `constants/schema.js` and must match SCHEMA.md exactly. Never repeat a list or a message in two
files: add it to constants once.

## 6. Security files

| What | Where |
|---|---|
| Access token (5 minutes, HS256 pinned), two-factor step token, refresh token and its HttpOnly cookie | `security/tokens.js` |
| Authenticator codes (TOTP) | `security/totp.js` |
| Two-factor secret encryption (AES-256-GCM, staff id as AAD), recovery code hashes | `security/mfaCrypto.js` |
| Session rules per role (idle, maximum length), refresh rotation and reuse detection (ADR-028) | `services/sessionService.js` |
| Login, lock after wrong passwords, current-password check | `services/authService.js` |
| Two-factor flows and the lock after wrong codes (ADR-025) | `services/mfaService.js` |
| Who may call what | `middlewares/authenticate.js`, `middlewares/authorize.js` |
| Request limits, origin check on refresh | `middlewares/rateLimiters.js`, `middlewares/checkOrigin.js` |
| Query-operator injection guard | `config/database.js` (`sanitizeFilter`); our own operators use `mongoose.trusted()` |
| Session lengths, two-factor settings, login lock | `constants/security.js` |

Rules: secrets live only in .env; nothing logs a password, token, hash, two-factor secret, document URL or
full phone number; a sensitive staff action asks for the password again (`reauthenticate`) and goes through
`reauthLimiter`.

## 7. Notifications and the audit log

- `services/notificationService.js`: `notify(userId, type, options)` and `notifyProvider(providerProfileId, type,
  options)` insert one row in `notifications` from `constants/notificationTemplates.js`. They never throw, a
  repeated `eventKey` (`eventKey(type, entityId, decisionDate)`) is ignored, and they are called AFTER the
  decision is saved (after the transaction commits). Texts never contain staff names or staff notes.
- `services/auditService.js`: `record(ctx, action, { target, targetModel, meta })` never breaks the request;
  `list(query)` serves GET /audit-logs. The model is append-only and keeps only the `meta` keys it declares.
  A new action goes in `constants/audit.js` first, a new target model in `AUDIT_TARGET_MODELS`.

## 8. Configuration

- `.env` (Khaled's file, next to package.json) holds every value. `.env.example` lists the names.
  Only `server.js` and the scripts call `loadEnv()`; the rest of the code reads `process.env` at call time.
- `server.js` stops at start with `Fix these in .env: ...` (names only) when something is missing or wrong.
- Development vs production: `NODE_ENV`. Production hides error details, uses the `__Host-` refresh cookie
  (Secure, Path=/) and makes the fake-data seeds refuse to run. `TRUST_PROXY` is set behind a proxy.
- Transactions need Atlas or a replica set (a standalone MongoDB refuses them; `utils/inTransaction.js` says so).

## 9. Scripts and development data

| npm script | File | Where it may run |
|---|---|---|
| `npm run dev` / `npm start` | `src/server.js` | everywhere |
| `npm run seed` | `src/scripts/createOwner.js` | everywhere: creates the only owner, prints the password once |
| `npm run seed:professions` | `src/scripts/seedProfessions.js` | everywhere: reference data, never overwrites |
| `npm run reset-owner-mfa -- --yes` | `src/scripts/resetOwnerMfa.js` | everywhere: lost phone of the owner |
| `npm run reset-owner-password -- --yes` | `src/scripts/resetOwnerPassword.js` | everywhere: forgotten owner password |
| `npm run seed:catalog` | `src/scripts/seedCatalog.js` | everywhere: reference data (PROPOSED content: review it first) |
| `npm run db:indexes [-- --check]` | `src/scripts/dbIndexes.js` | everywhere: creates the missing indexes, never drops |
| `npm run seed:providers`, `seed:patients`, `seed:access`, `seed:balance`, `seed:bookings` `[-- --reset]` | `src/dev-data/seed*.js` | development only (refuse with NODE_ENV=production); order in `docs/SEEDS.md` |
| `npm run postman:build` | `src/dev-data/makePostman.js` | anywhere: writes the Postman collection file |

Every script starts with `loadEnv()` and runs inside `runWithDatabase(label, work, { requiredEnv, devOnly })`:
it checks the variables, connects, always disconnects, and prints `<label> failed: <message>` with exit code 1.
Destructive scripts need `--yes`. Fake-data seeds use `devOnly: true` and touch only their own marked data
(for example `seed-provider-N@example.com`, phones `+20101100NNNN`).

## 10. Tests

There is no test code in this repository on purpose (team decision: Khaled tests every endpoint in Postman).
The Postman collection is generated from `src/dev-data/makePostman.js`: one folder per step, and every request
says what to expect (`المتوقع`). Change the generator, run `npm run postman:build`, and import the file again
in Postman (Replace).

If automated tests are added later, they go outside `src/`:
- `tests/unit/`: pure functions with no database (validators, `verificationService.reviewOf`, `security/totp`).
- `tests/integration/`: HTTP calls through `src/app.js` against a temporary MongoDB replica set.
- Use Node's built-in `node:test` (no new package), and never point a test at a real database or at .env.

## 11. Adding a feature (checklist)

Example: Step 12, the review of patient identity verifications.

1. Enums from SCHEMA.md in `constants/schema.js`; new audit actions in `constants/audit.js` (and
   `AUDIT_TARGET_MODELS`); notification texts in `constants/notificationTemplates.js`.
2. Models: `models/patientProfileModel.js`, `models/patientVerificationModel.js`, both added to `models/index.js`.
3. Service: `services/patientVerificationService.js` (list, detail, approve and reject in one transaction, audit,
   notify after commit).
4. Validator: `validators/patientVerificationValidator.js` (list filters, rejection reason).
5. Controller: `controllers/patientVerificationController.js` (no logic).
6. Routes: `routes/patientVerificationRoutes.js` with `router.param('id', checkIdParam)`,
   `router.use(protect, requirePermission('patients'))`, then one line in `routes/index.js`.
7. Dashboard: one object added to `SECTIONS` in `services/dashboardService.js`.
8. Fake data: `dev-data/seedPatients.js` with `runWithDatabase(..., { devOnly: true })` and an npm script.
9. Postman: a new folder in `dev-data/makePostman.js`, then `npm run postman:build`.
10. Check: `node --check` on every changed file; no require cycle; postponed items in BACKLOG.md.

## 12. Naming and coding standards

- Files are camelCase and named by layer: `<resource>Routes.js`, `<resource>Controller.js`,
  `<domain>Service.js`, `<domain>Validator.js`, `<entity>Model.js`. Constants are UPPER_SNAKE_CASE.
- Every file starts with a 2 to 3 line comment in plain English: what the file does. Comments say WHY.
- CommonJS, 2 spaces, single quotes, semicolons, `async` / `await`. Wrap every async handler in `catchAsync`.
- Expected errors: `throw new AppError(message, status, { code, details })`. `code` is a stable string for the
  frontend (`NOT_READY_TO_APPROVE`), `details` a list of short reasons. Messages to the API user are plain English;
  texts for providers and patients are Arabic templates.
- A state change uses a conditional update on the state it read, and answers 409 `CHANGED_MEANWHILE` if the
  record changed meanwhile. Writes to several documents use `inTransaction`.
- Balances and ledger amounts are integer piastres (SCHEMA.md section 6); the catalog's `priceReference` is EGP
  (SCHEMA.md 4.11). Dates come in as ISO strings and are shown in Africa/Cairo time.
- Lists are paginated with `utils/paginate.js` (20 per page, at most 100) and sorted with a tie-breaker (`_id`).
- Never add an npm package without the team's decision, and never edit .env from code or tools.
