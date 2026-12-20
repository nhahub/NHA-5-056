'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { accentTags } from './accent';
import { FeaturedIcon } from './FeaturedIcon';

export function SuccessView() {
  const t = useTranslations('auth');

  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center py-16 text-center">
      <FeaturedIcon icon={Check} tone="brand" className="auth-success-badge size-14 rounded-full" />
      <p className={cn('text-[30px] leading-[40px] font-semibold tracking-tight', tokens.text)}>
        {t.rich('success', accentTags)}
      </p>
    </div>
  );
}
