'use client';

import { CircleAlert, HeartPulse, Pill, ShieldCheck } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { useCareInfo } from '../../hooks/useRequests';
import { SectionCard } from '../common/SectionCard';
import { StatusBadge } from '../common/StatusBadge';

/** Bookings during which the provider may read what the patient shared (the API enforces the same list) */
export const CARE_INFO_STATUSES = new Set(['confirmed', 'upcoming', 'provider_on_the_way', 'arrived', 'in_progress']);

function Row({ label, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <dt className={cn('text-xs font-medium', tokens.textMuted)}>{label}</dt>
      <dd className={cn('text-sm leading-6', tokens.text)}>{children}</dd>
    </div>
  );
}

function Chips({ items }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li key={item} dir="auto" className={cn('rounded-full border px-2.5 py-0.5 text-sm', tokens.border)}>
          {item}
        </li>
      ))}
    </ul>
  );
}

/**
 * The patient's care details for this visit: what they need, allergies (called out first), medications, chronic
 * diseases, mobility and special needs. Only while the booking is active and only if the patient shares it; the
 * patient's private notes and history never reach the provider.
 */
export function CareInfoCard({ bookingId, status }) {
  const t = useTranslations('provider.visits.careInfo');
  const tc = useTranslations('common.care');
  const locale = useLocale();
  const active = CARE_INFO_STATUSES.has(status);
  const query = useCareInfo(bookingId, { enabled: active });
  if (!active) return null;

  const info = query.data?.careInfo;
  const empty = info && !info.careNeeds.length && !info.allergies.length && !info.noAllergies && !info.medications.length &&
    !info.chronicDiseases.length && !info.mobility.level && !info.mobility.notes && !info.specialCareNeeds;

  return (
    <SectionCard
      title={t('title')}
      titleId="visit-care-info"
      meta={info ? (
        <StatusBadge tone={info.source === 'reviewed' ? 'success' : 'neutral'} dot={false}>
          {info.source === 'reviewed' ? t('reviewed') : t('fromPatient')}
        </StatusBadge>
      ) : null}
    >
      {query.isPending ? (
        <div aria-busy="true" className={cn('h-24 animate-pulse rounded-xl', tokens.surfaceAlt)} />
      ) : query.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p className={cn('text-sm', tokens.textMuted)}>{t('error')}</p>
          <button type="button" onClick={() => query.refetch()} className={cn('text-sm font-semibold', tokens.textBrand, tokens.focusRing)}>
            {t('retry')}
          </button>
        </div>
      ) : !query.data.available || empty ? (
        <p className={cn('text-sm', tokens.textMuted)}>{t(query.data.available ? 'empty' : query.data.reason === 'not_shared' ? 'notShared' : 'notProvided')}</p>
      ) : (
        <div className="flex flex-col gap-4">
          {info.allergies.length ? (
            <div role="note" className={cn('flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm', 'bg-status-error-bg text-status-error')}>
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
              <p>
                <span className="font-semibold">{t('allergies')}: </span>
                <bdi>{info.allergies.join(locale === 'ar' ? '، ' : ', ')}</bdi>
              </p>
            </div>
          ) : info.noAllergies ? (
            <p className={cn('flex items-center gap-2 text-sm', tokens.textSecondary)}>
              <ShieldCheck aria-hidden="true" className={cn('size-4', tokens.textSuccess)} strokeWidth={1.75} />
              {t('noAllergies')}
            </p>
          ) : null}
          <dl className="grid gap-4 sm:grid-cols-2">
            {info.careNeeds.length ? (
              <Row label={t('careNeeds')}>
                <Chips items={info.careNeeds.map((code) => (tc.has(`needs.${code}`) ? tc(`needs.${code}`) : code))} />
              </Row>
            ) : null}
            {info.medications.length ? (
              <Row label={<span className="inline-flex items-center gap-1"><Pill aria-hidden="true" className="size-3.5" />{t('medications')}</span>}>
                <ul className="list-disc space-y-0.5 ps-4">
                  {info.medications.map((item) => <li key={item}><bdi>{item}</bdi></li>)}
                </ul>
              </Row>
            ) : null}
            {info.chronicDiseases.length ? (
              <Row label={<span className="inline-flex items-center gap-1"><HeartPulse aria-hidden="true" className="size-3.5" />{t('chronicDiseases')}</span>}>
                <Chips items={info.chronicDiseases} />
              </Row>
            ) : null}
            {info.mobility.level || info.mobility.notes ? (
              <Row label={t('mobility')}>
                {info.mobility.level ? <span className="font-medium">{tc(`mobility.${info.mobility.level}`)}</span> : null}
                {info.mobility.notes ? <span dir="auto" className={cn('block', tokens.textSecondary)}>{info.mobility.notes}</span> : null}
              </Row>
            ) : null}
            {info.specialCareNeeds ? (
              <div className="sm:col-span-2">
                <Row label={t('specialCareNeeds')}>
                  <span dir="auto" className="block whitespace-pre-line">{info.specialCareNeeds}</span>
                </Row>
              </div>
            ) : null}
          </dl>
          <p className={cn('text-xs', tokens.textMuted)}>{t('privacy')}</p>
        </div>
      )}
    </SectionCard>
  );
}
