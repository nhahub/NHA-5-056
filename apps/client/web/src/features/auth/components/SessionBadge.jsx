'use client';

import { useTranslations } from 'next-intl';
import { Button, textLink } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { useLogout } from '../hooks/useAuthMutations';
import { useMe } from '../hooks/useMe';

/** Small session card for placeholder pages: who is signed in, plus sign out. */
export function SessionBadge() {
  const t = useTranslations('common.session');
  const { data: user, isPending } = useMe();
  const logout = useLogout();

  if (isPending) return <Skeleton className="h-[76px] w-full rounded-[20px]" />;

  if (!user) {
    return (
      <Link href="/auth/login" className={cn(textLink, 'self-start')}>
        {t('signIn')}
      </Link>
    );
  }

  return (
    <div className={cn('flex items-center justify-between gap-4 rounded-[20px] border p-4', tokens.surface, tokens.border)}>
      <div className="flex flex-col">
        <span className={cn('font-medium', tokens.text)}>{t('signedInAs', { name: user.fullName || user.phone })}</span>
        <span className={cn('text-[13px]', tokens.textMuted)}>{t(`role.${user.role ?? 'none'}`)}</span>
      </div>
      <Button variant="secondary" size="md" loading={logout.isPending} onClick={() => logout.mutate()}>
        {t('logout')}
      </Button>
    </div>
  );
}
