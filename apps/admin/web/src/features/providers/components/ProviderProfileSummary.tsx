
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/providers/components/ProviderProfileSummary.tsx
 * ------------------------------------------------------------------
 * Read-only view of professional information submitted by the provider.
 * Admin staff review this data here; only the Provider Portal may change it.
 */

import { Clock3, GraduationCap, LockKeyhole, MapPin, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ProviderProfile } from '../types';

function NotProvided() {
  const { text: adminText } = useAdminTextLocale()

  return <span className="text-muted-foreground">{adminText("Not provided")}</span>;
}

export function ProviderProfileSummary({ provider }: { provider: ProviderProfile }) {
  const { text: adminText } = useAdminTextLocale()

  const slots = [...provider.availability.weeklySlots].sort(
    (a, b) => a.day - b.day || a.from.localeCompare(b.from),
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <LockKeyhole className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <CardTitle level={3} className="text-base">{adminText("Submitted professional profile")}</CardTitle>
              <CardDescription>{adminText("Provider-owned information submitted through the Provider Portal. Admin staff can inspect it but cannot edit it here.")}</CardDescription>
            </div>
          </div>
          <Badge variant="outline" className="w-fit shrink-0">{adminText("Read-only")}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-muted-foreground">{adminText("Full Name")}</dt>
            <dd className="mt-1.5 break-words text-sm font-medium">
              {provider.fullName || <NotProvided />}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">{adminText("Years of Experience")}</dt>
            <dd className="mt-1.5 text-sm tabular-nums">
              {provider.yearsOfExperience} {provider.yearsOfExperience === 1 ? adminText("year") : adminText("years")}
            </dd>
          </div>
        </dl>

        <section aria-labelledby="provider-bio-heading" className="space-y-2">
          <h3 id="provider-bio-heading" className="text-sm font-medium">{adminText("Biography")}</h3>
          <p className="whitespace-pre-wrap break-words rounded-lg bg-muted/30 p-4 text-sm leading-6">
            {provider.bio || <NotProvided />}
          </p>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section aria-labelledby="provider-education-heading" className="space-y-3 rounded-xl border p-4">
            <h3 id="provider-education-heading" className="flex items-center gap-2 text-sm font-medium">
              <GraduationCap className="h-4 w-4 text-muted-foreground" aria-hidden="true" />{adminText("Education")}</h3>
            {provider.education.length > 0 ? (
              <ul className="space-y-3">
                {provider.education.map((entry, index) => (
                  <li key={`${entry.degree}-${entry.institution}-${entry.year ?? index}`} className="text-sm">
                    <p className="font-medium">{entry.degree}</p>
                    <p className="text-xs text-muted-foreground">
                      {entry.institution || <NotProvided />}
                      {entry.year ? ` · ${entry.year}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <NotProvided />
            )}
          </section>

          <section aria-labelledby="provider-certifications-heading" className="space-y-3 rounded-xl border p-4">
            <h3 id="provider-certifications-heading" className="flex items-center gap-2 text-sm font-medium">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />{adminText("Certifications")}</h3>
            {provider.certifications.length > 0 ? (
              <ul className="space-y-3">
                {provider.certifications.map((entry, index) => (
                  <li key={`${entry.name}-${entry.issuer}-${entry.year ?? index}`} className="text-sm">
                    <p className="font-medium">{entry.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {entry.issuer || <NotProvided />}
                      {entry.year ? ` · ${entry.year}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <NotProvided />
            )}
          </section>

          <section aria-labelledby="provider-service-area-heading" className="space-y-3 rounded-xl border p-4">
            <h3 id="provider-service-area-heading" className="flex items-center gap-2 text-sm font-medium">
              <MapPin className="h-4 w-4 text-muted-foreground" aria-hidden="true" />{adminText("Service Area")}</h3>
            {provider.serviceArea.governorates.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {provider.serviceArea.governorates.map((governorate) => (
                  <Badge key={governorate} variant="secondary">{governorate}</Badge>
                ))}
              </div>
            ) : (
              <NotProvided />
            )}
            <p className="text-xs text-muted-foreground">{adminText("Travel radius:") + " "}{provider.serviceArea.radiusKm}{" " + adminText("km")}</p>
          </section>

          <section aria-labelledby="provider-availability-heading" className="space-y-3 rounded-xl border p-4">
            <h3 id="provider-availability-heading" className="flex items-center gap-2 text-sm font-medium">
              <Clock3 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />{adminText("Weekly Availability")}</h3>
            {slots.length > 0 ? (
              <ul className="space-y-2 text-sm">
                {slots.map((slot, index) => (
                  <li key={`${slot.day}-${slot.from}-${slot.to}-${index}`} className="flex items-center justify-between gap-3">
                    <span>{adminText("Day") + " "}{slot.day}</span>
                    <span className="tabular-nums text-muted-foreground">{slot.from} – {slot.to}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <NotProvided />
            )}
          </section>
        </div>
      </CardContent>
    </Card>
  );
}
