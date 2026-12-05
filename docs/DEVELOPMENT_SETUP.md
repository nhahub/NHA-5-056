# Development and verification

Follow the [root README](../README.md). Use the four independent lockfiles. Node 22.22.2+ within Node 22 is required by the current combination of packages. Configure matching database names and isolated development credentials in each API. No real money is processed. Run source checks, unit tests, then dependency-backed builds and role-based E2E only with dedicated accounts and private R2 development storage.

If npm reports `ENOTCACHED`, install with network access to the configured package registry; do not delete lockfiles or substitute arbitrary versions. If `EBADENGINE`, upgrade the local Node 22 patch release rather than changing dependencies. `next: not found`, `vitest: not found`, `eslint: not found`, missing Express or TS2688 are not successful builds. See current command transcripts in `acceptance/evidence/`.

The root launchers do not initialize databases, reset users, or automatically run seed commands; however Client API startup itself can seed professions and create indexes. The Windows launchers have not been executed here. Run each manually if needed and confirm health, exact shared database and correct proxy origins. Do not start against a database whose identity has not been verified.
