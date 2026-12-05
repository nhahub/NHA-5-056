'use client';

import { Bell, CalendarDays, MessageCircle, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button, buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { AUTH_ROUTES, INTENT_PROVIDER } from '@/features/auth/constants';
import { useLogout } from '@/features/auth/hooks/useAuthMutations';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';

function EmptyCard({ icon: Icon, title, body }) {
  return (
    <section className={cn('rounded-2xl border p-5', tokens.surface, tokens.border)}>
      <div className="flex items-center gap-2">
        <Icon aria-hidden="true" className={cn('size-4', tokens.textBrand)} strokeWidth={1.75} />
        <h2 className={cn('text-base font-semibold', tokens.text)}>{title}</h2>
      </div>
      <p className={cn('mt-2 text-sm leading-6', tokens.textSecondary)}>{body}</p>
    </section>
  );
}

export function PatientHome({ user }) {
  const t = useTranslations('patient');
  const logout = useLogout();
  const name = user?.fullName?.trim().split(/\s+/)[0] || t('home.guestName');

  return (
    <main id="main" className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-4 py-8 sm:px-6 lg:py-12">
      <div>
        <p className={cn('text-sm font-medium', tokens.textBrand)}>{t('home.title')}</p>
        <h1 className={cn('mt-1 text-[28px] leading-9 font-semibold', tokens.text)}>{t('home.greeting', { name })}</h1>
        <p className={cn('mt-2 text-base leading-7', tokens.textSecondary)}>{t('home.subtitle')}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/services" className={buttonVariants({ variant: 'ink', size: 'md' })}>
            {t('home.bookCta')}
          </Link>
          <Link href="/patient/requests" className={buttonVariants({ variant: 'secondary', size: 'md' })}>
            {t('home.requestsCta')}
          </Link>
          <Link
            href={{ pathname: AUTH_ROUTES.register, query: { intent: INTENT_PROVIDER } }}
            className={buttonVariants({ variant: 'ghost', size: 'md' })}
          >
            {t('home.providerCta')}
          </Link>
        </div>
      </div>

      <section className={cn('rounded-2xl border p-5', tokens.surface, tokens.border)}>
        <h2 className={cn('text-base font-semibold', tokens.text)}>{t('account.title')}</h2>
        <dl className="mt-3 grid gap-3 text-sm">
          <div>
            <dt className={tokens.textMuted}>{t('account.role')}</dt>
            <dd className={cn('font-medium', tokens.text)}>{user?.fullName}</dd>
          </div>
          {user?.email ? (
            <div>
              <dt className={tokens.textMuted}>{t('account.email')}</dt>
              <dd className={cn('font-medium', tokens.text)} dir="ltr">
                {user.email}
              </dd>
            </div>
          ) : null}
          {user?.phone ? (
            <div>
              <dt className={tokens.textMuted}>{t('account.phone')}</dt>
              <dd className={cn('font-medium tabular-nums', tokens.text)} dir="ltr">
                {user.phone}
              </dd>
            </div>
          ) : null}
          <div>
            <dt className={tokens.textMuted}>{t('profile.title')}</dt>
            <dd className={cn('mt-1', tokens.textSecondary)}>{t('profile.body')}</dd>
          </div>
        </dl>
        <Button className="mt-4" variant="secondary" size="md" loading={logout.isPending} onClick={() => logout.mutate()}>
          {t('home.signOut')}
        </Button>
      </section>

      <EmptyCard icon={CalendarDays} title={t('bookings.emptyTitle')} body={t('bookings.emptyBody')} />
      <EmptyCard icon={MessageCircle} title={t('messages.emptyTitle')} body={t('messages.emptyBody')} />
      <EmptyCard icon={Bell} title={t('notifications.emptyTitle')} body={t('notifications.emptyBody')} />
      <EmptyCard icon={UserRound} title={t('profile.title')} body={t('profile.body')} />
    </main>
  );
}
