'use client';
import { Contributions } from '@/features/community/Contributions';

import { useLocale, useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/Skeleton';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { useProviderStatus } from '../../hooks/useProviderStatus';
import { toCardModel } from '../../lib/card-model';
import { ProviderBadge } from '../card/ProviderBadge';
import { badgeLabels } from '../card/badge-labels';
import { accentTags } from '../common/accent';
import { PageHeader } from '../common/PageHeader';
import { QueryError } from '../common/QueryError';
import { useProviderSession } from '../shell/session-context';
import { AccountLinks } from './AccountLinks';
import { SectionCard } from '../common/SectionCard';
import { Link } from '@/i18n/navigation';
import { ApplicationStatusCard } from '../setup/ApplicationStatusCard';
import { ProfileSummary } from './ProfileSummary';
import { ProfilePhotoCard } from './ProfilePhotoCard';
import { ShareActions } from './ShareActions';

/** /provider/profile — the badge (drag it, flip it), sharing, and what patients will read. */
export function ProfileView() {
  const t = useTranslations('provider.profile');
  const payment = useTranslations('common.paymentSimulation');
  const feedback = useTranslations('common.feedback');
  const tCard = useTranslations('provider.card');
  const locale = useLocale();
  const user = useProviderSession();
  const status = useProviderStatus();
  const header = <PageHeader title={t.rich('title', accentTags)} subtitle={t('subtitle')} />;

  if (status.isLoading) {
    return (
      <>
        {header}
        <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
          <Skeleton className="h-[520px] rounded-3xl" />
          <Skeleton className="h-[520px] rounded-2xl" />
        </div>
      </>
    );
  }
  if (status.isError) return <QueryError error={status.error} onRetry={status.refetch} />;

  const { profile, application } = status;
  const model = toCardModel({
    provider: profile ?? { id: null, fullName: user?.fullName ?? '', profession: null, serviceArea: [] },
    licenseNumber: application?.licenseNumber,
  });
  const labels = badgeLabels(tCard, model, locale);

  return (
    <>
      {header}
      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
        <aside className="flex flex-col gap-4 lg:sticky lg:top-8">
          <div className="pv-badge-panel">
            <ProviderBadge model={model} labels={labels} variant="profile" flippable priority />
          </div>
          <p className={cn('text-center text-xs leading-[18px]', tokens.textMuted)}>{t('badgeHint')}</p>
          <ShareActions profile={profile} />
        </aside>

        <div className="flex flex-col gap-5">
          <SectionCard title={t('registration.contact')} titleId="provider-contact">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div><dt className={tokens.textMuted}>{t('registration.email')}</dt><dd className="break-all" dir="ltr">{status.email || user?.email || '—'}</dd></div>
              <div><dt className={tokens.textMuted}>{t('registration.phone')}</dt><dd dir="ltr">{status.phone || '—'}</dd></div>
            </dl>
            <p className={cn('mt-3 text-xs', tokens.textMuted)}>{t('registration.contactNote')}</p>
            <Link href="/provider/setup" className={cn('mt-3 inline-block text-sm font-semibold underline', tokens.textBrand)}>{t('registration.open')}</Link>
          </SectionCard>
          {application && <ApplicationStatusCard application={application} interviewPassed={Boolean(status.verification?.interview?.passed)} />}
          <ProfilePhotoCard profile={profile} />
          <ProfileSummary profile={profile} />
          <Contributions providerId={profile?.id} own/>
          <AccountLinks />
          <Link href="/provider/wallet" className="text-primary underline">{payment('wallet')}</Link>
          <Link className="text-primary underline" href="/provider/reviews">{feedback('receivedReviews')}</Link>
          <Link className="text-primary underline" href="/provider/reports">{feedback('myReports')}</Link>
        </div>
      </div>
    </>
  );
}
