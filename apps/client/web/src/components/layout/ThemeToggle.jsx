'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/providers/theme/ThemeProvider';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { useMounted } from '@/hooks/useMounted';

export function ThemeToggle() {
  const t = useTranslations('common.theme');
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();
  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={isDark ? t('toLight') : t('toDark')}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
    >
      {!mounted ? (
        <span aria-hidden="true" className="size-5" />
      ) : isDark ? (
        <Sun aria-hidden="true" className="size-5" strokeWidth={1.75} />
      ) : (
        <Moon aria-hidden="true" className="size-5" strokeWidth={1.75} />
      )}
    </Button>
  );
}
