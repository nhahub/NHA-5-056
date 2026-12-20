import './globals.css';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { plexArabic } from '@/lib/fonts';
import { cn } from '@/lib/utils/cn';
import { ThemeBootstrap } from '@/providers/theme/ThemeBootstrap';

// Fallback root 404 when a request bypasses [locale] or fails locale validation.
export default function RootNotFound() {
  return (
    <html lang="ar" dir="rtl" className={plexArabic.variable} suppressHydrationWarning>
      <body className={cn(plexArabic.className, tokens.page, tokens.text, 'antialiased')}>
        <ThemeBootstrap />
        <main className="mx-auto flex min-h-dvh max-w-[600px] flex-col items-center justify-center px-6 py-16 text-center">
          <p className={cn('text-sm font-semibold tracking-wider', tokens.textBrand)}>404</p>
          <h1 className="mt-3 text-2xl font-semibold sm:text-3xl">الصفحة دي مش موجودة</h1>
          <p className={cn('mt-2 text-sm leading-relaxed', tokens.textSecondary)}>
            ممكن يكون الرابط غلط أو الصفحة اتشالت. This page does not exist.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link href="/" className={buttonVariants({ variant: 'ink', size: 'md' })}>
              الرئيسية / Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
