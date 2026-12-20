/**
 * src/features/services/components/AdditionalRequirementsList.tsx
 * ------------------------------------------------------------------
 * Bilingual (English / Arabic) additional requirements of a catalog service.
 *
 * The backend stores every requirement as `{ nameEn, nameAr }`; older rows may
 * still hold a plain string (treated as English). `normalizeAdditionalRequirements`
 * accepts both shapes so nothing is ever rendered as undefined or null.
 */

import { normalizeAdditionalRequirements } from './additionalRequirements';

/** Renders the bilingual requirements, showing each language only when it is filled. */
export function AdditionalRequirementsList({
  value,
  emptyLabel = 'Not set',
}: {
  value?: unknown;
  emptyLabel?: string;
}) {
  const items = normalizeAdditionalRequirements(value);
  if (items.length === 0) return <span className="text-sm text-muted-foreground">{emptyLabel}</span>;
  return (
    <ul className="space-y-2">
      {items.map((item, index) => (
        <li key={index} className="rounded-lg border border-border bg-muted/30 p-3">
          {item.nameEn ? <p className="text-sm">{item.nameEn}</p> : null}
          {item.nameAr ? (
            <p className="text-sm text-muted-foreground" dir="rtl" lang="ar">
              {item.nameAr}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
