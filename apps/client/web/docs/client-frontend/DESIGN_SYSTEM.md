# Tabibi Go Client Frontend – Design System & Brand Color Foundation

## 1. Brand Intent & Color Budget

Tabibi Go is an on-demand home medical service. The interface must feel **calm, trustworthy, clean, and confident** — a quiet medical brand with one clear identity rather than a colorful app.

> **Identity Rule:** White space + Deep Teal + dark teal text. Everything else is a small detail.

### Color Budget per Screen (Light Mode)
- **~85%** white and light gray surfaces (`--surface`, `--background`)
- **~10%** Deep Teal (`--primary`, `--text-link`, active states)
- **~5%** everything else combined (Medium Teal decorative accents, Soft Orange marks, status tones)

*If a screen seems to need more color to look interesting, solve it with spacing, typography, or layout hierarchy—never by adding more color.*

### Visual Direction
- **Light Mode:** White cards and navigation surfaces over a soft `#F7F7F8` canvas, clean spacing, teal interactive anchors, and restrained hierarchy.
- **Dark Mode:** Layered dark teal-slate surfaces from deepest sidebar (`#031416`) through cards (`#0B2629`) to elevated popovers (`#12353A`), quiet muted text, and a single crisp active highlight. Never invert Light Mode and never use pure `#000000` backgrounds.

---

## 2. Official Brand Palette & Usage Rules

These seven HEX values are exact and immutable across the application, defined exclusively in [`src/app/globals.css`](../../src/app/globals.css):

| Brand Name | HEX | Role |
| --- | --- | --- |
| Light Gray | `#F7F7F8` | Light page background (`background`, `surface-secondary`) |
| Medium Teal | `#39A8AD` | Decorative secondary in Light; primary interactive color in Dark |
| Deep Teal | `#00666B` | Primary brand and action color in Light; decorative secondary in Dark |
| Aqua | `#73FFFF` | Rare tiny highlight in Dark Mode only |
| Dark Teal Black | `#051B1D` | Dark Mode background (`background`) and Light Mode primary text |
| Dark Cyan | `#003339` | Dark Mode brand active/selected surface (`surface-brand`) |
| Soft Orange | `#F2A65A` | Supplementary tiny accent (outside the core teal scale) |

### Strict Per-Color Usage Rules
- **Deep Teal (`#00666B`):** Primary buttons, active navigation, links, selected states, and Light focus rings. The only strong color in Light Mode.
- **Medium Teal (`#39A8AD`):** Decorative only in Light Mode (charts, large icons, illustrations, visual indicators). Never use for text or small icons on white (`2.85:1` contrast fails AA). In Dark Mode it becomes the primary interactive color.
- **Aqua (`#73FFFF`):** Dark Mode **only**, strictly for small high-precision details (3px active-nav indicator bar, focus outline, status dots, one key metric number). Never a background fill, never body text, never used in Light Mode (`--accent` is a reserved token in Light Mode).
- **Soft Orange (`#F2A65A`):** Tiny supplementary accents only (unread dot, `"new"` marker, secondary series/indicator). Never buttons, never text on white (fails contrast), and never warning/error semantics. Text inside an orange fill uses `#051B1D`.
- **Dark Teal Black (`#051B1D`):** Primary text color in Light Mode (instead of pure black) and main app background in Dark Mode.
- **Gradients:** Maximum **two** gradients across the entire product (`gradient-brand` and Dark-only `gradient-glow`), reserved for one hero or brand panel only. Never apply gradients to buttons, standard cards, or general backgrounds.

---

## 3. Theme Token Definitions (`src/app/globals.css`)

All color, surface, status, chart, and effect CSS custom properties are defined once inside `src/app/globals.css` as the single source of truth:
- **Light Theme:** Applied on `:root`, `:root[data-theme="light"]`, and `[data-theme="light"]` with `color-scheme: light`.
- **Dark Theme:** Defined once inside `@utility theme-dark-tokens` (`color-scheme: dark`) and applied via `@apply theme-dark-tokens` to both `:root[data-theme="dark"], [data-theme="dark"]` and the OS fallback `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) }`—preventing duplicate manual token copies.
- **Tailwind v4 `dark:` Variant:** `@custom-variant dark` follows `[data-theme="dark"]` (with `[data-theme="dark"] *`) and falls back to `@media (prefers-color-scheme: dark)` only when `:root` does not explicitly set `[data-theme="light"]`.

