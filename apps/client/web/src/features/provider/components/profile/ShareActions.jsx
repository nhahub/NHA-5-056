'use client';

import { Copy, ExternalLink, Share2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { Link, getPathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { publicProfilePath } from '../../lib/slug';

/** Copy / share / open the public profile link. Works once the account is approved (the page is public then). */
export function ShareActions({ profile, className }) {
  const t = useTranslations('provider.profile.share');
  const locale = useLocale();
  const ready = Boolean(profile?.id && profile.isApproved);
  const path = ready ? publicProfilePath(profile) : null;

  const absoluteUrl = () => `${window.location.origin}${getPathname({ href: path, locale })}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(absoluteUrl());
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  }

  async function share() {
    const url = absoluteUrl();
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: profile.fullName, text: t('shareText', { name: profile.fullName }), url });
    } catch (error) {
      if (error?.name !== 'AbortError') copy();
    }
  }

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" size="md" disabled={!ready} onClick={copy}>
          <Copy aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {t('copy')}
        </Button>
        <Button variant="secondary" size="md" disabled={!ready} onClick={share}>
          <Share2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {t('share')}
        </Button>
      </div>
      {ready ? (
        <Link href={path} target="_blank" rel="noopener" className={cn(buttonVariants({ variant: 'ink', size: 'md' }), 'w-full')}>
          <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {t('open')}
        </Link>
      ) : (
        <p className={cn('text-center text-sm leading-5', tokens.textMuted)}>{t('notReady')}</p>
      )}
    </div>
  );
}
