'use client';

import { useState } from 'react';
import { CalendarClock, ClipboardCheck, ExternalLink, History, Laptop, MapPin, UserRound, Video } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { useConfirmPractical, useReschedulePractical } from '../../hooks/useOnlineExams';
import { pickLocalized } from '../../lib/catalog';
import { providerErrorMessage } from '../../lib/error-message';
import { formatDate } from '../../lib/format';
import { StatusBadge } from '../common/StatusBadge';
import { WhenText } from '../common/WhenText';
import { Sheet } from '../common/Sheet';

const STATUS_TONE = {
  scheduled: 'brand',
  confirmed: 'success',
  completed: 'success',
  cancelled: 'neutral',
  rescheduled: 'warning',
  reschedule_requested: 'warning',
};
const RESULT_TONE = { pending: 'neutral', passed: 'success', failed: 'error' };

const mapsSearch = (place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

/** The practical assessment scheduled by Admin: online (Join Meeting link + platform) or offline (center + address), rescheduling history, and outcome. */
export function PracticalExamPanel({ exam }) {
  const t = useTranslations('provider.practical');
  const te = useTranslations('provider');
  const locale = useLocale();
  const confirm = useConfirmPractical();
  const reschedule = useReschedulePractical();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [preferred, setPreferred] = useState('');

  const online = exam.examType === 'online';
  const open = exam.status === 'scheduled' || exam.status === 'confirmed';
  const canConfirm = exam.status === 'scheduled';
  const pendingRequest = exam.rescheduleRequest?.status === 'pending';
  const skills = (exam.requiredSkills ?? [])
    .map((item) => (typeof item === 'string' ? item : pickLocalized(item?.nameAr, item?.nameEn, locale)))
    .filter(Boolean);
  const criteria = (exam.criteria ?? [])
    .map((item) => (typeof item === 'string' ? item : pickLocalized(item?.nameAr, item?.nameEn, locale)))
    .filter(Boolean);
  const fullLocation = [exam.locationName, exam.location, exam.governorate, exam.locationDetails].filter(Boolean).join(' · ');

  const onConfirm = async () => {
    try {
      await confirm.mutateAsync(exam.id);
      toast.success(t('confirmed'));
    } catch (error) {
      toast.error(providerErrorMessage(error, te));
    }
  };

  const onReschedule = async () => {
    try {
      await reschedule.mutateAsync({ examId: exam.id, reason: reason.trim(), preferredTimes: preferred.trim() || undefined });
      toast.success(t('rescheduleSent'));
      setReason('');
      setPreferred('');
      setSheetOpen(false);
    } catch (error) {
      toast.error(providerErrorMessage(error, te));
    }
  };

  return (
    <section className={cn('rounded-2xl border p-5', tokens.surface, tokens.border)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <ClipboardCheck aria-hidden="true" className={cn('size-4', tokens.textBrand)} strokeWidth={1.75} />
          <span className={tokens.text}>{exam.title || t('title')}</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="neutral" dot={false}>
            {online ? t('online') : t('offline')}
          </StatusBadge>
          <StatusBadge tone={STATUS_TONE[exam.status] ?? 'neutral'}>
            {t(`status.${exam.status}`)}
          </StatusBadge>
          {exam.result && exam.result !== 'pending' ? (
            <StatusBadge tone={RESULT_TONE[exam.result] ?? 'neutral'}>
              {t(`result.${exam.result}`)}
            </StatusBadge>
          ) : null}
        </div>
      </div>

      {exam.scheduledAt ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <CalendarClock aria-hidden="true" className={cn('size-5', tokens.textBrand)} strokeWidth={1.75} />
          <WhenText value={exam.scheduledAt} className={cn('text-lg font-semibold', tokens.text)} />
          {exam.timezone ? (
            <span className={cn('text-xs', tokens.textSecondary)}>({exam.timezone})</span>
          ) : null}
        </div>
      ) : null}

      <div className={cn('mt-3 flex flex-col gap-2 text-sm', tokens.textSecondary)}>
        {exam.examinerName ? (
          <p className="flex items-center gap-1.5">
            <UserRound aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t('examiner')}: <strong className={tokens.text}>{exam.examinerName}</strong>
          </p>
        ) : null}

        {online ? (
          <div className={cn('flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3', tokens.surfaceAlt, tokens.border)}>
            <div className="space-y-0.5">
              <p className={cn('flex items-center gap-1.5 text-xs font-medium', tokens.text)}>
                <Laptop aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                {t('platformLabel')}: {exam.meetingPlatform || t('onlineSession')}
              </p>
              {exam.meetingUrl ? (
                <p className="max-w-[380px] truncate text-xs" dir="ltr">
                  {exam.meetingUrl}
                </p>
              ) : null}
            </div>
            {open && exam.meetingUrl ? (
              <a
                href={exam.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors',
                  tokens.inkButton,
                )}
              >
                <Video aria-hidden="true" className="size-3.5" />
                {t('meeting')}
                <ExternalLink aria-hidden="true" className="size-3.5" />
              </a>
            ) : null}
          </div>
        ) : fullLocation ? (
          <div className={cn('flex flex-wrap items-start justify-between gap-2 rounded-xl border p-3', tokens.surfaceAlt, tokens.border)}>
            <div className="space-y-0.5 text-xs">
              <p className={cn('flex items-center gap-1.5 font-medium', tokens.text)}>
                <MapPin aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                {exam.locationName || t('locationLabel')}
              </p>
              {exam.location ? <p>{exam.location}</p> : null}
              {(exam.governorate || exam.locationDetails) ? (
                <p>{[exam.governorate, exam.locationDetails].filter(Boolean).join(' · ')}</p>
              ) : null}
            </div>
            {open && exam.location ? (
              <a
                href={mapsSearch(exam.location)}
                target="_blank"
                rel="noopener noreferrer"
                className={cn('inline-flex items-center gap-1 text-xs font-semibold', tokens.textBrand)}
              >
                <ExternalLink aria-hidden="true" className="size-3.5" />
                Google Maps
              </a>
            ) : null}
          </div>
        ) : null}
      </div>

      {exam.instructions ? (
        <div className={cn('mt-3 rounded-xl border p-3 text-sm leading-6', tokens.border)}>
          <p className={cn('text-xs font-semibold', tokens.text)}>{t('instructionsLabel')}</p>
          <p className={cn('mt-1 whitespace-pre-line', tokens.textSecondary)}>{exam.instructions}</p>
        </div>
      ) : null}

      {skills.length ? <ChipRow label={t('skills')} items={skills} /> : null}
      {criteria.length ? <ChipRow label={t('criteria')} items={criteria} /> : null}

      {exam.reschedulingHistory?.length ? (
        <div className={cn('mt-4 rounded-xl border p-3', tokens.surfaceAlt, tokens.border)}>
          <p className={cn('flex items-center gap-1.5 text-xs font-semibold', tokens.text)}>
            <History aria-hidden="true" className="size-3.5" />
            {t('rescheduleHistoryTitle')}
          </p>
          <ul className={cn('mt-2 space-y-1.5 text-xs', tokens.textSecondary)}>
            {exam.reschedulingHistory.map((item, idx) => (
              <li key={idx} className="border-t pt-1.5 first:border-t-0 first:pt-0">
                <span>
                  {t('rescheduledFrom', {
                    when: item.scheduledAt
                      ? formatDate(item.scheduledAt, locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                      : '—',
                  })}
                </span>
                {item.reason ? ` — ${item.reason}` : ''}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {pendingRequest ? (
        <Alert tone="info" className="mt-4">
          {t('reschedulePending')}
        </Alert>
      ) : null}

      {open ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {canConfirm ? (
            <Button size="sm" onClick={onConfirm} loading={confirm.isPending}>
              {t('confirm')}
            </Button>
          ) : null}
          {!pendingRequest ? (
            <Button size="sm" variant="secondary" onClick={() => setSheetOpen(true)}>
              {t('reschedule')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {exam.result && exam.result !== 'pending' ? (
        <div className={cn('mt-4 rounded-lg p-3 text-sm', tokens.surfaceAlt)}>
          {exam.overallScore != null ? (
            <p className={cn('font-semibold', tokens.text)}>{t('score', { score: exam.overallScore })}</p>
          ) : null}
          {exam.feedback ? (
            <p className={cn('mt-1 leading-6', tokens.textSecondary)}>
              <strong className={tokens.text}>{t('feedbackLabel')}: </strong>
              {exam.feedback}
            </p>
          ) : null}
        </div>
      ) : null}

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={t('rescheduleTitle')}
        description={t('rescheduleBody')}
        closeLabel={te('actions.close')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSheetOpen(false)} disabled={reschedule.isPending}>
              {te('actions.cancel')}
            </Button>
            <Button onClick={onReschedule} loading={reschedule.isPending} disabled={!reason.trim()}>
              {t('sendReschedule')}
            </Button>
          </>
        }
      >
        <label className="flex flex-col gap-1.5">
          <span className={cn('text-sm font-medium', tokens.text)}>{t('reason')}</span>
          <textarea
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            placeholder={t('reasonPlaceholder')}
            className={cn('w-full rounded-lg border bg-surface p-3 text-sm', tokens.borderInput, tokens.text, tokens.placeholder, tokens.fieldFocus)}
          />
        </label>
        <label className="mt-3 flex flex-col gap-1.5">
          <span className={cn('text-sm font-medium', tokens.text)}>{t('preferredTimes')}</span>
          <input
            type="text"
            value={preferred}
            onChange={(event) => setPreferred(event.target.value)}
            maxLength={300}
            placeholder={t('preferredPlaceholder')}
            className={cn('h-10 w-full rounded-lg border bg-surface px-3 text-sm', tokens.borderInput, tokens.text, tokens.placeholder, tokens.fieldFocus)}
          />
        </label>
      </Sheet>
    </section>
  );
}

function ChipRow({ label, items }) {
  return (
    <div className="mt-3">
      <p className={cn('text-xs font-medium', tokens.textSecondary)}>{label}</p>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {items.map((item, index) => (
          <span key={index} className={cn('rounded-full px-2.5 py-0.5 text-xs', tokens.text, tokens.surfaceAlt)}>
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
