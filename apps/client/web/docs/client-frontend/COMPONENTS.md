# Tabibi Go Client Frontend – Component Architecture (`src/components/`)

Components are organized into **four strict shared tiers** inside `src/components/`, separate from **feature-owned components** inside `src/features/<feature>/components/`.

---

## 1. Shared Component Tiers

### `src/components/ui/` — UI Primitives
- **Scope:** Low-level, domain-agnostic visual and interactive primitives usable anywhere across Public, Auth, Patient, and Provider surfaces.
- **Planned Components (`.jsx`):**
  - Form controls: `Button.jsx` (primary, secondary, outline, ghost, danger, loading state), `Input.jsx`, `Textarea.jsx`, `Select.jsx`, `Checkbox.jsx`, `Radio.jsx`, `Switch.jsx`
  - Visual containers: `Badge.jsx`, `Avatar.jsx`, `Card.jsx`, `Separator.jsx`
  - Interactive overlays & feedback: `Dialog.jsx`, `Sheet.jsx`, `Dropdown.jsx`, `Tabs.jsx`, `Tooltip.jsx`, `Skeleton.jsx`
- **Strict Rules:** Zero feature imports (`src/features/*`), zero business status enums, zero direct `fetch` calls. Use semantic Tailwind tokens and logical CSS utilities (`ps-`, `pe-`, `ms-`, `me-`). Built on native `<dialog>` / headless accessible patterns supporting focus trap and `Escape` dismissal.

### `src/components/layout/` — Layout & Navigation Shells
- **Scope:** Structural page shells and role-isolated navigation landmarks.
- **Planned Components (`.jsx`):**
  - Public: `PublicHeader.jsx`, `PublicFooter.jsx`
  - Auth: `AuthLayout.jsx`
  - Patient: `PatientLayout.jsx`, `PatientSidebar.jsx`
  - Provider: `ProviderLayout.jsx`, `ProviderSidebar.jsx`
  - Shared Workspace Frame: `AppHeader.jsx` (notification bell link, role/user badge, language/direction toggle), `MobileNavigation.jsx`, `PageContainer.jsx`
- **Strict Rules:** Keep Patient navigation strictly isolated in `PatientSidebar` and Provider navigation strictly isolated in `ProviderSidebar` (with zero Wallet/Commission/Ledger links). Keep heavy layout chrome as Server Components, pushing only interactive mobile drawers, dropdowns, and active-link highlights into small `"use client"` leaves.

### `src/components/shared/` — Multi-Feature Reusable Components
- **Scope:** Domain-neutral composite widgets reused by two or more features without embedding domain-specific forms or API mutations.
- **Planned Components (`.jsx`):**
  - Headings & navigation: `PageHeader.jsx`, `SectionHeader.jsx`, `Breadcrumbs.jsx` (`<nav aria-label="Breadcrumb">`)
  - States & feedback: `StatusBadge.jsx` (icon + text mapping for request/offer/booking/verification/document states—never color alone), `EmptyState.jsx`, `ErrorState.jsx`, `LoadingState.jsx`
  - Interaction helpers: `ConfirmationDialog.jsx`, `SearchInput.jsx`, `Pagination.jsx`, `RatingStars.jsx`, `RoleGuard.jsx`
- **Promotion Rule:** Never place a single-feature component in `shared/` unless at least two independent features reuse it with plain props.

### `src/components/forms/` — Accessible Form Wrappers
- **Scope:** Reusable accessible form field abstractions shared across Auth, Patient, and Provider flows.
- **Planned Components (`.jsx`):**
  - `FormField.jsx` (binds visible `<label htmlFor>`, helper hint via `aria-describedby`, validation error via `aria-invalid`, and required cues)
  - `FormErrorSummary.jsx` (accessible summary alert for failed submissions)
  - `PasswordInput.jsx` (password visibility toggle with descriptive `aria-label`)
  - `OtpInput.jsx` (accessible 6-digit OTP entry for verification/password reset)
  - `EgyptianLocationFields.jsx` (governorate, city, and street inputs matching backend `address`/`location` contracts)

---

## 2. Composition & Accessibility Standards

1. **One Component Per File:** Keep component files `PascalCase.jsx` (~100–200 lines max). Extract sub-components rather than building monolithic view files.
2. **Native HTML Semantics First:** Prefer native `<button type="button|submit">`, `<a href>` (via `next/link`), `<label>`, `<input>`, `<select>`, and `<dialog>` over clickable `<div>`/`<span>` elements.
3. **Avoid Client Barrel Bloat:** Do not import massive `index.js` re-export barrels inside `"use client"` files so Next.js / Turbopack tree-shakes client bundles cleanly.
4. **RSC Boundary Hygiene:** Wrap dynamic or stateful subtrees with `"use client"` at the lowest possible UI leaf, passing server-rendered JSX via `children` when wrapping layouts.
