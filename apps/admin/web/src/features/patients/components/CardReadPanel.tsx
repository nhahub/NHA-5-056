/**
 * src/features/patients/components/CardReadPanel.tsx
 * ------------------------------------------------------------------
 * What the automatic check read from the patient's ID photos, set beside what the patient submitted: birth date and
 * gender (from the national ID number), the number's last 4 digits, the card's expiry, and whether the same number was
 * uploaded on another account. A difference is highlighted; the decision stays with the reviewer.
 */

import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, ScanText, Users } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { formatDateOnly } from '@/lib/format';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n';
import type { PatientCardFlag, PatientCardRead, PatientGender } from '../types';
import { CARD_FLAG_TEXT } from '../cardFlags';

const GENDER = { male: { en: 'Male', ar: 'ذكر' }, female: { en: 'Female', ar: 'أنثى' }, other: { en: 'Other', ar: 'آخر' } } as const;

function Row({ label, read, entered, match }: { label: string; read: ReactNode; entered?: ReactNode; match?: boolean | null }) {
  const { t } = useAdminTextLocale();
  return (
    <div className={cn('rounded-lg border p-3', match === false ? 'border-destructive/50 bg-destructive/5' : 'border-border bg-card')}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 space-y-1 text-sm">
        <p className="flex items-center gap-1.5 font-semibold text-foreground">
          <span>{read}</span>
          {match === true ? <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-label={t('Matches the profile', 'مطابق للملف')} /> : null}
          {match === false ? <AlertTriangle className="h-4 w-4 text-destructive" aria-label={t('Differs from the profile', 'مختلف عن الملف')} /> : null}
        </p>
        {entered !== undefined ? (
          <p className={cn('text-xs', match === false ? 'font-medium text-destructive' : 'text-muted-foreground')}>
            {t('Profile:', 'في الملف:')} {entered}
          </p>
        ) : null}
      </dd>
    </div>
  );
}

export function CardReadPanel({ read, profile }: { read: PatientCardRead | null | undefined; profile: { dateOfBirth: string | null; gender: PatientGender } | null }) {
  const { t, locale } = useAdminTextLocale();
  // the card prints Arabic-Indic digits; show them the same way in Arabic so they compare at a glance
  const digits = (value: string) => (locale === 'ar' ? value.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]) : value);
  if (!read) return null;
  const gender = (value: PatientGender | 'male' | 'female' | null) => (value ? t(GENDER[value].en, GENDER[value].ar) : '—');
  const flags = ([
    read.matches.birthDate === false && 'birth_date_differs',
    read.matches.gender === false && 'gender_differs',
    read.cardExpired === true && 'card_expired',
    (read.otherAccounts ?? 0) > 0 && 'same_id_other_account',
  ].filter(Boolean)) as PatientCardFlag[];

  return (
    <section aria-labelledby="card-read-title" className="rounded-xl border border-border bg-muted/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <ScanText className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <h4 id="card-read-title" className="text-sm font-semibold text-foreground">{t('Read from the ID card', 'المقروء من البطاقة')}</h4>
            <p className="text-xs text-muted-foreground">
              {t('Read automatically from the photos. Check it against the photo before deciding.', 'اتقرا أوتوماتيك من الصور. راجعه على الصورة قبل القرار.')}
            </p>
          </div>
        </div>
        {flags.length ? (
          <Badge variant="outline" className="border-destructive/50 font-normal text-destructive">
            {t(`${flags.length} to check`, `${flags.length} محتاج مراجعة`)}
          </Badge>
        ) : (
          <Badge variant="outline" className="font-normal">{t('No differences', 'مفيش اختلافات')}</Badge>
        )}
      </div>

      <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {read.birthDate ? (
          <Row label={t('Date of birth (from the ID number)', 'تاريخ الميلاد (من الرقم القومي)')} read={formatDateOnly(read.birthDate)}
            entered={profile?.dateOfBirth ? formatDateOnly(profile.dateOfBirth) : '—'} match={read.matches.birthDate} />
        ) : null}
        {read.gender ? (
          <Row label={t('Gender (from the ID number)', 'النوع (من الرقم القومي)')} read={gender(read.gender)} entered={gender(profile?.gender ?? null)} match={read.matches.gender} />
        ) : null}
        {read.nationalIdLast4 ? (
          <Row label={t('National ID', 'الرقم القومي')} read={<span dir="ltr" className="font-mono">•••• {digits(read.nationalIdLast4)}</span>} />
        ) : null}
        {read.cardExpiresAt ? (
          <Row label={t('Card valid until', 'البطاقة سارية حتى')} read={formatDateOnly(read.cardExpiresAt)} match={read.cardExpired ? false : null} />
        ) : null}
      </dl>

      {flags.length ? (
        <ul className="mt-3 space-y-1.5 text-sm">
          {flags.map((flag) => (
            <li key={flag} className="flex items-start gap-2 text-destructive">
              {flag === 'same_id_other_account' ? <Users className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
              <span>
                {t(CARD_FLAG_TEXT[flag].en, CARD_FLAG_TEXT[flag].ar)}
                {flag === 'same_id_other_account' && read.otherAccounts ? ` (${read.otherAccounts})` : ''}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
