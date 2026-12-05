'use client';

import { GoogleOAuthProvider } from '@react-oauth/google';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { useAuthFlow } from '../hooks/useAuthFlow';
import { AuthHeader } from './AuthHeader';
import { AuthMosaic } from './AuthMosaic';
import { SuccessView } from './SuccessView';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const YEAR = new Date().getFullYear();

/**
 * Desktop: a narrow centered form at the inline-start, the photo mosaic at the inline-end.
 * Phones and tablets: the form alone; entry steps show the mosaic as a small strip.
 */
export function AuthShell({ children }) {
  const t = useTranslations('common');
  const flow = useAuthFlow();

  const shell = (
    <div className={cn('min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_auto]', tokens.surface)}>
      <div className="flex min-h-dvh flex-col">
        <AuthHeader />
        <main id="main" className="flex flex-1 justify-center px-6 pt-6 pb-12 sm:px-8 sm:pt-12 md:items-center md:py-8">
          <div className="w-full max-w-[360px]">{flow.success ? <SuccessView /> : children}</div>
        </main>
        <footer className={cn('px-6 pb-6 text-sm leading-5 sm:px-8 lg:pb-8', tokens.textMuted)}>
          {t('footer.copyright', { year: YEAR })}
        </footer>
      </div>

      <aside className="auth-mosaic-panel hidden lg:flex">
        <AuthMosaic />
      </aside>
    </div>
  );

  return GOOGLE_CLIENT_ID ? <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{shell}</GoogleOAuthProvider> : shell;
}
