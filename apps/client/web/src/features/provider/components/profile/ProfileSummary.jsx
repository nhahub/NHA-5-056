'use client';

import { PencilLine } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { inkLink } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { areaLabel } from '../../constants/egypt-areas';
import { setupStepRoute } from '../../constants/routes';
import { WEEK_DAYS } from '../../constants/schedule';
import { formatClock } from '../../lib/format';
import { SectionCard } from '../common/SectionCard';

function EditLink({ step, label }) {
  const t = useTranslations('provider.profile');
  return (
    <Link href={setupStepRoute(step)} className={cn(inkLink, 'inline-flex items-center gap-1.5 text-sm')}>
      <PencilLine aria-hidden="true" className="size-4" strokeWidth={1.75} />
      {t('edit')}
      <span className="sr-only"> — {label}</span>
    </Link>
  );
}

/** What patients will read on the public profile, section by section, each with an edit link. */
export function ProfileSummary({ profile }) {
  const t = useTranslations('provider.profile');
  const tDays = useTranslations('provider.scheduleForm.days');
  const locale = useLocale();
  const empty = (text) => <p className={cn('text-sm', tokens.textMuted)}>{text}</p>;

  const slots = WEEK_DAYS.map((day) => ({
    day,
    slot: (profile?.availability ?? []).find((item) => String(item.day).toLowerCase() === day),
  })).filter((item) => item.slot);

  return (
    <div className="flex flex-col gap-5">
      <SectionCard title={t('about')} titleId="profile-about" action={<EditLink step="profile" label={t('about')} />}>
        {profile?.bio ? <p className={cn('text-sm leading-6 whitespace-pre-line', tokens.text)}>{profile.bio}</p> : empty(t('noBio'))}
        <dl className="mt-4 grid grid-cols-2 gap-3">
          <div className={cn('rounded-xl p-3', tokens.surfaceAlt)}>
            <dt className={cn('text-xs', tokens.textMuted)}>{t('experience')}</dt>
            <dd className={cn('mt-0.5 text-sm font-semibold', tokens.text)}>{t('years', { count: profile?.yearsOfExperience ?? 0 })}</dd>
          </div>
          <div className={cn('rounded-xl p-3', tokens.surfaceAlt)}>
            <dt className={cn('text-xs', tokens.textMuted)}>{t('education')}</dt>
            <dd className={cn('mt-0.5 text-sm font-semibold', tokens.text)}>{t('degrees', { count: profile?.education?.length ?? 0 })}</dd>
          </div>
        </dl>
        {profile?.education?.length ? (
          <ul className="mt-3 flex flex-col gap-1.5">
            {profile.education.map((item, index) => (
              <li key={`${item.degree}-${index}`} className={cn('text-sm leading-5', tokens.textSecondary)}>
                <span className={cn('font-medium', tokens.text)}>{item.degree}</span> · {item.institution}
                {item.year ? ` · ${item.year}` : ''}
              </li>
            ))}
          </ul>
        ) : null}
      </SectionCard>

      <SectionCard title={t('registration.certifications')} titleId="profile-certifications" action={<EditLink step="profile" label={t('registration.certifications')}/>}>
        {profile?.certifications?.length ? <ul className="space-y-2">{profile.certifications.map((c,i) => <li key={i}>{c.name} · {c.issuer}</li>)}</ul> : empty(t('registration.noCertifications'))}
      </SectionCard>
      <SectionCard title={t('areas')} titleId="profile-areas" action={<EditLink step="areas" label={t('areas')} />}>
        {profile?.serviceArea?.length ? (
          <ul className="flex flex-wrap gap-2">
            {profile.serviceArea.map((area) => (
              <li key={`${area.governorate}:${area.city}`} className={cn('rounded-full border px-3 py-1 text-sm', tokens.border, tokens.text)}>
                {areaLabel(area, locale)}
              </li>
            ))}
          </ul>
        ) : (
          empty(t('noAreas'))
        )}
      </SectionCard>

      <SectionCard title={t('schedule')} titleId="profile-schedule" action={<EditLink step="schedule" label={t('schedule')} />}>
        {slots.length ? (
          <ul className={cn('divide-y', tokens.divideLine)}>
            {slots.map(({ day, slot }) => (
              <li key={day} className="flex items-center justify-between py-2 text-sm first:pt-0 last:pb-0">
                <span className={tokens.text}>{tDays(day)}</span>
                <span className={cn('tabular-nums', tokens.textSecondary)}>
                  {formatClock(slot.startTime, locale)} – {formatClock(slot.endTime, locale)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          empty(t('noSchedule'))
        )}
      </SectionCard>
    </div>
  );
}
