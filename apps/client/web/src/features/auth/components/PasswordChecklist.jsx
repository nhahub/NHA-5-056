'use client';

import { CircleCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

export function getPasswordRules(value = '') {
  return [
    { key: 'length', met: value.length >= 8 },
    { key: 'lowercase', met: /[a-z]/.test(value) },
    { key: 'uppercase', met: /[A-Z]/.test(value) },
    { key: 'number', met: /[0-9]/.test(value) },
  ];
}

export function PasswordChecklist({ value }) {
  const t = useTranslations('auth.checklist');

  return (
    <ul aria-label={t('title')} className="mt-1 flex flex-col gap-1.5">
      {getPasswordRules(value).map((rule) => (
        <li
          key={rule.key}
          className={cn(
            'flex items-center gap-2 text-sm leading-5 transition-colors duration-150',
            rule.met ? tokens.textSecondary : tokens.textMuted,
          )}
        >
          <CircleCheck
            aria-hidden="true"
            className={cn('size-4 shrink-0 transition-colors duration-150', rule.met ? tokens.textBrand : tokens.textMuted)}
            strokeWidth={rule.met ? 2.25 : 1.75}
          />
          <span>{t(rule.key)}</span>
          <span className="sr-only">{rule.met ? t('met') : t('notMet')}</span>
        </li>
      ))}
    </ul>
  );
}
