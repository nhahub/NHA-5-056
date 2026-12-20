# Environment handoff

Use your existing local environment files; back them up privately before copying the source. Never replace them with this archive's examples. `.env` files are excluded. Existing `.env.example` templates are included in both applications. In the packaged API example only, R2 deployment identifiers and sender email were replaced with placeholders; the original working copy was not altered. No production credentials are needed to inspect the source.

## Client API (`api/`)

| Variables | Purpose / handling |
|---|---|
| PORT, NODE_ENV | Server runtime; development fallback port 5000. |
| MONGO_URI, MONGO_DB_NAME | Required database connection and database selection; default database name `tabibi_go`. Use an isolated development database, never production for testing. |
| JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, JWT_PENDING_SECRET, OTP_SECRET | Server-only signing secrets. Configure real values privately. |
| JWT_ACCESS_EXPIRY, JWT_REFRESH_EXPIRY, SESSION_IDLE_TIMEOUT, SESSION_COOKIE_NAME | Token/session policy. Existing fallback access 15m, refresh 7d, idle 30 minutes; cookie name defaults to jwt. Keep frontend cookie name synchronized. |
| GOOGLE_CLIENT_ID | OAuth client identifier; configure for Google sign-in. |
| SMTP_EMAIL, SMTP_APP_PASSWORD | Mail transport and OTP; password server-only. |
| INTERNAL_SERVICE_SECRET, ADMIN_SERVICE_SECRET, INTERNAL_API_KEY, ALLOW_INSECURE_INTERNAL_API_KEY | Existing inter-service authentication settings/legacy aliases; keep server-only, avoid insecure fallback. |
| STORAGE_PROVIDER, STORAGE_PATH | Storage configuration and legacy disk upload directory. |
| R2_ACCOUNT_ID, R2_ENDPOINT, R2_BUCKET, R2_REGION | Cloudflare R2 configuration. |
| R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_UPLOAD_TOKEN_SECRET | Server-only object-storage credentials/signing secret. |
| R2_UPLOAD_URL_EXPIRES_SECONDS, R2_DOWNLOAD_URL_EXPIRES_SECONDS, R2_KEEP_LOCAL_UPLOADS | Upload/download policy. |
| CLIENT_PUBLIC_URL, API_BASE_URL | Public/client origin or URL references; inspect consumers before setting. |
| TEST_MONGO_URI, TEST_R2_* | Isolated integration tests only; never provide production credentials or enable writes against live storage. |

## Client Frontend (`web/`)

| Variables | Purpose / handling |
|---|---|
| CLIENT_API_URL | Server-only absolute HTTP(S) upstream ending in `/api`; dev fallback `http://localhost:5000/api`; required in production unless legacy public alias supplied. |
| NEXT_PUBLIC_CLIENT_API_URL | Legacy public upstream alias; prefer CLIENT_API_URL. |
| NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_APP_URL | Public canonical site URL; required in production via either name; dev fallback `http://localhost:3000`. |
| NEXT_PUBLIC_GOOGLE_CLIENT_ID | Public OAuth client ID. |
| NEXT_PUBLIC_PHOTO_HOSTS | Comma-separated permitted remote HTTPS image hosts. |
| SESSION_COOKIE_NAME | Server-side cookie name; match API if overriding jwt. |
| NODE_ENV | Framework runtime environment. |
| TABIBI_*, CHROMIUM_EXECUTABLE | Browser test parameters; storage-state paths are private and must not be committed or archived. |

## Detected variable names (source references, not all are mandatory)

### api

`ADMIN_SERVICE_SECRET`, `ALLOW_INSECURE_INTERNAL_API_KEY`, `API_BASE_URL`, `CLIENT_PUBLIC_URL`, `GOOGLE_CLIENT_ID`, `INTERNAL_API_KEY`, `INTERNAL_SERVICE_SECRET`, `JWT_ACCESS_EXPIRY`, `JWT_ACCESS_SECRET`, `JWT_PENDING_SECRET`, `JWT_REFRESH_EXPIRY`, `JWT_REFRESH_SECRET`, `MONGODB_URI`, `MONGO_DB_NAME`, `MONGO_URI`, `NODE_ENV`, `OTP_SECRET`, `PORT`, `R2_ACCESS_KEY_ID`, `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_DOWNLOAD_URL_EXPIRES_SECONDS`, `R2_ENDPOINT`, `R2_KEEP_LOCAL_UPLOADS`, `R2_REGION`, `R2_SECRET_ACCESS_KEY`, `R2_UPLOAD_TOKEN_SECRET`, `R2_UPLOAD_URL_EXPIRES_SECONDS`, `SESSION_COOKIE_NAME`, `SESSION_IDLE_TIMEOUT`, `SMTP_APP_PASSWORD`, `SMTP_EMAIL`, `STORAGE_PATH`, `STORAGE_PROVIDER`, `TABIBI_TEST_API_URL`, `TABIBI_TEST_FOLLOW_PROVIDER_ID`, `TABIBI_TEST_ISOLATED_DATABASE`, `TABIBI_TEST_PATIENT_A_TOKEN`, `TABIBI_TEST_PATIENT_B_TOKEN`, `TABIBI_TEST_PROVIDER_TOKEN`, `TEST_MONGO_URI`, `TEST_R2_ACCESS_KEY_ID`, `TEST_R2_ALLOW_WRITES`, `TEST_R2_BUCKET`, `TEST_R2_ENDPOINT`, `TEST_R2_SECRET_ACCESS_KEY`

### web

`CHROMIUM_EXECUTABLE`, `CLIENT_API_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_CLIENT_API_URL`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_PHOTO_HOSTS`, `NEXT_PUBLIC_SITE_URL`, `NODE_ENV`, `SESSION_COOKIE_NAME`, `TABIBI_BASE_URL`, `TABIBI_CAPTURE_SCREENSHOTS`, `TABIBI_PROVIDER_STATE`, `TABIBI_SERVICE_ID`, `TABIBI_TEST_OUTPUT`

Variables read dynamically or documented only in an integration script may require further review. No Admin source or Admin env template is available, so its full environment contract is not verified. The Client API documentation references separate Admin port 5001 and a shared database. Do not merge the servers. Configure MongoDB, SMTP, Google OAuth and R2 only as required for the feature being tested. Startup seeds professions; do not start against a production database.