### Light Theme (`:root`) Tokens

| Token | Value | Purpose |
| --- | --- | --- |
| `--surface-sunken` | `#F7F7F8` | Recessed light base parity with Dark Mode |
| `--background` | `#F7F7F8` | Page background |
| `--surface` | `#FFFFFF` | Cards, forms, sidebar, navbar, tables |
| `--surface-secondary` | `#F7F7F8` | Nested areas, table headers, subtle input fills |
| `--surface-elevated` | `#FFFFFF` (+ `shadow-md`) | Dialogs, drawers, dropdowns, popovers |
| `--surface-brand` | `#E6F2F2` | Selected row, active nav background, `primary-soft` |
| `--text-primary` | `#051B1D` | Headings, body text |
| `--text-secondary` | `#3E5759` | Supporting text |
| `--text-muted` | `#617476` | Hints, placeholders, metadata (`4.6:1` on `#F7F7F8`) |
| `--text-inverse` | `#FFFFFF` | Text on Deep Teal / Light destructive buttons |
| `--text-link` | `#00666B` | Links |
| `--border` | `#E3E8E8` | Card and section borders |
| `--border-subtle` | `#EEF1F1` | Dividers inside cards |
| `--border-strong` | `#C9D3D4` | Emphasized separators |
| `--border-input` | `#7E9193` | Input borders (`3.3:1`) |
| `--border-focus` / `--focus-ring` | `#00666B` | Focus outline (`2px` solid + `2px` offset) |
| `--primary` | `#00666B` | Primary buttons, active states |
| `--primary-hover` | `#00575B` | Primary hover fill |
| `--primary-active` | `#004A4E` | Primary pressed fill |
| `--on-primary` | `#FFFFFF` | Text/icons on `--primary` |
| `--primary-soft` | `#E6F2F2` | Soft button & selected background (`#00666B` text: `5.9:1`) |
| `--secondary` | `#39A8AD` | Decorative highlights, Light charts |
| `--accent` | `#73FFFF` | Reserved token (not used in Light UI) |
| `--accent-orange` | `#F2A65A` | Small supplementary accent marks |
| `--on-accent-orange` | `#051B1D` | Text on orange fill |
| `--interactive-hover` | `#F1F5F5` | Hover on rows and ghost buttons |
| `--interactive-selected` | `#E6F2F2` | Selected item background |
| `--disabled-bg` | `#EEF1F1` | Disabled backgrounds |
| `--disabled-text` | `#8A9A9C` | Disabled text (non-essential/decorative) |
| `--overlay` | `rgb(5 27 29 / 45%)` | Modal scrim |

### Dark Theme (`[data-theme="dark"]` & OS Fallback) Tokens

Surface levels progress strictly from deepest to highest:

| Token | Value | Purpose |
| --- | --- | --- |
| `--surface-sunken` | `#031416` | Deepest surface (Sidebar) |
| `--background` | `#051B1D` | App background, navbar (with bottom border) |
| `--surface` | `#0B2629` | Cards, tables, inputs |
| `--surface-secondary` | `#0F2D30` | Nested areas, table headers, hover rows |
| `--surface-elevated` | `#12353A` (+ dark `shadow-md`) | Dialogs, drawers, dropdowns, popovers |
| `--surface-brand` | `#003339` | Active nav item, selected row |
| `--text-primary` | `#E8F1F1` | Main text |
| `--text-secondary` | `#A7BABB` | Supporting text |
| `--text-muted` | `#7F9596` | Hints, metadata (`5:1` on `#0B2629` cards) |
| `--text-inverse` | `#051B1D` | Text on Medium Teal, Orange, or Dark error fills |
| `--text-link` | `#39A8AD` | Links |
| `--border` | `#17393D` | Card borders |
| `--border-subtle` | `#11302F` | Dividers |
| `--border-strong` | `#24494D` | Emphasized separators |
| `--border-input` | `#5A7A7D` | Input borders (`3.4:1`) |
| `--border-focus` / `--focus-ring` | `#73FFFF` | Focus outline (primary legitimate Dark use of Aqua) |
| `--primary` | `#39A8AD` | Primary buttons, active states |
| `--primary-hover` | `#5CC0C4` | Primary hover fill |
| `--primary-active` | `#2E8F94` | Primary pressed fill |
| `--on-primary` | `#051B1D` | Text/icons on `--primary` (`6.25:1`) |
| `--primary-soft` | `rgb(57 168 173 / 14%)` | Soft button & selected background |
| `--secondary` | `#00666B` | Decorative fills, Dark accents |
| `--accent` | `#73FFFF` | 3px active-nav indicator bar, dots, tiny highlights |
| `--accent-orange` | `#F2A65A` | Small accent marks |
| `--on-accent-orange` | `#051B1D` | Text on orange fill |
| `--interactive-hover` | `#0F2D30` | Row and ghost hover fill |
| `--interactive-selected` | `#003339` | Selected item fill |
| `--disabled-bg` | `#11302F` | Disabled fills |
| `--disabled-text` | `#4C6A6D` | Disabled text |
| `--overlay` | `rgb(0 0 0 / 60%)` | Modal scrim |

