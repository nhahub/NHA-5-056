# Feature 00 exact implementation delta

Baseline: `tabibi-go-web-localization-fixed.zip`. **20 modified, 10 added, 0 removed** implementation/test/config files. Separate report/evidence files are additional documentation only.

| Change | File | Explanation |
|---|---|---|
| Modified | `.env.example` | Document actual server/public URL and cookie contracts; example only. |
| Modified | `next.config.mjs` | Use resolveApiConfig for the existing /api/v1 and /uploads rewrites; production validates upstream. |
| Modified | `package.json` | Add two test scripts; no dependencies/lock changes. |
| Modified | `src/app/[locale]/(patient)/patient/layout.js` | Pass server-verified Patient ID to SessionQueryBoundary; no business logic changes. |
| Modified | `src/app/[locale]/(provider)/provider/layout.js` | Pass server-verified Provider ID to SessionQueryBoundary; no business logic changes. |
| Modified | `src/app/[locale]/(public)/services/[id]/page.js` | Server metadata uses absolute serverApiRequest instead of browser-relative fetch; existing metadata fallback kept. |
| Modified | `src/app/sitemap.js` | Correct server API URL and catalog paging (backend max 50); no silent transport fallback. |
| Modified | `src/features/auth/hooks/useAuthMutations.js` | Existing logout cancels pending queries before clearing cache, preserving redirect behavior. |
| Modified | `src/features/auth/hooks/useFinishAuth.js` | Cancel/clear prior identity cache before checking new cookie; no retry on session confirmation. |
| Modified | `src/features/auth/hooks/useMe.js` | Current-user query immediately stale; revalidate on focus; preserve existing key. |
| Modified | `src/features/auth/services/auth-api.js` | Forward signal to getMe and reject malformed successful user response; no account endpoint changes. |
| Modified | `src/features/auth/services/auth-server.js` | Use server-only shared API and named-cookie checkSession; existing redirect functions unchanged. |
| Modified | `src/features/provider/api/provider-server.js` | Unify absolute URL and public revalidation; propagate transport errors, preserve genuine detail 404. |
| Modified | `src/features/provider/api/upload.js` | Compatibility re-export of shared progress/cancellation upload. |
| Modified | `src/features/provider/lib/photo.js` | Server absolute photo URL uses same configured Client API; preserve existing public URL rules. |
| Modified | `src/lib/api/client.js` | Single browser/server transport, JSON/FormData/text/empty decode, status/code/details/retry-after, abort/network errors. |
| Modified | `src/lib/api/documents.js` | Reuse shared uploader for actual proxy-upload contract and validate document response; optional signal. |
| Modified | `src/lib/site.js` | Validate canonical origin and support legacy NEXT_PUBLIC_APP_URL. |
| Modified | `src/providers/AppProviders.jsx` | Delegate existing single QueryClient creation to shared factory. |
| Modified | `src/proxy.js` | Resolve same named cookie as server session; preserve existing locale/protected-path guard. |
| Added | `src/lib/api/config.mjs` | Shared API origin, safe endpoint path/query serialization, canonical site and cookie configuration. |
| Added | `src/lib/api/server-options.mjs` | Named cookie serialization and authenticated no-store options, independently testable. |
| Added | `src/lib/api/server.js` | Server-only wrapper, absolute upstream and selective cookie forwarding. |
| Added | `src/lib/api/session.mjs` | Bounded read-only session verification state machine, guest vs unavailable. |
| Added | `src/lib/api/upload.js` | Shared multipart builder, fetch/XHR progress path, decoder, cancellation cleanup and validation. |
| Added | `src/lib/query/SessionQueryBoundary.jsx` | Gate protected workspace children until cache scope matches authenticated identity. |
| Added | `src/lib/query/client.js` | Central QueryClient constructor, existing TanStack library only. |
| Added | `src/lib/query/policy.mjs` | Default retries and cache reset protocol. |
| Added | `tests/feature00-infrastructure.test.mjs` | 21 executable isolated tests including loopback native HTTP. |
| Added | `tests/feature00-query-runtime.test.mjs` | Two actual TanStack tests; BLOCKED by missing dependencies. |

Backend files: 0 changes. Dependency lock: unchanged. No feature pages added. No application file removed. No Git commits. The patch contains only these 30 files, not generated logs or the report.
