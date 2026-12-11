'use client';
import '../styles/provider-card.css';
import { ArrowLeft, ArrowRight, BriefcaseMedical, MapPin, MessageSquareText, ShieldCheck, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import { pickLocalized, coverageText } from '@/features/provider/lib/catalog';
import { publicProfilePath } from '@/features/provider/lib/slug';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { paletteOf } from '../lib/card-palette.mjs';
import { FollowControl } from './FollowControl';
import { MatchLabels, MatchReasons } from './MatchIndicators';

function Stat({ icon: Icon, iconClass, value, label }) {
  return (
    <div className="tg-pc-stat">
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-content-secondary">
        <Icon aria-hidden="true" className={cn('size-3.5', iconClass)} strokeWidth={2.2} />
        {label}
      </span>
      <span className="text-[15px] font-semibold text-content [font-variant-numeric:tabular-nums]">{value}</span>
    </div>
  );
}

/** A provider in a list: banner, photo, who they are, three numbers, and the way to their profile. */
export function ProviderCard({ provider, locale, index = 0 }) {
  const t = useTranslations('patient.discovery');
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;
  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US');
  const enter = { '--tg-pc-i': Math.min(index, 8) };

  if (provider.hidden) {
    return (
      <div className="tg-pc-enter h-full" style={enter}>
        <article className="tg-pc justify-between gap-4 p-5">
          <h3 className="font-semibold text-content">{t('hiddenProvider')}</h3>
          <FollowControl provider={provider} />
        </article>
      </div>
    );
  }

  const services = provider.approvedServices ?? provider.services ?? [];
  const title = pickLocalized(provider.title?.nameAr, provider.title?.nameEn, locale);
  const hasRating = provider.ratingCount > 0 && provider.ratingAvg != null;
  const available = typeof provider.isAvailable === 'boolean' ? provider.isAvailable : null;

  return (
    <div className="tg-pc-enter h-full" style={enter}>
      <article className={cn('tg-pc', `tg-pc--${paletteOf(provider.id)}`)}>
        <div className="tg-pc-banner" aria-hidden="true" />

        <div className="tg-pc-head">
          <span className="tg-pc-avatar">
            <ProviderAvatar name={provider.fullName} photoUrl={provider.photoUrl} size={72} className="ring-4 ring-surface" />
            {available !== null ? <span className="tg-pc-dot" data-off={available ? undefined : ''} aria-hidden="true" /> : null}
          </span>
          {provider.generallyVerified ? (
            <span className="tg-pc-pill">
              <span className="tg-pc-pill-icon">
                <ShieldCheck aria-hidden="true" className="size-3.5" strokeWidth={2.4} />
              </span>
              {t('verified')}
            </span>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col gap-2.5 px-3.5 pb-1.5 pt-2.5">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-semibold text-content">
              <bdi>{provider.fullName}</bdi>
            </h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-content-secondary">
              {title ? <span>{title}</span> : null}
              {available !== null ? (
                <span className={cn('text-xs font-medium', available ? 'text-status-success' : 'text-content-muted')}>
                  {t(available ? 'available' : 'unavailable')}
                </span>
              ) : null}
            </p>
          </div>

          {provider.match ? <MatchLabels labels={provider.match.labels} /> : null}

          {services.length > 0 ? (
            <p className="line-clamp-2 text-sm leading-6 text-content-secondary">
              {services.map((service) => pickLocalized(service.nameAr, service.nameEn, locale)).join(locale === 'ar' ? '، ' : ', ')}
            </p>
          ) : null}

          {provider.coverage?.length > 0 ? (
            <p className="flex min-w-0 items-center gap-1 text-xs text-content-muted">
              <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">{coverageText(provider.coverage, locale)}</span>
            </p>
          ) : null}

          <div className="tg-pc-stats mt-auto">
            <Stat
              icon={Star}
              iconClass="fill-accent-orange text-accent-orange"
              label={t('statRating')}
              value={hasRating ? number.format(Number(provider.ratingAvg.toFixed(1))) : t('newProvider')}
            />
            <Stat icon={BriefcaseMedical} iconClass="text-primary" label={t('statYears')} value={number.format(provider.yearsOfExperience ?? 0)} />
            <Stat icon={MessageSquareText} iconClass="text-secondary" label={t('statReviews')} value={number.format(provider.ratingCount ?? 0)} />
          </div>

          {provider.match ? <MatchReasons reasons={provider.match.reasons} /> : null}

          <div className="flex items-center gap-2 pt-1">
            <Link href={publicProfilePath(provider)} className={cn('tg-pc-cta', tokens.focusRing)}>
              {t('viewProfile')}
              <Arrow aria-hidden="true" className="tg-pc-cta-arrow size-4" />
            </Link>
            <FollowControl provider={provider} variant="icon" />
          </div>
        </div>
      </article>
    </div>
  );
}

/** Same shape as the card while the list loads */
export function ProviderCardSkeleton() {
  return (
    <div aria-hidden="true" className="tg-pc animate-pulse">
      <div className="h-[84px] rounded-[21px] bg-surface-secondary" />
      <div className="-mt-9 ms-3.5 size-[72px] rounded-full border-4 border-surface bg-surface-secondary" />
      <div className="flex flex-col gap-3 px-3.5 pb-1.5 pt-3">
        <div className="h-5 w-2/3 rounded-md bg-surface-secondary" />
        <div className="h-4 w-1/3 rounded-md bg-surface-secondary" />
        <div className="h-4 w-full rounded-md bg-surface-secondary" />
        <div className="h-16 rounded-[18px] bg-surface-secondary" />
        <div className="flex gap-2">
          <div className="h-12 flex-1 rounded-full bg-surface-secondary" />
          <div className="size-12 rounded-2xl bg-surface-secondary" />
        </div>
      </div>
    </div>
  );
}
