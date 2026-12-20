# Tabibi Go — Complete Project Consolidation, Organization, Cleanup & ZIP Delivery

## OBJECTIVE

I want you to prepare the ENTIRE Tabibi Go project inside one clean, organized root folder and deliver it as one complete ZIP archive.

The project currently consists of four independent applications:

1. Admin API — Admin Backend.
2. Admin Web — Admin Frontend.
3. Client API — Patient and Provider Backend.
4. Client Web — Patient and Provider Frontend.

I want all four applications organized under one main project folder named:

**Tabibi-Go**

The final deliverable must be a complete, organized, clean, portable project archive.

Do not provide only a folder structure or a report.

You must actually prepare the project files, verify the structure, and create the ZIP archive.

---

# STEP 1 — AUDIT THE CURRENT PROJECT

Before modifying anything:

1. Locate all four existing applications.
2. Identify their actual source directories.
3. Inspect their package.json files.
4. Inspect their package lockfiles.
5. Inspect their environment configurations.
6. Inspect imports and relative paths.
7. Inspect shared packages and utilities.
8. Inspect startup scripts.
9. Inspect database configuration.
10. Inspect existing documentation.
11. Identify duplicate files.
12. Identify existing user modifications.

Do not assume that the current directory structure matches the expected structure.

Create an inventory of all four applications before moving or copying anything.

IMPORTANT:
Do not delete or overwrite the original project during preparation.

Preserve all existing user changes.

---

# STEP 2 — CREATE THE FINAL ROOT STRUCTURE

Prepare the project using this structure:

Tabibi-Go/
│
├── apps/
│   │
│   ├── admin/
│   │   ├── api/
│   │   │   ├── src/
│   │   │   ├── package.json
│   │   │   ├── package-lock.json
│   │   │   └── ...
│   │   │
│   │   └── web/
│   │       ├── src/
│   │       ├── package.json
│   │       ├── package-lock.json
│   │       └── ...
│   │
│   └── client/
│       ├── api/
│       │   ├── src/
│       │   ├── package.json
│       │   ├── package-lock.json
│       │   └── ...
│       │
│       └── web/
│           ├── src/
│           ├── package.json
│           ├── package-lock.json
│           └── ...
│
├── packages/
│   └── shared/
│       └── Only if genuinely needed by the existing architecture.
│
├── scripts/
│   ├── start-admin.ps1
│   ├── start-client.ps1
│   ├── start-both.ps1
│   ├── stop-all.ps1
│   └── other useful existing scripts.
│
├── docs/
│   ├── README.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_ARCHITECTURE.md
│   ├── DEVELOPMENT_SETUP.md
│   └── other relevant documentation.
│
├── .gitignore
├── .env.example
└── README.md

This is the target structure, not permission to create unnecessary empty folders or duplicate packages.

Adapt it to the actual project.

Every existing application must be preserved.

Do not combine the four applications into one application.

---

# STEP 3 — PRESERVE THE FOUR INDEPENDENT APPLICATIONS

The four applications must remain independent.

### Admin API
Must remain the independent Admin Backend.

### Admin Web
Must remain the independent Admin Frontend.

### Client API
Must remain the independent Patient and Provider Backend.

### Client Web
Must remain the independent Patient and Provider Frontend.

IMPORTANT:

- Do not merge the two Express servers.
- Do not merge Admin and Client authentication.
- Do not replace the existing routing architecture.
- Do not create a new database.
- Preserve the shared MongoDB Atlas architecture.
- Preserve existing API responsibilities.
- Preserve existing database relationships.
- Preserve existing application configurations.

Both Admin and Client must continue working exactly according to their existing architecture.

---

# STEP 4 — FIX PATHS AND PROJECT CONFIGURATION

After organizing the files, inspect and fix everything affected by the new directory structure.

Review:

- Relative imports.
- Absolute imports.
- TypeScript path aliases.
- Vite configuration.
- Next.js configuration.
- Backend configuration.
- Environment file loading.
- Asset paths.
- Build paths.
- Test configuration.
- Migration paths.
- Seed scripts.
- File upload paths.
- Shared package references.
- Working directories.
- Startup scripts.

