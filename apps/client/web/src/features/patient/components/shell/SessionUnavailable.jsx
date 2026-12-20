'use client';

import { useRouter } from 'next/navigation';

const TEXT = {
  en: {
    title: 'We could not check your session',
    body: 'The server did not answer in time. You are still signed in. Please try again.',
    retry: 'Try again',
  },
  ar: {
    title: 'لم نتمكن من التحقق من جلستك',
    body: 'الخادم لم يرد في الوقت المناسب. ما زلت مسجل الدخول. حاول مرة أخرى.',
    retry: 'إعادة المحاولة',
  },
};

/** Shown instead of a sign-in redirect when the session check failed for a reason that is not "signed out". */
export function SessionUnavailable({ locale }) {
  const router = useRouter();
  const text = TEXT[locale] ?? TEXT.en;
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div role="alert" className="max-w-sm text-center">
        <h1 className="text-lg font-semibold">{text.title}</h1>
        <p className="mt-2 text-sm opacity-80">{text.body}</p>
        <button
          type="button"
          onClick={() => router.refresh()}
          className="mt-4 inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-on-primary"
        >
          {text.retry}
        </button>
      </div>
    </main>
  );
}
