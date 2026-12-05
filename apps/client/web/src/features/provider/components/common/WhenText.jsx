'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useNow } from '../../hooks/useNow';
import { daysFromToday, formatDate, formatTime } from '../../lib/format';

/** "النهارده، 10:00 ص" / "بكرة، 4:30 م" / "الخميس 4 ديسمبر، 10:00 ص" — always in Cairo time. */
export function WhenText({ value, className }) {
  const t = useTranslations('provider.when');
  const locale = useLocale();
  const now = useNow();
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;

  const time = formatTime(value, locale);
  const distance = now ? daysFromToday(value, now) : null;
  let text;
  if (distance === 0) text = t('today', { time });
  else if (distance === 1) text = t('tomorrow', { time });
  else if (distance === -1) text = t('yesterday', { time });
  else text = t('on', { date: formatDate(value, locale, { weekday: 'long', day: 'numeric', month: 'long' }), time });

  return (
    <time dateTime={date.toISOString()} className={className}>
      {text}
    </time>
  );
}