Ensure every application still works from its new location.

Do not use fragile paths that depend on an unexpected current working directory.

Do not introduce unnecessary architectural changes.

---

# STEP 5 — ROOT README AND DEVELOPMENT GUIDE

Create one comprehensive root README.md.

It must explain:

1. What Tabibi Go is.
2. The complete project structure.
3. The four applications.
4. The responsibilities of each application.
5. The shared MongoDB architecture.
6. Required software and versions.
7. Installation instructions.
8. Environment variable setup.
9. How to run Admin API.
10. How to run Admin Web.
11. How to run Client API.
12. How to run Client Web.
13. How to start the whole project.
14. How to stop running applications.
15. How to run tests.
16. How to build production versions.
17. Relevant troubleshooting instructions.

Write instructions that actually match the final project.

Do not invent commands.

---

# STEP 6 — ROOT STARTUP SCRIPTS

Prepare convenient PowerShell scripts where appropriate.

The root scripts should support:

- Starting Admin API.
- Starting Admin Web.
- Starting Client API.
- Starting Client Web.
- Starting both backend applications.
- Starting the complete project.
- Stopping the processes started by these scripts.

Requirements:

1. Use the actual package scripts.
2. Use the existing configured ports.
3. Avoid port conflicts.
4. Preserve independent processes.
5. Handle startup errors.
6. Provide readable console output.
7. Avoid accidentally terminating unrelated user processes.
8. Verify each startup script.

Do not hardcode incorrect ports.

Inspect the actual existing configuration before writing scripts.

---

# STEP 7 — ENVIRONMENT AND SECRETS SAFETY

Prepare complete environment templates.

Include the environment variables required by each application.

For example:

- Client API environment template.
- Admin API environment template.
- Client Web environment template.
- Admin Web environment template.

Keep real secret values private.

IMPORTANT:

- Never put MongoDB passwords in the ZIP.
- Never include SMTP passwords.
- Never include API secrets.
- Never include JWT secrets.
- Never include real card credentials.
- Never include private access tokens.
- Never expose production credentials in documentation.

Include placeholder values in .env.example files.

The README must explain where the user should create actual .env files.

Ensure actual secret-containing .env files are excluded from the archive and Git.

Do not delete existing local environment files from the original project.

---

# STEP 8 — SAFE PROJECT CLEANUP

Clean the prepared project before packaging.

Inspect:

- Unused files.
- Duplicate components.
- Duplicate utilities.
- Unused assets.
- Unused imports.
- Dead code.
- Temporary debugging files.
- Old build artifacts.
- Unnecessary generated files.
- Redundant documentation.
- Unused dependencies.
- Duplicate scripts.

IMPORTANT:

Do not delete a file simply because it appears unused.

Before removing any file:

1. Search for references.
2. Inspect imports and exports.
3. Inspect dynamic imports.
4. Inspect route configuration.
5. Inspect build configuration.
6. Inspect test references.
7. Inspect runtime file references.
8. Check migrations and deployment dependencies.

Only remove files proven to be unnecessary.

Do not remove:

- Source code.
- Required package lockfiles.
- Database migrations.
- Seed scripts.
- Required configuration.
- Tests.
- Environment templates.
- Startup scripts.
- Required public assets.
- Important documentation.
- User-created files.

Preserve the original project and perform cleanup safely in the prepared copy or staging directory.

---

# STEP 9 — DEPENDENCIES AND INSTALLATION

Ensure that every application has the correct dependency configuration.

Verify:

- package.json.
- package-lock.json.
- Existing package manager conventions.
- Required Node.js version.
- Scripts.
- Development dependencies.
- Build dependencies.

Do not upgrade packages unnecessarily.

Do not replace existing lockfiles without a technical reason.

Do not introduce a new monorepo package manager unless the existing architecture requires it.

The four applications must remain independently installable and runnable.

Document the installation commands for each application.

---

# STEP 10 — COMPLETE PROJECT VERIFICATION

