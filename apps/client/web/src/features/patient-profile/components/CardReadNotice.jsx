'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2, ScanText } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

// 'YYYY-MM-DD' of a profile date (stored as UTC midnight of the chosen day)
const dayOf = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

const today = () => new Date().toISOString().slice(0, 10);

/**
 * What the automatic check read from the national ID photo (birth date, gender, the number's last 4 digits, the
 * card's expiry). The patient compares it with their profile and can copy it over in one tap; nothing changes
 * without that tap. Shown only for what was read for sure, so it may show one line or none.
 */
export function CardReadNotice({ cardRead, profile, onUse, side = 'front' }) {
  const t = useTranslations('patient.verification.cardRead');
  const locale = useLocale();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!cardRead) return null;

  const showDay = (value) => new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
  const expired = cardRead.cardExpiresAt && cardRead.cardExpiresAt < today();
  const rows = [];
  if (side === 'front' && cardRead.birthDate) rows.push({ key: 'birthDate', value: showDay(cardRead.birthDate), same: dayOf(profile?.dateOfBirth) === cardRead.birthDate, mine: dayOf(profile?.dateOfBirth) });
  if (side === 'front' && cardRead.gender) rows.push({ key: 'gender', value: t(`genders.${cardRead.gender}`), same: profile?.gender === cardRead.gender, mine: profile?.gender });
  const digits = (text) => (locale === 'ar' ? text.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]) : text);
  if (side === 'front' && cardRead.nationalIdLast4) rows.push({ key: 'number', value: t('numberEnding', { digits: digits(cardRead.nationalIdLast4) }) });
  if (cardRead.cardExpiresAt) rows.push({ key: 'cardExpiresAt', value: showDay(cardRead.cardExpiresAt) });
  if (!rows.length) return null;

  const differs = rows.filter((row) => row.same === false);
  const changes = {
    ...(differs.some((row) => row.key === 'birthDate') ? { dateOfBirth: cardRead.birthDate } : {}),
    ...(differs.some((row) => row.key === 'gender') ? { gender: cardRead.gender } : {}),
  };

  async function use() {
    setSaving(true);
    setFailed(false);
    try {
      await onUse(changes);
      setSaved(true);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={cn('space-y-3 rounded-xl border p-4', tokens.border, tokens.surface)} aria-labelledby={`card-read-${side}`}>
      <div className="flex items-start gap-3">
        <ScanText aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', tokens.textBrand)} strokeWidth={1.75} />
        <div className="min-w-0">
          <h3 id={`card-read-${side}`} className={cn('text-sm font-semibold', tokens.text)}>{t('title')}</h3>
          <p className={cn('text-xs', tokens.textMuted)}>{t('lead')}</p>
        </div>
      </div>

      <dl className="grid gap-2 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.key} className={cn('rounded-lg p-2.5', tokens.surfaceAlt)}>
            <dt className={cn('text-xs', tokens.textMuted)}>{t(`fields.${row.key}`)}</dt>
            <dd className={cn('flex items-center gap-1.5 text-sm font-medium', tokens.text)}>
              <span className="tabular-nums">{row.value}</span>
              {row.same === true ? <CheckCircle2 aria-label={t('matches')} className={cn('size-4', tokens.textSuccess)} /> : null}
            </dd>
            {row.same === false && row.mine ? (
              <p className={cn('mt-1 text-xs', tokens.textWarning)}>
                {t('profileSays', { value: row.key === 'birthDate' ? showDay(row.mine) : t(`genders.${row.mine}`) })}
              </p>
            ) : null}
          </div>
        ))}
      </dl>

      {expired ? (
        <p className={cn('flex items-start gap-2 rounded-lg p-2.5 text-sm', tokens.fillWarningSoft, tokens.textWarning)} role="status">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t('expired')}
        </p>
      ) : null}

      {Object.keys(changes).length && onUse ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" size="sm" variant="secondary" onClick={use} loading={saving} disabled={saved}>
            {saved ? t('saved') : t('useCard')}
          </Button>
          <span className={cn('text-xs', failed ? tokens.textError : tokens.textMuted)} role={failed ? 'alert' : undefined}>
            {failed ? t('saveFailed') : t('checkFirst')}
          </span>
        </div>
      ) : null}
    </section>
  );
}
