import { formatDate, intlLocale } from '@/features/provider/lib/format';

/** "5 minutes ago", "yesterday" ... in the page language. `now` comes from useNow(). */
export function timeAgo(value, now, locale) {
  const ms = Date.parse(value ?? '');
  if (Number.isNaN(ms)) return '';

  const seconds = Math.round((ms - now) / 1000); // negative = in the past
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto' });
  const abs = Math.abs(seconds);

  // English reads short, like the design: "5m ago", "2h ago", "Yesterday", "2d ago".
  if (locale !== 'ar' && seconds <= 0) {
    if (abs < 60) return 'Just now';
    if (abs < 3600) return `${Math.round(abs / 60)}m ago`;
    if (abs < 86_400) return `${Math.round(abs / 3600)}h ago`;
    if (abs < 2 * 86_400) return 'Yesterday';
    if (abs < 7 * 86_400) return `${Math.round(abs / 86_400)}d ago`;
  }

  if (abs < 60) return rtf.format(0, 'second');
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute');
  if (abs < 86_400) return rtf.format(Math.round(seconds / 3600), 'hour');
  if (abs < 7 * 86_400) return rtf.format(Math.round(seconds / 86_400), 'day');
  return formatDate(value, locale, { day: 'numeric', month: 'short' });
}
