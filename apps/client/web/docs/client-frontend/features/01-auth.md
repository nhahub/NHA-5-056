# TABIBI GO — FEATURE 01: AUTHENTICATION
## Frontend for the existing Client API — premium UI

Act as a senior product designer and senior Next.js engineer in one person: you design with taste and you ship clean, working code.

---

# 0. HOW TO WORK (read first)

Goal: build the Authentication frontend in apps/client/web and connect it to the existing Client API in apps/client/api. The backend already exists: your job is the UI, the flow and the wiring.

- Start coding right away. Do not audit the whole backend first. Read a backend route and its controller only at the moment you are about to wire that endpoint.
- Backend rule:
  - Never change apps/client/api on your own.
  - When something in the backend is wrong, missing, or doesn't fit this flow, pause at that moment and send me:
    1. the problem, in 1–2 lines
    2. why it breaks our flow
    3. the exact minimal fix you propose (files + change)
    4. the question: "Apply this fix?"
  - Then wait for my answer:
    - I approve: apply only that backend change, then continue the frontend exactly where you stopped.
    - I refuse: adapt the frontend and continue.
  - If you find several issues at the same moment, ask about them together in one message.
- Progress file: after each milestone, update apps/client/web/docs/progress/01-auth.md (max 40 lines) with:
  - what is done
  - files changed
  - endpoints used
  - backend issues and my decisions
  - the next step

  If the conversation gets compacted, re-read this file and the progress file, then continue.
- Milestones, in order:
  1. Foundation pieces auth needs (only what is missing)
  2. Auth layout: ArchPanel, AuthHeader, StepProgress
  3. Entry and Password screens, wired
  4. Verify and Create screens, wired
  5. Role screen, wired
  6. Forgot and Reset screens, wired
  7. Post-auth routing, intent, returnTo, session restore
  8. English, dark mode and accessibility pass
  9. Design QA + flow checks + build/lint
- JavaScript/JSX only (.js, .jsx, .css). No TypeScript. Follow CLAUDE.md.

---

# 1. CONTEXT