#### Auth Mosaic Tile Tints (`src/app/globals.css`)
- Light (`:root`): `--mosaic-mist: #eef1f2`, `--mosaic-teal: #d3e9ea`, `--mosaic-teal-deep: #b9dbdc`, `--mosaic-peach: #f9dcc2`
- Dark (`[data-theme='dark']`): `--mosaic-mist: #0c272a`, `--mosaic-teal: #10383b`, `--mosaic-teal-deep: #154649`, `--mosaic-peach: #3a312b`

---

## 4. Semantic `@theme inline` & Tailwind Class Names

Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`) exposes every CSS custom property inside `src/app/globals.css` through `@theme inline` so utility classes switch themes automatically without any second config file:

| Category | CSS Custom Property | `@theme inline` Variable | Tailwind Class Examples |
| --- | --- | --- | --- |
| Surfaces | `--surface-sunken` | `--color-surface-sunken` | `bg-surface-sunken` |
| Surfaces | `--background` | `--color-background` | `bg-background` |
| Surfaces | `--surface` | `--color-surface` | `bg-surface` |
| Surfaces | `--surface-secondary` | `--color-surface-secondary` | `bg-surface-secondary` |
| Surfaces | `--surface-elevated` | `--color-surface-elevated` | `bg-surface-elevated` |
| Surfaces | `--surface-brand` | `--color-surface-brand` | `bg-surface-brand` |
| Text | `--text-primary` | `--color-content` *(and `--color-foreground`)* | `text-content` |
| Text | `--text-secondary` | `--color-content-secondary` | `text-content-secondary` |
| Text | `--text-muted` | `--color-content-muted` | `text-content-muted` |
| Text | `--text-inverse` | `--color-content-inverse` | `text-content-inverse` |
| Text | `--text-link` | `--color-link` | `text-link` |
| Borders | `--border` | `--color-line` | `border-line`, `divide-line` |
| Borders | `--border-subtle` | `--color-line-subtle` | `border-line-subtle`, `divide-line-subtle` |
| Borders | `--border-strong` | `--color-line-strong` | `border-line-strong` |
| Borders | `--border-input` | `--color-line-input` | `border-line-input` |
| Borders | `--border-focus` | `--color-line-focus` | `border-line-focus` |
| Focus | `--focus-ring` | `--color-focus-ring` | `outline-focus-ring`, `ring-focus-ring` |
| Brand | `--primary`, `--primary-hover`, `--primary-active` | `--color-primary`, `--color-primary-hover`, `--color-primary-active` | `bg-primary`, `text-primary`, `hover:bg-primary-hover`, `active:bg-primary-active` |
| Brand | `--on-primary`, `--primary-soft`, `--secondary` | `--color-on-primary`, `--color-primary-soft`, `--color-secondary` | `text-on-primary`, `bg-primary-soft`, `bg-secondary` |
| Accents | `--accent`, `--accent-orange`, `--on-accent-orange` | `--color-accent`, `--color-accent-orange`, `--color-on-accent-orange` | `dark:bg-accent`, `bg-accent-orange`, `text-on-accent-orange` |
| States | `--interactive-hover`, `--interactive-selected`, `--disabled-bg`, `--disabled-text`, `--overlay` | `--color-interactive-hover`, `--color-interactive-selected`, `--color-disabled-bg`, `--color-disabled-text`, `--color-overlay` | `hover:bg-interactive-hover`, `bg-interactive-selected`, `bg-disabled-bg`, `text-disabled-text`, `bg-overlay` |
| Status | `--status-{tone}`, `--status-{tone}-bg` | `--color-status-{tone}`, `--color-status-{tone}-bg` | `text-status-success`, `bg-status-success-bg`, `text-status-error`, `bg-status-error-bg`, etc. |
| Charts | `--chart-1` .. `--chart-4` | `--color-chart-1` .. `--color-chart-4` | `bg-chart-1`, `text-chart-2`, `fill-chart-1` .. `fill-chart-4` |
| Effects | `--shadow-sm`, `--shadow-md`, `--shadow-lg` | `--shadow-sm`, `--shadow-md`, `--shadow-lg` | `shadow-sm`, `shadow-md`, `shadow-lg` |
| Gradients | `--gradient-brand`, `--gradient-glow` | `--background-image-gradient-brand`, `--background-image-gradient-glow` | `bg-gradient-brand`, `dark:bg-gradient-glow` |

---

## 5. Status Colors & Domain Mapping

Status hues are intentionally distinct from brand teal—**never use teal to represent clinical/approval status**, and **always pair color with an icon or text label** (never color alone). Warning uses yellow-amber rather than orange so it stays visually separate from `--accent-orange`.

| Tone | Light Text / Icon | Light Background | Dark Text / Icon | Dark Background |
| --- | --- | --- | --- | --- |
| `success` | `#1E7A45` | `#E8F5EC` | `#6FD39A` | `rgb(111 211 154 / 12%)` |
| `warning` | `#8A6100` | `#FDF6DD` | `#F5C451` | `rgb(245 196 81 / 12%)` |
| `error` | `#C0352B` | `#FDECEA` | `#FF8A80` | `rgb(255 138 128 / 12%)` |
| `info` | `#2F5FD0` | `#EAF0FD` | `#8AB4FF` | `rgb(138 180 255 / 12%)` |
| `inactive` | `#5B6B6D` | `#EEF1F1` | `#A7BABB` | `rgb(167 186 187 / 10%)` |

