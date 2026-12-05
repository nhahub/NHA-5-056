/**
 * Class names for the patient area that tokens.js does not have yet.
 * Same rule as tokens.js: semantic classes only (never HEX), every value a complete literal string.
 * Glass is used ONLY for floating elements (sidebar capsule, search, round buttons). Cards stay solid.
 */
export const patientTokens = {
  // Floating glass
  capsule: 'pt-glass',
  glass: 'pt-glass',
  droplet: 'pt-droplet',
  dropletActive: 'pt-droplet-active',

  // Solid surfaces
  popover: 'bg-surface border border-line shadow-xl',
  mainCard: 'bg-surface border border-line',
  panel: 'bg-background border border-line',
  statCard: 'pt-stat bg-background border border-line',

  // Sidebar and bottom bar items
  navItemActive: 'pt-droplet-active text-primary',
  navItemIdle: 'pt-droplet text-content-secondary hover:text-content',

  // Hero banner (teal gradient with light text)
  hero: 'pt-hero',
  heroText: 'pt-hero-text',
  heroButton: 'pt-hero-btn',
  heroCard: 'bg-surface text-content border border-line',

  // Small round icon backgrounds, by meaning
  toneBrand: 'bg-primary-soft text-primary',
  toneWarning: 'bg-status-warning-bg text-status-warning',
  toneSuccess: 'bg-status-success-bg text-status-success',
  toneCoral: 'pt-tone-coral',
  toneInfo: 'bg-status-info-bg text-status-info',

  // Loading placeholder
  skeleton: 'animate-pulse bg-line',

  // Rows, fields and buttons
  divideLine: 'divide-line',
  fieldFocus: 'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30',
  placeholder: 'placeholder:text-content/50',
  primaryButton: 'bg-primary text-on-primary hover:bg-primary-active',
  secondaryButton: 'bg-primary-soft text-primary hover:bg-interactive-hover',
};
