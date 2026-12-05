/**
 * src/features/services/components/additionalRequirements.ts
 * ------------------------------------------------------------------
 * Helpers for the bilingual (English / Arabic) additional requirements of a
 * catalog service. Kept out of the component file so React Fast Refresh stays
 * happy (a component file must only export components).
 */

import type { ServiceCatalogAdditionalRequirement } from '../types';

/** Coerces a raw API value (bilingual objects or legacy strings) into clean pairs. */
export function normalizeAdditionalRequirements(value: unknown): ServiceCatalogAdditionalRequirement[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') {
        const text = item.trim();
        return text ? { nameEn: text, nameAr: '' } : null;
      }
      if (!item || typeof item !== 'object') return null;
      const raw = item as { nameEn?: unknown; nameAr?: unknown };
      const nameEn = typeof raw.nameEn === 'string' ? raw.nameEn.trim() : '';
      const nameAr = typeof raw.nameAr === 'string' ? raw.nameAr.trim() : '';
      return nameEn || nameAr ? { nameEn, nameAr } : null;
    })
    .filter((item): item is ServiceCatalogAdditionalRequirement => item !== null);
}
