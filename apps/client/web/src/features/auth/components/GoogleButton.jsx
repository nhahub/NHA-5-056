'use client';

import { useEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { useLocale, useTranslations } from 'next-intl';
import { useTheme } from '@/providers/theme/ThemeProvider';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

/** Official Google button (ID-token credential). The backend verifies the credential. */
export function GoogleButton({ onCredential, onError, highlighted = false, disabled = false }) {
  const t = useTranslations('auth.google');
  const locale = useLocale();
  const { resolvedTheme } = useTheme();
  const containerRef = useRef(null);
  const [width, setWidth] = useState(400);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.min(400, Math.max(200, Math.floor(entry.contentRect.width))));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  if (!GOOGLE_CLIENT_ID) {
    return (
      <Button variant="secondary" disabled>
        {t('unavailable')}
      </Button>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex min-h-11 w-full items-center justify-center rounded-lg transition-shadow duration-200',
        highlighted && tokens.highlight,
        disabled && 'pointer-events-none opacity-60',
      )}
    >
      <GoogleLogin
        onSuccess={(response) => (response.credential ? onCredential(response.credential) : onError?.())}
        onError={() => onError?.()}
        theme={resolvedTheme === 'dark' ? 'filled_black' : 'outline'}
        size="large"
        shape="rectangular"
        text="continue_with"
        logo_alignment="center"
        locale={locale}
        width={width}
      />
    </div>
  );
}
