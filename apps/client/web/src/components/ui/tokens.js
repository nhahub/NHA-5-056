/**
 * Design-token class map — the ONLY place UI code names color utilities.
 *
 * Every value must use the semantic Tailwind classes defined in
 * docs/client-frontend/DESIGN_SYSTEM.md §4. If a class name differs in our
 * design system, change it here once. Never put HEX values here or in components.
 * Keep every value a complete literal string so Tailwind can detect it.
 */
export const tokens = {
  // Surfaces
  page: 'bg-background',
  surface: 'bg-surface',
  surfaceAlt: 'bg-surface-secondary',
  surfaceElevated: 'bg-surface-elevated',

  // Text
  text: 'text-content',
  textSecondary: 'text-content-secondary',
  textMuted: 'text-content-muted',
  textBrand: 'text-primary',
  textOnBrand: 'text-on-primary',
  textError: 'text-status-error',
  textSuccess: 'text-status-success',
  textInfo: 'text-status-info',
  textWarning: 'text-status-warning',
  placeholder: 'placeholder:text-content-muted',

  // Lines
  border: 'border-line',
  borderStrong: 'border-line-strong',
  borderInput: 'border-line-input',
  divider: 'bg-line',

  // Fills
  fillBrand: 'bg-primary',
  fillBrandSoft: 'bg-primary-soft',
  fillErrorSoft: 'bg-status-error-bg',
  fillSuccessSoft: 'bg-status-success-bg',
  fillInfoSoft: 'bg-status-info-bg',
  fillWarningSoft: 'bg-status-warning-bg',
  hoverFill: 'hover:bg-interactive-hover',

  // Buttons
  primaryButton: 'bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-active',
  // Strong call to action. Same brand fill as primary: the product has one action colour (Deep Teal).
  inkButton: 'bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-active',
  secondaryButton: 'border border-line-strong bg-surface text-content hover:bg-interactive-hover',
  ghostButton: 'text-content-secondary hover:bg-interactive-hover hover:text-content',

  // Links
  inkLink: 'text-content hover:text-primary',
  quietLink: 'text-content-secondary hover:text-content',

  // Focus and field states
  focusRing: 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
  fieldFocus: 'focus:border-primary focus:ring-4 focus:ring-focus-ring/15',
  fieldFocusWithin: 'focus-within:border-primary focus-within:ring-4 focus-within:ring-focus-ring/15',
  fieldInvalid: 'border-status-error focus:border-status-error focus:ring-4 focus:ring-status-error/15',
  fieldInvalidWithin: 'border-status-error focus-within:border-status-error focus-within:ring-4 focus-within:ring-status-error/15',
  fieldActive: 'border-primary ring-4 ring-focus-ring/15',

  // Featured icons (the small framed icon above a step title)
  featuredIcon: 'border border-line bg-surface text-content',
  featuredIconBrand: 'bg-primary-soft text-primary',

  // Selection and emphasis
  selectedCard:
    'data-[state=checked]:border-primary data-[state=checked]:bg-primary-soft data-[state=checked]:ring-1 data-[state=checked]:ring-primary',
  hoverCard: 'hover:border-line-strong',
  selectedIconWell: 'group-data-[state=checked]:bg-primary group-data-[state=checked]:text-on-primary',
  highlight: 'ring-2 ring-primary ring-offset-4 ring-offset-surface',

  // Progress
  progressDone: 'bg-primary',
  progressTodo: 'bg-line',

  // Toasts
  toast: 'border border-line bg-surface-elevated text-content',

  // Provider area (Feature 02)
  // Calm, one-color navigation: the current page is ink on a light fill (teal stays for counts)
  navActive: 'bg-surface-secondary text-content',
  navIdle: 'text-content-secondary hover:bg-interactive-hover hover:text-content',
  countBadge: 'bg-primary text-on-primary',
  scrim: 'bg-overlay',
  ringTrack: 'text-line',
  ringValue: 'text-primary',
  switchTrack: 'bg-line-strong data-[state=checked]:bg-primary',
  switchThumb: 'bg-surface',
  switchTrackOnDark: 'bg-white/25 data-[state=checked]:bg-(--hero-switch-on)',
  switchThumbOnDark: 'bg-white',
  // Floating tab bar on phones
  dockSurface: 'bg-surface/90 supports-[backdrop-filter]:bg-surface/75 backdrop-blur-xl',
  dockActive: 'bg-primary text-on-primary',
  dockIdle: 'text-content-secondary hover:text-content',
  dotNeutral: 'bg-line-strong',
  dotBrand: 'bg-primary',
  dotInfo: 'bg-status-info',
  dotSuccess: 'bg-status-success',
  dotWarning: 'bg-status-warning',
  dotError: 'bg-status-error',
  // The "new for you" inbox frame while something is waiting
  attentionBorder: 'border-primary/40',
  // Choice chips (districts, durations, days)
  chip: 'border-line bg-surface text-content-secondary hover:bg-interactive-hover hover:text-content',
  chipActive: 'border-primary bg-primary-soft text-primary',
  // Sheets, menus and the mobile bars
  overlaySurface: 'bg-surface-elevated',
  barSurface: 'bg-background/90 supports-[backdrop-filter]:bg-background/75 backdrop-blur-md',
  progressTrack: 'bg-line',
  progressValue: 'bg-primary',
  tabActive: 'data-[state=active]:bg-surface data-[state=active]:text-content',
  menuItemHighlight: 'data-[highlighted]:bg-interactive-hover',
  // Label rows that wrap a native radio or checkbox
  choiceChecked: 'has-[:checked]:border-primary has-[:checked]:bg-primary-soft',
  choiceFocus:
    'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus-ring',
  controlAccent: 'accent-primary',
  borderError: 'border-status-error',
  // Lines between list items (divide-y); without a color Tailwind v4 uses currentColor
  divideLine: 'divide-line',
  // Text on the dark scrim (upload progress over a photo)
  textOnScrim: 'text-white',
};
