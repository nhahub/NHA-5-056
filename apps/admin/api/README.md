# Tabibi Go Admin API

The back end of the Tabibi Go admin panel: staff accounts (owner, super-admin, admin) with two-factor sign-in, the
review of provider applications and patient identities, the service catalog and providers' service requests,
balances and the commission rate, booking monitoring with guarded visit-lifecycle interventions, and reports.
It shares one MongoDB database with the Client API; `docs/database/SCHEMA.md` (repository root) is the contract
between the two.

Node.js 22, Express 4, MongoDB with Mongoose 9. How the code is organized: [ARCHITECTURE.md](ARCHITECTURE.md).

## Run it locally

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values (never commit `.env`).
3. MongoDB must be a replica set (Atlas, or a local replica set: see `docs/DEPLOY-ADMIN.md` section 1), because
   approvals and money routes use transactions.
4. `npm run seed` once: it creates the owner and prints a random password once.
5. `npm run dev` (or `npm start`). Check `http://localhost:3000/api/v1/health`.

## Seeds

Reference data: `npm run seed:professions`, `npm run seed:catalog` (review its proposed content first).
Fake data for development: `seed:providers`, `seed:patients`, `seed:access`, `seed:balance`, `seed:bookings`.
The order, what each creates and how to reset them: [docs/SEEDS.md](../../../docs/SEEDS.md).

## Other scripts

| Command | What it does |
|---|---|
| `npm run reset-owner-mfa -- --yes` | turns two-factor off for the owner (lost phone) |
| `npm run reset-owner-password -- --yes` | gives the owner a new random password, printed once |
| `npm run db:indexes -- --check` | lists missing indexes; without `--check` it creates them (never drops) |
| `npm run postman:build` | rebuilds `TabibiGo-Admin.postman_collection.json` |

## Postman

Run `npm run postman:build` to generate `TabibiGo-Admin.postman_collection.json` (it is a local artifact and is
not committed). Import it (Replace), fill `ownerEmail` and `ownerPassword` in the collection variables
(Current value only), and run the folders in order. Each request says what to expect. The folder
"Step 17 - Smoke test" checks a deployed API.

## Documents

- [docs/api/ADMIN-API.md](../../../docs/api/ADMIN-API.md): every endpoint, for the Admin web
- [docs/database/SCHEMA.md](../../../docs/database/SCHEMA.md): the shared database contract
- [docs/DEPLOY-ADMIN.md](../../../docs/DEPLOY-ADMIN.md): Atlas, Render and Vercel
- [docs/SECURITY-REVIEW-ADMIN.md](../../../docs/SECURITY-REVIEW-ADMIN.md), [docs/database/ATLAS-HARDENING.md](../../../docs/database/ATLAS-HARDENING.md),
  [docs/database/CLIENT-API-OBLIGATIONS.md](../../../docs/database/CLIENT-API-OBLIGATIONS.md)
- [BACKLOG.md](BACKLOG.md): what was postponed and why