**Domain Status Mapping (no new colors invented):**
- `pending` -> `warning`
- `approved` -> `success`
- `rejected` -> `error`
- `inactive` -> `inactive`

---

## 6. Effects (Shadows & Two Approved Gradients)

- **Shadows (`shadow-sm`, `shadow-md`, `shadow-lg`):**
  - **Light Mode:** Soft shadows tinted with Dark Teal Black (`rgb(5 27 29 / 6%–16%)`), e.g. `shadow-md: 0 8px 24px -8px rgb(5 27 29 / 12%), 0 2px 6px -2px rgb(5 27 29 / 6%)`.
  - **Dark Mode:** Deeper shadows paired with a subtle `1px` top highlight (`inset 0 1px 0 rgb(255 255 255 / 4%)`) so elevation boundaries stay crisp on dark teal surfaces.
- **`gradient-brand` (`bg-gradient-brand`):** `linear-gradient(135deg, #00666B 0%, #003339 100%)` — reserved for one brand hero/panel only.
- **`gradient-glow` (`bg-gradient-glow`, Dark Mode only):** `radial-gradient(60% 50% at 50% 0%, rgb(115 255 255 / 8%), transparent 70%)` (`none` in Light Mode) — barely visible glow behind a hero or empty state.

---

## 7. Component Color Rules

