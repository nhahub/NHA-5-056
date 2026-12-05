# Tabibi Go — Brand logo unification

## Scope and provenance
Baseline: `tabibi-go-payment-simulation.zip` (1,527 files). Original archive left untouched. No business-logic changes were made **for branding**. The separately supplied Feature 11 specification is addressed in `FEATURE_11_IMPLEMENTATION_REPORT.md`.

The original Patient Dashboard logo used `web/public/images/brand/tabibigo-wordmark-teal.png` (257 × 56 RGBA, visible artwork 228 × 56). The new canonical `wordmark.png` is a byte-for-byte pixel match of that artwork after trimming transparent padding; it is not a traced or generated redraw. The dark version uses the existing dominant mint logo ink (#6eebb6); the light version uses existing teal (#004b46). CSS masks preserve alpha and geometry, applying a uniform brand ink rather than preserving source pixel color variations. The original logo is small; no original high-resolution vector wordmark was supplied.

The final arrow symbol in the wordmark is joined to the letters, so a literal crop would cut through its artwork. The compact `icon.png` instead extracts the silhouette from the user's supplied standalone black arrow artwork, removes the light background with an alpha mask, and applies existing brand teal. This is a deliberate decision to retain the supplied independent symbol, not an exact pixel crop of the wordmark. It is 805 × 688 pixels. No generative redesign was used. The supplied alternative full-wordmark photograph and white/teal renderings were not used as replacement artwork.

## Exactly two artwork variants
- `images/brand/wordmark.png`: full mark, used where space permits.
- `images/brand/icon.png`: compact symbol, used in collapsed sidebars and favicon derivatives.

Both are RGBA with transparency. Identical asset copies in `web/public` and `adminweb/public` are needed for independent deployment. They are not alternative designs. `web/src/components/layout/BrandLogo.jsx` is the Client component; `adminweb/src/components/layout/BrandMark.tsx` provides equivalent Admin branding. CSS rules use `aspect-ratio`, mask containment, theme ink, and reduced-motion handling. Existing sidebar width transitions are preserved. The wordmark shrinks at <=360px. Logo ink is not flipped in RTL.

## Updated surfaces
PatientBrand, Provider Brand, Client SiteHeader, SiteFooter, AuthHeader, provider badge, payment checkout brand label, Admin BrandMark/BrandLockup, Admin AppSidebar; other Admin headers/login reuse BrandLockup. Mobile and desktop reuse their shell brand components. Generic functional icons, spinners, descriptive text, and third-party icons are not alternate brand marks and are unchanged. The existing social OpenGraph route remains descriptive text rather than a logo asset.

## Retired files
`web/public/images/brand/tabibigo-t.png`, `tabibigo-t-teal.png`, `tabibigo-wordmark.png`, `tabibigo-wordmark-teal.png`, `web/src/app/favicon.ico`, and obsolete Logomark component (see file inventory). Admin's former `public/favicon.svg` is replaced. The old cropped letter t and unrelated dashboard symbols are no longer used for branding.

## Favicon
`favicon.ico` (16/32/48), `favicon.svg`, `favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png`, `apple-touch-icon.png` (180×180), all derived from the same compact icon with transparent padding and correct proportions. SVG is an SVG mask containing the exact icon raster, not a native vector redraw; its media query selects mint for dark browser themes. PNG/ICO fallback uses teal; browser-selected fallback contrast is not verified. Client locale-root metadata and Admin HTML metadata reference these assets. Existing branded title templates retained.

## Actual verification
`python brand-notification-evidence/verify-brand.py <baseline-zip>` passed: cross-app byte equality, original wordmark pixel comparison, exact icon-derived PNGs, transparency, dimensions, ICO embedded sizes, SVG embedded raster equality, removal of retired references. This checks files, not page rendering. The supplied `tabibi-brand-asset-preview.png` is a composited preview of actual assets against two backgrounds, not a running-app screenshot.

Production build, lint, browser tabs/history/bookmarks, mobile rendering, sidebar animation, all routes, RTL/LTR and light/dark runtime rendering are BLOCKED or NOT TESTED. Offline dependency installs failed ENOTCACHED. Admin build lacks Vite/Node type definitions; Client build lacks Next. Client jsconfig invocation exits 0 but does not type-check JSX, so no strong type-check claim. All 989 scanned source/test files parsed with zero TypeScript parser diagnostics. No production data touched. See evidence logs. No dependency versions or lockfiles changed.

Status: BRAND ASSETS VERIFIED; SOURCE INTEGRATION IMPLEMENTED; BROWSER/PRODUCTION ACCEPTANCE BLOCKED.
