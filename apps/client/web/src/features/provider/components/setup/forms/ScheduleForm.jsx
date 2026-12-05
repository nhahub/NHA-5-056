'use client';

import { useState } from 'react';
import { CopyCheck } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { DEFAULT_SHIFT, TIME_SLOTS, WEEK_DAYS } from '../../../constants/schedule';
import { useUpdateProfile } from '../../../hooks/useProviderProfile';
import { providerErrorMessage } from '../../../lib/error-message';
import { formatClock } from '../../../lib/format';
import { StepActions } from '../StepActions';

const FORM_ID = 'provider-schedule-form';

function initialRows(availability = []) {
  return WEEK_DAYS.map((day) => {
    const slot = availability.find((item) => String(item.day).toLowerCase() === day);
    return {
      day,
      enabled: Boolean(slot),
      startTime: slot?.startTime ?? DEFAULT_SHIFT.startTime,
      endTime: slot?.endTime ?? DEFAULT_SHIFT.endTime,
    };
  });
}

/** Step 3: weekly hours. One shift per day (what the API stores); "same hours every day" in one tap. */
export function ScheduleForm({ profile, onSaved, backHref, submitLabel }) {
  const t = useTranslations('provider.scheduleForm');
  const tp = useTranslations('provider');
  const locale = useLocale();
  const update = useUpdateProfile();
  const [rows, setRows] = useState(() => initialRows(profile?.availability));
  const [error, setError] = useState(null);
  const timeOptions = TIME_SLOTS.map((slot) => ({ value: slot, label: formatClock(slot, locale) }));

  const setRow = (day, patch) => {
    setError(null);
    setRows((current) => current.map((row) => (row.day === day ? { ...row, ...patch } : row)));
  };

  function copyFirstToAll() {
    const source = rows.find((row) => row.enabled);
    if (!source) return;
    setRows((current) => current.map((row) => (row.enabled ? { ...row, startTime: source.startTime, endTime: source.endTime } : row)));
  }

  const invalidDays = rows.filter((row) => row.enabled && row.endTime <= row.startTime).map((row) => row.day);

  async function onSubmit(event) {
    event.preventDefault();
    const enabled = rows.filter((row) => row.enabled);
    if (!enabled.length) return setError(tp('validation.scheduleRequired'));
    if (invalidDays.length) return setError(tp('validation.scheduleOrder'));
    try {
      await update.mutateAsync({
        availability: enabled.map(({ day, startTime, endTime }) => ({ day, startTime, endTime })),
      });
      toast.success(t('saved'));
      onSaved?.();
    } catch (saveError) {
      setError(providerErrorMessage(saveError, tp));
    }
  }

  return (
    <>
      <form id={FORM_ID} noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        {error ? <Alert tone="error">{error}</Alert> : null}

        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={copyFirstToAll}>
            <CopyCheck aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t('copyToAll')}
          </Button>
        </div>

        <ul className={cn('divide-y rounded-xl border', tokens.divideLine, tokens.border, tokens.surface)}>
          {rows.map((row) => {
            const dayLabel = t(`days.${row.day}`);
            const invalid = invalidDays.includes(row.day);
            return (
              <li key={row.day} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4">
                <div className="flex items-center gap-3 sm:w-40">
                  <Switch
                    id={`day-${row.day}`}
                    checked={row.enabled}
                    onCheckedChange={(enabled) => setRow(row.day, { enabled })}
                  />
                  <label htmlFor={`day-${row.day}`} className={cn('text-sm leading-5 font-semibold', row.enabled ? tokens.text : tokens.textMuted)}>
                    {dayLabel}
                  </label>
                </div>

                {row.enabled ? (
                  <div className="grid flex-1 grid-cols-2 items-center gap-2">
                    <Select
                      aria-label={t('from', { day: dayLabel })}
                      value={row.startTime}
                      onChange={(event) => setRow(row.day, { startTime: event.target.value })}
                      options={timeOptions}
                      invalid={invalid}
                      className="h-10 text-sm"
                    />
                    <Select
                      aria-label={t('to', { day: dayLabel })}
                      value={row.endTime}
                      onChange={(event) => setRow(row.day, { endTime: event.target.value })}
                      options={timeOptions}
                      invalid={invalid}
                      className="h-10 text-sm"
                    />
                  </div>
                ) : (
                  <p className={cn('flex-1 text-sm', tokens.textMuted)}>{t('off')}</p>
                )}
              </li>
            );
          })}
        </ul>
        <p className={cn('text-sm leading-5', tokens.textMuted)}>{t('hint')}</p>
      </form>

      <StepActions formId={FORM_ID} backHref={backHref} pending={update.isPending} submitLabel={submitLabel} />
    </>
  );
}
