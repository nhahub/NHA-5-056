# Shared database

Both APIs use **one** intended MongoDB database through Mongoose.

- `MONGO_URI` selects the cluster; `MONGO_DB_NAME` selects the database **explicitly** on both sides (default `tabibi_go`; development templates use `tabibi_go_dev`).
- Use a **transaction-capable** deployment (Atlas, a replica set or a sharded cluster). Selection, payment, visits and chat rely on transactions; a standalone `mongod` is not acceptable for acceptance.
- Client API startup can create indexes and seed professions; `MONGO_AUTO_INDEX` controls automatic indexing. Start it only against a database you have verified.
- The Community uses its **own** database (`COMMUNITY_MONGODB_URI`, `COMMUNITY_DB_NAME`), Redis and R2 bucket.
- Never put real connection strings in the repository, screenshots or frontend variables.

## Record families

| Domain | Records |
| --- | --- |
| Identity | users, patient and provider profiles, OTP codes, refresh tokens; staff, sessions, MFA |
| Verification | patient and provider verifications, provider applications and documents, user documents, interviews, AI results and advisories |
| Catalog and assessments | professions, catalog categories, service catalog, service access, online and practical exams, attempts |
| Marketplace | patient requests, offers, bookings, time proposals, visit verification (hashed codes, locks, timings, review flags) |
| Communication | conversations, chat messages, notifications, admin notifications, provider follows |
| Feedback | ratings, user reports, audit records |
| Finance | `simulationtransactions` (simulation journal), provider balances, ledger, top-up notices |
| Assistant | conversations, pending actions, `assistantfiles` (owner-only, time-limited) |

## Integrity rules

- One access record per provider and catalog service.
- One accepted offer per request: partial unique index plus conditional transactional writes.
- One conversation per booking; `clientMessageId` retry keys make sends idempotent.
- Visit codes are one-time and stored as HMAC hashes; provider and patient active-visit locks; completion is idempotent and settles in the same transaction.
- Simulation journal attempt keys and booking/kind uniqueness make financial events retry-safe. Do **not** mix the simulation journal with the legacy commission-credit ledger.
- National IDs are stored hashed (`NATIONAL_ID_HASH_SECRET`); the verified name, birth date and gender stay locked after verification.
- The Admin booking read model accepts the Client's cancellation fields, travel/arrival states and the historical `rated` state — no destructive migration needed.

## Before release

Compare actual validators, indexes, stored records and orphan counts in an isolated replica set; verify both APIs connect to the same database; test concurrent selection and visit start. The full field dictionary is in the [schema reference](graduation/Schema_Field_Reference.pdf) and [model inventory](graduation/reference/Model_Inventory.csv).
