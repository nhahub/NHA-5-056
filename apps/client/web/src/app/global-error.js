'use client';

import './globals.css';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

// Catches uncaught errors in the locale root layout and supplies the document shell.
export default function GlobalError({ reset }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className={cn(tokens.page, tokens.text, 'font-sans antialiased')}>
        <main className="mx-auto flex min-h-dvh max-w-[600px] flex-col items-center justify-center px-6 py-16 text-center">
          <h1 className="text-2xl font-semibold sm:text-3xl">حصل خطأ غير متوقع</h1>
          <p className={cn('mt-2 text-sm leading-relaxed', tokens.textSecondary)}>
            Something went wrong while loading this page. Try reloading or returning home.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button type="button" variant="ink" size="md" onClick={() => reset()}>
              إعادة المحاولة / Retry
            </Button>
            <Link href="/" className={buttonVariants({ variant: 'secondary', size: 'md' })}>
              الرئيسية / Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