Project root: D:/Khaled-Projects/tabibi-go
- Client frontend: apps/client/web (this feature)
- Client API: apps/client/api (existing; change only with my approval)
- Admin apps: apps/admin/* (never touch)
- Roles: Patient and Provider. Admin auth is separate.

Docs:
- apps/client/web/docs/client-frontend/ARCHITECTURE.md
- apps/client/web/docs/client-frontend/DESIGN_SYSTEM.md

Read only the sections you need. Colors come only from the design-system tokens.

Stack (approved; use what already exists, add only what is missing):
- Next.js 16 App Router + React 19
- Tailwind CSS v4 + design tokens
- next-intl, @tanstack/react-query
- react-hook-form + zod + @hookform/resolvers
- radix-ui, class-variance-authority + clsx + tailwind-merge
- lucide-react, sonner, next-themes, input-otp, @react-oauth/google

Next.js 16 notes: proxy.js replaces middleware; params, searchParams, cookies() and headers() are async; there is no next lint (run ESLint directly).

Connection:
- The browser calls only the same-origin path /api/v1/*. next.config rewrites it to the Client API (CLIENT_API_URL, server-only env), mapped to the API's real base path.
- Server code calls CLIENT_API_URL through a 'server-only' module and forwards the Cookie header.
- Never use NEXT_PUBLIC_CLIENT_API_URL or hardcoded URLs.
- Session: expected to be an httpOnly cookie set by the API.
  - If the API returns a token in the response body instead, keep it in memory only (never localStorage/sessionStorage) and raise it as a backend issue (fix: httpOnly cookie).
  - The same applies to an OTP verification token.

---

# 2. THE FLOW

## Entry — /auth
- One entry for everyone: phone number or Google. The user never chooses between "login" and "sign up".
- Phone:
  - existing account with a password: go to /auth/password
  - existing account that only uses Google: show an inline note and highlight the Google button
  - new number: send an OTP (purpose signup), then go to /auth/verify
- Google (official button, ID-token credential, verified by the backend):
  - existing account: signed in, then routed by role
  - new account: go to /auth/role, or straight to the provider role when intent=provider

## Password — /auth/password
- Masked phone with a "change" link.
- Password field with show/hide.
- Primary button "Sign in", plus a "Forgot password?" link.
- A wrong password shows an inline error, with no page reload.

## Verify — /auth/verify
- 6 cells, built with input-otp: LTR, numeric, autocomplete="one-time-code".
- Paste fills every cell, backspace moves back, the form submits automatically on the 6th digit.
- Resend countdown starts at 60s (use the server's value if the API returns one).
- Designed states: wrong code, expired code, too many attempts (with time left), rate limited.
- Purposes: signup and reset.
- To test locally you must be able to see the code. If the backend offers no development way to see it, raise a backend issue (fix: log the code to the API console in development only).

## Create — /auth/create
- Full name:
  - at least 3 words
  - helper text: it must match the national ID
  - soft hint when it is not written in Arabic
- Password:
  - at least 8 characters, with at least one letter and one number
  - show/hide toggle and a live checklist
- On success the account exists and the session is active. Then go to /auth/role, or straight to the provider path when intent=provider.

## Role — /auth/role
- Two cards in a radio group with arrow-key support. Side by side on desktop, stacked on mobile.
- Patient "محتاج رعاية" / Provider "بقدّم رعاية".
- The role is saved by the backend and can be set once only.

## Forgot — /auth/forgot → /auth/verify (purpose reset) → /auth/reset
- Phone, prefilled when known.
- The response must not reveal whether the number exists.
- /auth/reset: new password + confirm, then the user is signed in and routed.

## Routing after auth
One pure function, resolveRedirect(user, { intent, returnTo }):
1. No role:
   - intent=provider: set the role to provider through the API, then resolve again
   - otherwise: /auth/role
2. Patient: a valid returnTo, else "/".
3. Provider: onboarding incomplete goes to /provider/onboarding, else /provider/dashboard.

- returnTo accepts only same-origin relative paths that start with a single "/":
  - reject "//", "/\", absolute URLs and javascript:/data: schemes
  - reject paths under /auth
- Signed-in users who open /auth are redirected on the server by the auth layout (no flash of the form).
- intent=provider stays across all steps. It shows the provider tagline, provider chips and the badge "تسجيل مقدم خدمة", and skips the Role step for new accounts.
- An existing Patient who signs in with intent=provider:
  - toast "الرقم ده مسجّل كحساب مريض"
  - the role stays Patient (never convert it)
  - routed as a Patient
- Placeholder pages to test the redirects: "/", /provider/onboarding, /provider/dashboard.

## Step counter
| Path | Counter |
|---|---|
| New phone user | 1/3 Verify → 2/3 Create → 3/3 Role |
| intent=provider | 1/2 → 2/2 |
| Forgot | 1/2 Verify → 2/2 Reset |
| New Google user | Role only, no counter |

---

# 3. API THE FRONTEND NEEDS

Logical operations:
- checkPhone(phone): { exists, method: password | google | none }
- sendOtp(phone, purpose)
- verifyOtp(phone, code, purpose)
- register(fullName, password)
- login(phone, password)
- googleSignIn(credential)
- setRole(role)
- resetPassword(newPassword)
- getMe()
- logout()

Rules:
- Map each one to the real endpoint when you wire it. If an operation has no endpoint, or behaves differently from this flow, that is a backend issue: pause and ask (section 0).
- Error handling:
  - If the API returns error codes, map each code to a translated message.
  - Otherwise map by HTTP status and message.
  - Unknown errors use a generic translated message. Never show raw API text.
- Phone normalization (frontend):
  - convert ٠-٩ and ۰-۹ to 0-9, strip spaces
  - accept 10… or 010…
  - valid when /^01[0125]\d{8}$/
  - display grouped as 010 1234 5678
  - send the format the API expects

---

# 4. DESIGN — PREMIUM, NOT "AI-GENERATED"

## 4.1 Principles
- Restraint is the luxury: generous white space, one accent color, few elements per screen.
- Hierarchy comes from size, weight and color, not from boxes, borders and shadows.
- Every screen answers one question and has one primary action. Secondary actions are quiet text links.
- Pixel discipline:
  - 4px grid and aligned edges
  - radii only 10 (chips), 14 (inputs, buttons), 20 (cards) and 32 (panels)
  - icons 20px with stroke 1.75
- Every interactive element has designed states: hover, focus-visible, pressed, disabled, loading, error and success.
- The bar is a polished product a top design studio would ship, built from our own identity. Do not copy any existing product.

## 4.2 Never (these make a UI look AI-generated)
- Purple, indigo or pink gradients, gradient text, glassmorphism or backdrop-blur cards, floating blobs, neon glows.
- A centered card floating on a gradient background (the template auth page).
- Sparkle icons, emojis, stock or 3D illustrations, medical clip-art (stethoscope collages, ECG lines, hearts).
- The default Tailwind/shadcn look (gray-500 text, indigo buttons, default shadows), or raw HEX values in components.
- Shadows on everything, cards inside cards, an icon inside every input.
- Fade-in-up on every element at load, hover scale on cards, bouncy easing.
- Marketing filler ("Unlock", "Seamless", "Your health journey starts here"), fake stats, fake testimonials, fake trust badges.

## 4.3 The Arched Window (signature)
The arch stands for care coming to your home, seen through a window.
- Shape: a tall arch with a semicircular top and 32px bottom corners, about 420px wide and 78vh tall (max 720px), centered in the brand panel.
- Fill: the gradient-arch token. If it doesn't exist, add it to the centralized tokens and DESIGN_SYSTEM.md; never hardcode it.
  - vertical gradient: Medium Teal at the top → Deep Teal around the middle → Dark Cyan at the bottom
  - a soft radial Aqua light at the top center (about 15%)
- Inner frame: a second arch outline inset 14px, 1px, white at about 14% opacity, like a real window frame.
- Sun: a 28px Orange disk centered horizontally, about 22% from the top, with a soft halo. This is the only Orange on the screen, and the Aqua light is the only Aqua.
- Inside the bottom of the arch:
  - the tagline, display size, inverse text color
  - a row of outlined chips (semi-transparent white border, 13px)
- Copy:
  - default tagline "الرعاية بتيجي لحد بيتك." — chips: علاج طبيعي · تمريض منزلي · كشف في البيت
  - provider tagline "اشتغل في تخصصك، والحالات تيجي لحد عندك." — chips: سعرك بإيدك · مواعيدك بإيدك
- Panel around the arch: Light Gray (light) or the sunken surface (dark), radius 32, 24px inset.
- One load moment, once per visit: the sun rises 12px and fades in over 700ms ease-out. Static with prefers-reduced-motion.
- The wordmark "طبيبي جو" / "Tabibi Go" uses a small arch logomark (about 16x20, Deep Teal) next to it.

## 4.4 Layout
- Desktop (>=1024px):
  - form column at the inline-start, about 44%, on the white surface (dark: background)
  - brand panel at the inline-end, about 56%
  - form max-width 400px, vertically centered, header at the top of the column, legal caption at the bottom
- Tablet (640–1023px): a 220px band above the form, showing the top of the arch with the sun and the tagline.
- Mobile (<640px): a 120px band with the arch top, the sun and the wordmark, then the form.
  - Use dvh units, so the keyboard never hides the primary button.
  - No horizontal scroll at 360px.
- Vertical rhythm in the form:
  - title, then 8px, then subtitle, then 32px
  - fields with 16px gaps, then 24px
  - primary button, then 16px, then secondary links
- Header:
  - wordmark at the start
  - at the end: language switcher (text button "English" / "العربية") and theme toggle (icon button), both 40px ghost buttons
  - on multi-step paths: a back button (mirrored chevron) and the step progress

## 4.5 Components
- Inputs:
  - 52px tall, radius 14, 1px input-border token, surface background
  - label above the field (a placeholder is never the label)
  - focus: primary border + a soft focus ring
  - error: error border, plus an icon and a message below
- Phone field: a fixed "+20" segment separated by a hairline divider, LTR, digits grouped while typing, tabular numbers.
- Primary button:
  - solid primary, 52px tall, radius 14, 16px medium text, full width
  - hover: primary-hover; pressed: primary-active + a very slight press
  - loading: a spinner replaces the label and the button keeps its width
  - disabled: muted
- Google: the official GoogleLogin button, rectangular, full form width, locale matching the UI, outline theme in light and filled_black in dark.
- OTP cells:
  - 52x60, radius 14, 10px gap, tabular numbers
  - active cell: primary border + caret
  - error: one subtle 4px shake (200ms), skipped with reduced motion
- Role cards:
  - radius 20, 1px border
  - icon inside a small arch-shaped frame (56px), which echoes the brand arch
  - title 18 bold, description 14 in secondary text
  - selected: 2px primary border, primary-soft background and a check badge
  - hover: stronger border
- Step progress: thin segmented bar (4px tall, 4px gaps); done and active segments in primary, upcoming in the border color; caption "خطوة 1 من 3".
- Alerts: inline, soft status background + icon + text. Toasts (sonner) styled with the tokens, top-center, RTL-aware.
- Success moment after the last step: the form column shows a small arched check badge and "تمام، يلا بينا" for at most 800ms, then redirects.

## 4.6 Type and color
- Font: IBM Plex Sans Arabic only, via next/font (arabic + latin, weights 400/500/700).
- Never letter-space Arabic. Use tabular numbers for phone numbers, codes and countdowns.
- Type scale:
  - display 40/48 bold
  - title 28/36 bold
  - subtitle and body 16/26
  - label 14/20 medium
  - caption 13/18
- Light mode: white dominant, Light Gray background, Deep Teal for actions, Medium Teal only as small accents.
- Dark mode is crafted, not inverted:
  - use the defined surface levels, never pure black
  - Medium Teal is the interactive color
  - Aqua only in the arch light

## 4.7 Motion
- Only on state changes, 160–260ms, ease-out.
- Step change: fade + 12px slide from the inline-end (through an auth template.js), reversed when the user goes back.
- Everything is static with prefers-reduced-motion.

## 4.8 Copy (Egyptian Arabic; English is natural and short, never a literal translation; no emojis)
- Entry:
  - title "خلّينا نبدأ برقمك"
  - subtitle "لو عندك حساب هندخّلك، ولو جديد هنعملك حساب في دقيقة."
  - label "رقم الموبايل"
  - button "كمّل"
  - divider "أو"
  - provider link "مقدم خدمة؟ انضم لينا"
  - Google-linked note "الرقم ده مربوط بحساب Google. كمّل بـ Google."
  - legal caption "بالاستمرار إنت موافق على الشروط وسياسة الخصوصية"
- Password:
  - title "أهلاً بيك تاني"
  - label "الباسورد"
  - button "دخول"
  - links "نسيت الباسورد؟" and "تغيير"
- Verify:
  - title "اكتب الكود"
  - subtitle "بعتنالك كود من 6 أرقام على {phone}"
  - link "تعديل الرقم"
  - resend "ابعت الكود تاني بعد {time}" / "ابعت الكود تاني"
  - errors: "الكود مش صح، جرّب تاني" / "الكود خلصت صلاحيته، اطلب كود جديد" / "حاولت كتير، جرّب تاني بعد {time}"
- Create:
  - title "بيانات حسابك"
  - name label "الاسم بالكامل زي البطاقة"
  - name helper "لازم يطابق البطاقة وقت التحقق من الهوية"
  - non-Arabic hint "اكتبه بالعربي زي ما هو في البطاقة"
  - password checklist "8 حروف على الأقل" · "فيه حرف" · "فيه رقم"
  - button "إنشاء الحساب"
- Role:
  - title "إنت هنا عشان إيه؟"
  - Patient card "محتاج رعاية" — "احجز دكتور أو ممرض أو أخصائي يجيلك البيت." (icon House)
  - Provider card "بقدّم رعاية" — "اعرض خدماتك في تخصصك واستقبل حالات." (icon Stethoscope)
  - caption "الاختيار ده بيتثبّت على حسابك."
  - button "كمّل"
- Forgot:
  - title "نسيت الباسورد؟"
  - subtitle "اكتب رقمك وهنبعتلك كود تعمل بيه باسورد جديد."
  - button "ابعت الكود"
- Reset:
  - title "باسورد جديد"
  - fields "الباسورد الجديد" and "أكّد الباسورد"
  - button "احفظ وادخل"
- Network error: "في مشكلة في الاتصال، جرّب تاني."

---

# 5. LOCALIZATION
- next-intl:
  - Arabic default at /auth/..., English at /en/auth/...
  - the choice persists in the NEXT_LOCALE cookie
  - the server renders the correct lang and dir, so there is no flash
- Messages in src/messages/{ar,en}/auth.json (+ common.json). No user-facing string in JSX, including aria-labels, toasts, API errors and the countdown (ICU plurals).
- Arabic: lang="ar" dir="rtl". English: lang="en" dir="ltr". Phone and OTP fields stay LTR in both.
- Logical CSS only: ms/me, ps/pe, start/end. Never left/right.

---

# 6. FRONTEND ARCHITECTURE
- app/[locale]/(auth)/auth/ holds the routes: page.js, password/, verify/, create/, role/, forgot/, reset/
  - layout.js (server): redirects signed-in users and sets noindex metadata
  - template.js: step transitions
- src/features/auth/
  - components/: ArchPanel, AuthHeader, StepProgress, PhoneField, PasswordField, PasswordChecklist, OtpInput, RoleCard, GoogleButton, ArchLoader
  - hooks/: useMe, useAuthFlow, useRequireAuth, one mutation hook per operation
  - services/: auth-api.js (browser) and auth-server.js ('server-only')
  - schemas/: zod schemas
  - utils/: normalize-phone, mask-phone, resolve-redirect, safe-return-to
- src/components/ui/: only generic pieces (Button, Input, Field, Alert, Skeleton).
- Keep page.js thin. Server Components by default; 'use client' only on the forms and controls. ArchPanel is pure CSS and server-rendered.
- State:
  - useMe() with TanStack Query is the only source of the current user: loaded once, no refetch on window focus.
  - Logout calls queryClient.clear() and router.refresh().
  - Flow state (phone, purpose, intent, returnTo) lives in the URL or sessionStorage, and is cleared on success.
  - GoogleOAuthProvider wraps the auth layout only.
- proxy.js: next-intl handling, plus a redirect for guests on protected routes based on cookie presence only.
- Forms: React Hook Form + zod.
  - validate on blur and on submit
  - errors linked with aria-describedby
  - focus the first invalid field

---

# 7. ACCESSIBILITY AND PERFORMANCE
- Visible labels on every field; API errors announced in an aria-live="polite" region.
- Focus moves to the step title after each step change.
- Visible focus everywhere, targets >= 44px, full keyboard support (role cards included).
- Color is never the only signal; reduced motion is respected.
- Minimal client JavaScript. No layout shift: skeletons match the final layout, and buttons keep their width while loading.

---

# 8. DONE CHECKLIST
Design QA (all must be true):
- One primary action per screen, with nothing competing with it.
- Nothing from section 4.2 appears anywhere.
- 4px grid, aligned edges, only the allowed radii, consistent icons.
- Every interactive element has all of its states.
- Arabic and English both look intentional (line lengths, alignment, LTR numbers).
- Dark mode reviewed on its own.
- 360px works: no horizontal scroll, the button stays visible above the keyboard.

Flows against the real API:
1. new patient
2. new provider (intent=provider)
3. existing patient login
4. existing provider login
5. Google new user
6. Google existing user
7. forgot password
8. intent=provider with an existing patient
9. returnTo, valid and malicious
10. wrong / expired OTP
11. wrong password
12. network failure

If a flow can't run because of the backend, it is a backend issue (section 0). A real Google sign-in needs me; mark it "needs manual check".

Final:
- The build and lint of apps/client/web pass.
- The progress file is updated.
- Your final message lists:
  - what was built
  - the backend changes applied with my approval
  - any open backend issues
  - the exact URLs for me to review each screen in Arabic and English, light and dark