Verify every application after consolidation.

### Admin API
- Dependencies install.
- Environment configuration loads.
- Database connection works when credentials are provided.
- Server starts.
- Existing API routes remain functional.
- Available tests pass.

### Admin Web
- Dependencies install.
- Application starts.
- Admin APIs are connected correctly.
- Routing works.
- Production build succeeds.
- Available tests pass.

### Client API
- Dependencies install.
- Environment configuration loads.
- Database connection works when credentials are provided.
- Server starts.
- Existing API routes remain functional.
- Available tests pass.

### Client Web
- Dependencies install.
- Application starts.
- Client APIs are connected correctly.
- Patient and Provider routing works.
- Production build succeeds.
- Available tests pass.

Also verify:

- All four applications use the correct environment configuration.
- Shared MongoDB configuration remains correct.
- No application accidentally connects to the wrong Backend.
- No broken paths remain after consolidation.

Do not report a database connection as successful unless it was actually tested.

---

# STEP 11 — CREATE ONE COMPLETE ZIP ARCHIVE

After preparing and verifying the project, create one ZIP archive named:

**Tabibi-Go-Complete.zip**

The ZIP must contain the complete organized root project:

Tabibi-Go/
├── apps/
├── packages/
├── scripts/
├── docs/
├── configuration files
└── README.md

Include:

- All application source files.
- All required configurations.
- All package manifests.
- All required lockfiles.
- All required scripts.
- All required documentation.
- All necessary static assets.
- All tests and migrations.

Exclude:

- node_modules.
- .next.
- dist.
- build.
- coverage.
- temporary caches.
- logs.
- unnecessary generated files.
- actual .env secrets.
- real credentials.
- temporary IDE files.

Do not exclude source code or important runtime files.

The archive must be portable and suitable for extraction on another development machine after environment setup and dependency installation.

Do not include a duplicate nested copy of the project.

The ZIP should contain one clean Tabibi-Go root directory.

---

# STEP 12 — VERIFY THE FINAL ZIP

After creating the ZIP:

1. Confirm the ZIP file exists.
2. Verify its archive structure.
3. Verify that all four applications are present.
4. Verify that all required source files are present.
5. Verify package manifests and lockfiles.
6. Verify startup scripts.
7. Verify documentation.
8. Verify environment templates.
9. Confirm no actual secrets are included.
10. Test extracting the archive into a separate temporary directory.
11. Verify that the extracted structure is correct.
12. Run appropriate structural and build checks against the extracted copy.

Do not deliver a ZIP that only contains shortcuts or references to files outside the archive.

The archive must contain the actual project files.

---

# STEP 13 — FINAL DELIVERY REPORT

At completion, provide:

1. Original project structure discovered.
2. Final project structure.
3. Four applications successfully organized.
4. Files moved or consolidated.
5. Unnecessary files safely removed.
6. Configuration changes.
7. Startup scripts created or updated.
8. Installation instructions.
9. Build and test results for all four applications.
10. Database connection verification results, when tested.
11. Secret protection verification.
12. ZIP extraction verification.
13. Remaining setup requirements.

Provide the actual ZIP archive as a downloadable attachment.

Clearly state the exact archive location.

If any application could not be verified, explain why.

Do not claim all applications are ready if any required checks failed.

---

# STRICT FINAL RULES

- Do not destroy the original project.
- Do not lose user changes.
- Do not merge independent applications.
- Do not merge independent backend servers.
- Do not create a new database.
- Do not expose secrets.
- Do not delete unverified files.
- Do not remove required configuration or migrations.
- Do not create duplicate copies of the same application.
- Do not package node_modules.
- Do not omit source code.
- Do not provide a ZIP containing only documentation.
- Do not claim successful builds without running them.

**FINAL OBJECTIVE: DELIVER ONE COMPLETE, CLEAN, ORGANIZED, PORTABLE TABIBI-GO PROJECT ZIP CONTAINING ADMIN API, ADMIN WEB, CLIENT API, AND CLIENT WEB UNDER ONE ROOT DIRECTORY.**