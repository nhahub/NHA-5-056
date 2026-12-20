'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Textarea } from '@/components/ui/Textarea';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { providerApi } from '../../api/provider-api';
import { providerKeys } from '../../api/query-keys';
import { formatDate, formatTime } from '../../lib/format';
import { providerErrorMessage } from '../../lib/error-message';
import { useNow } from '../../hooks/useNow';
import { SectionCard } from '../common/SectionCard';
import { StatusBadge } from '../common/StatusBadge';

const TONE = { scheduled: 'brand', confirmed: 'success', completed: 'success', cancelled: 'neutral', absent: 'error', rescheduled: 'warning' };
const safeMeeting = value => { try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : null; } catch { return null; } };

function Interview({ item, allowRescheduling, history = false }) {
  const t = useTranslations('provider.assessments');
  const tp = useTranslations('provider');
  const locale = useLocale();
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const [preferredTimes, setPreferredTimes] = useState('');
  const [editing, setEditing] = useState(false);
  const refresh = () => Promise.all([providerKeys.verification(), providerKeys.application(), providerKeys.assessments()].map(queryKey => qc.invalidateQueries({queryKey})));
  const action = useMutation({ mutationFn: input => input === 'confirm' ? providerApi.confirmInterview(item.id) : providerApi.rescheduleInterview({id:item.id,reason:reason.trim(),preferredTimes:preferredTimes.trim()}), onSettled: refresh, onSuccess: () => {setEditing(false);setReason('');setPreferredTimes('');} });
  const now = useNow();
  const future = Date.parse(item.scheduledAt) > now;
  const open = !history && future && ['scheduled','confirmed'].includes(item.status);
  const meeting = safeMeeting(item.meetingUrl);
  return <article className={cn('space-y-3 rounded-xl border p-4',tokens.border)}>
    <div className="flex flex-wrap gap-2">
      <StatusBadge tone={TONE[item.status] || 'neutral'}>{t(`status.${item.status}`)}</StatusBadge>
      {item.result && <StatusBadge tone={item.result === 'passed' ? 'success' : ['failed','absent'].includes(item.result) ? 'error' : 'neutral'}>{t(`result.${item.result}`)}</StatusBadge>}
    </div>
    <p className={cn('font-semibold',tokens.text)}>{formatDate(item.scheduledAt,locale,{weekday:'long',day:'numeric',month:'long',year:'numeric'})} · {formatTime(item.scheduledAt,locale)}</p>
    <p>{item.interviewType === 'online' ? t('online') : t('offline')}{item.location ? ` · ${item.location}` : ''}</p>
    {item.durationMinutes != null && <p>{t('duration',{minutes:item.durationMinutes})}</p>}
    {item.interviewerName && <p>{t('interviewer',{name:item.interviewerName})}</p>}
    {item.instructions && <p className="whitespace-pre-wrap break-words">{item.instructions}</p>}
    {item.rescheduleRequest && <Alert tone="info">{t(`rescheduleStatus.${item.rescheduleRequest.status}`)}{item.rescheduleRequest.decisionNote ? ` — ${item.rescheduleRequest.decisionNote}` : ''}</Alert>}
    {open && meeting && item.interviewType === 'online' && <a className={cn('inline-block underline',tokens.textBrand)} href={meeting} target="_blank" rel="noopener noreferrer">{t('join')}</a>}
    <div className="flex flex-wrap gap-2">
      {open && item.status === 'scheduled' && <Button loading={action.isPending} onClick={() => action.mutate('confirm')}>{t('confirm')}</Button>}
      {open && allowRescheduling && item.rescheduleRequest?.status !== 'pending' && <Button variant="secondary" disabled={action.isPending} onClick={() => setEditing(v=>!v)}>{t('reschedule')}</Button>}
    </div>
    {editing && open && <form className="space-y-3" onSubmit={e=>{e.preventDefault();if(reason.trim().length>=5 && !action.isPending)action.mutate('reschedule');}}>
      <Field id={`reason-${item.id}`} label={t('reason')} >{a11y=><Textarea {...a11y} value={reason} onChange={e=>setReason(e.target.value)} minLength={5} maxLength={500} required/>}</Field>
      <Field id={`times-${item.id}`} label={t('preferredTimes')}>{a11y=><Textarea {...a11y} value={preferredTimes} onChange={e=>setPreferredTimes(e.target.value)} maxLength={300}/>}</Field>
      <Button type="submit" loading={action.isPending} disabled={reason.trim().length<5}>{t('sendRequest')}</Button>
    </form>}
    {action.isError && <Alert tone="error">{providerErrorMessage(action.error,tp)}</Alert>}
    {action.isSuccess && <Alert tone="success">{t('saved')}</Alert>}
  </article>;
}

/** Initial registration uses the existing Admin-owned general interview only, never practical exams. */
export function AssessmentsCard({ verification, className }) {
  const t = useTranslations('provider.assessments');
  if (!verification?.interview) return null;
  const { interview, providerType } = verification;
  return <SectionCard title={t('title')} titleId="registration-interview" className={className}>
    <div className="space-y-3">
      <p>{interview.required ? t('required') : t('notRequired')}</p>
      {providerType?.instructions && <p className="whitespace-pre-wrap">{providerType.instructions}</p>}
      {interview.latest ? <Interview key={interview.latest.id} item={interview.latest} allowRescheduling={providerType?.allowRescheduling !== false}/> : interview.required && <p className={tokens.textMuted}>{t('noSchedule')}</p>}
      {interview.history?.length > 0 && <details><summary className="cursor-pointer font-semibold">{t('history')}</summary><div className="mt-3 space-y-2">{interview.history.map(item=><Interview key={item.id} item={item} history/>)}</div></details>}
    </div>
  </SectionCard>;
}