- **Primary Button:** `bg-primary` + `text-on-primary` + `hover:bg-primary-hover` + `active:bg-primary-active`. Maximum **one** primary button per screen area.
- **Secondary & Soft Buttons:** Secondary uses `bg-surface border border-line-strong text-content`; Soft uses `bg-primary-soft text-primary`.
- **Destructive Button:** `bg-status-error text-content-inverse` (`#C0352B` + `#FFFFFF` in Light: `5.5:1`; `#FF8A80` + `#051B1D` in Dark: `7.6:1`).
- **Inputs:** `bg-surface border-line-input`; focus shows `2px` `--focus-ring` outline with `2px` offset (handled globally via `:focus-visible`); error state pairs `border-status-error` with `text-status-error` helper text below.
- **Sidebar & Navbar:** Light uses `bg-surface` (`#FFFFFF`) with `border-line`; Dark uses `bg-surface-sunken` (`#031416`) sidebar and `bg-background` (`#051B1D`) navbar with `border-line`. Active item combines `bg-surface-brand`, `text-primary`, and a `3px` vertical start-edge indicator bar (`border-s-[3px]` — Light: `primary`, Dark: `accent` Aqua).
- **Cards:** `bg-surface border border-line` with **zero shadow at rest**; apply `shadow-md` only on elevated modals/popovers (`bg-surface-elevated`) or hovered interactive cards.
- **Tables:** `bg-surface` rows, `bg-surface-secondary` headers, `divide-line-subtle` dividers, `hover:bg-interactive-hover` row hover.
- **Badges:** Pill-shaped (`rounded-full`) using `text-status-{tone}` on `bg-status-{tone}-bg` with an icon or explicit label.
- **Charts:** Fixed series order using `--chart-1` .. `--chart-4`:
  - **Light:** `#00666B` -> `#39A8AD` -> `#F2A65A` -> `#051B1D`
  - **Dark:** `#39A8AD` -> `#73FFFF` -> `#F2A65A` -> `#A7BABB`

---

## 8. Accessibility, Typography, Spacing & RTL/LTR Rules

- **Verified Contrast Ratios:**
  - Primary body/heading text: `>= 7:1` (`#051B1D` on `#FFFFFF` / `#F7F7F8`; `#E8F1F1` on `#0B2629` / `#051B1D`).
  - Supporting & muted text: `>= 4.5:1` (`#617476` on `#F7F7F8` = `4.6:1`; `#7F9596` on `#0B2629` = `5:1`; `#00666B` on `#E6F2F2` = `5.9:1`; `#051B1D` on `#39A8AD` = `6.25:1`; `#FFFFFF` on `#C0352B` = `5.5:1`).
  - Input borders & focus rings: `>= 3:1` (`#7E9193` = `3.3:1`; `#5A7A7D` = `3.4:1`; `#00666B` / `#73FFFF` `2px` outline + `2px` offset).
- **Typography & Spacing:** Latin sans (`Geist` / `Plus Jakarta Sans` / `Inter`), Arabic pairing (`Cairo` / `IBM Plex Sans Arabic`), monospace (`Geist Mono`); minimum `1rem` (`16px`) body, `1.5–1.6` line-height, `4px` spacing rhythm, `44×44px` minimum touch target size, and `320px` minimum viewport width with zero horizontal overflow.
- **Bilingual Arabic RTL & English LTR:** Root `<html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>`. Always use CSS logical utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`, `rounded-s-*`, `rounded-e-*`, `border-s`, `border-e`); avoid `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`. Keep phone numbers, licenses, and alphanumeric IDs wrapped with `dir="ltr"` inside RTL sentences.

---

## 9. Governance: Ten Rules for Every Developer

1. Never scatter HEX values in components, hooks, config files, or CSS modules—use semantic Tailwind tokens (`bg-surface`, `text-content`, `border-line`, `bg-primary`) backed by `src/app/globals.css`.
2. Keep white (`#FFFFFF`) and `#F7F7F8` dominant (~85%) in Light Mode.
3. Deep Teal (`#00666B`) is the only strong interaction color in Light Mode.
4. Medium Teal (`#39A8AD`) stays secondary/decorative in Light Mode—never use it for text on white.
5. Aqua (`#73FFFF`) appears only in Dark Mode and only on tiny highlights/focus rings.
6. Soft Orange (`#F2A65A`) stays a small supplementary accent—never a button or warning color.
7. Status colors are strictly for status, always paired with an icon or text label.
8. Dark Mode preserves the exact layered surface hierarchy—never use pure `#000000`.
9. Verify contrast ratios (`>= 7:1` body, `>= 4.5:1` UI/muted text, `>= 3:1` input borders/focus).
10. Adding a new color requires adding both Light and Dark CSS variables in `src/app/globals.css`, verifying WCAG contrast, exposing it in `@theme inline`, and documenting it in `DESIGN_SYSTEM.md`. Feature folders never invent colors.
