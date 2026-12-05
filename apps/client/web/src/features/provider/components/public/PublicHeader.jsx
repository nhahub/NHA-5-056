import { Suspense } from 'react';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { Brand } from '../shell/Brand';

/** Light header for public pages (server component; the two toggles are small client islands). */
export function PublicHeader() {
  return (
    <header className={cn('sticky top-0 z-30 border-b', tokens.barSurface, tokens.border)}>
      <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-6">
        <Brand href="/" />
        <div className="flex items-center gap-1">
          {/* LanguageSwitcher reads the query string: keep it in its own Suspense so the page stays static. */}
          <Suspense fallback={null}>
            <LanguageSwitcher />
          </Suspense>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
