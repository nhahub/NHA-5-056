import { getTranslations } from 'next-intl/server';
import { ServiceRequestCards } from './ServiceRequestCards';

/** "Approved services": each card can be requested from this provider directly. */
export async function PublicServices({ services, provider, locale }) {
  const t = await getTranslations({ locale, namespace: 'patient.discovery' });
  const requestable = {
    id: provider.id,
    fullName: provider.fullName,
    photoUrl: provider.photoUrl ?? null,
    coverage: provider.coverage ?? [],
    availability: (provider.availability ?? []).map(({ day, startTime, endTime }) => ({ day, startTime, endTime })),
    isAvailable: provider.isAvailable !== false,
  };
  return (
    <section id="approved-services" className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-lg font-semibold">{t('approvedServices')}</h2>
      <p className="mt-1 text-sm text-content-secondary">{t('approvedServicesHint')}</p>
      {!services?.length ? (
        <p className="mt-3 text-sm text-content-secondary">{t('noServices')}</p>
      ) : (
        <ServiceRequestCards services={services} provider={requestable} />
      )}
    </section>
  );
}
