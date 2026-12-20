'use client';

import { CheckCircle2, CircleSlash, Clock3, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils/cn';
import { FooterLink } from './Shared';
import s from './Cards.styles';

const FINAL = {
  done: { icon: CheckCircle2, tone: 'success' },
  failed: { icon: XCircle, tone: 'error' },
  cancelled: { icon: CircleSlash, tone: 'neutral' },
  expired: { icon: Clock3, tone: 'neutral' },
  handled: { icon: CircleSlash, tone: 'neutral' },
};

/**
 * What the assistant prepared, waiting for the user's decision. Nothing happens on the platform until "Confirm":
 * the button runs the same service the pages use.
 */
export function ConfirmCard({ card, action, busy, onConfirm, onCancel, onNavigate }) {
  const t = useTranslations('assistant.confirm');
  const [timedOut, setTimedOut] = useState(false);
  const local = action?.status;
  let status = local && local !== 'pending' ? local : card.status || 'pending';
  if (status === 'pending' && timedOut) status = 'expired';

  useEffect(() => {
    if ((card.status || 'pending') !== 'pending' || !card.expiresAt) return undefined;
    const left = Date.parse(card.expiresAt) - Date.now();
    const id = setTimeout(() => setTimedOut(true), Math.max(0, left));
    return () => clearTimeout(id);
  }, [card.status, card.expiresAt]);

  const working = status === 'working';
  const final = FINAL[status];

  return (
    <section className={cn(s.card, s.confirm)} aria-live="polite">
      <h4 className={s.confirmTitle}>
        <ShieldCheck aria-hidden="true" size={18} className="text-primary" />
        {card.title}
      </h4>
      <dl className={s.lines}>
        {card.lines?.map((line) => (
          <div key={line.label} className="contents">
            <dt>{line.label}</dt>
            <dd dir="auto">{line.value}</dd>
          </div>
        ))}
      </dl>
      {card.note && <p className={s.note}>{card.note}</p>}

      {status === 'pending' || working ? (
        <>
          <div className={s.confirmActions}>
            <button type="button" className={s.primary} disabled={working || busy} onClick={() => onConfirm(card.actionId)}>
              {working ? <Loader2 aria-hidden="true" size={16} className="animate-spin" /> : null}
              {working ? t('working') : t('confirm')}
            </button>
            <button type="button" className={s.secondary} disabled={working} onClick={() => onCancel(card.actionId)}>
              {t('cancel')}
            </button>
          </div>
          {action?.error && <p className={s.inlineError}>{action.error.message || (t.has(`error.${action.error.kind}`) ? t(`error.${action.error.kind}`) : t('error.unknown'))}</p>}
          <FooterLink link={card.editLink} onNavigate={onNavigate} />
        </>
      ) : (
        final && (
          <p className={cn(s.state, s[`tone-${final.tone}`], s.badge)}>
            <final.icon aria-hidden="true" size={15} />
            {t(`status.${status}`)}
          </p>
        )
      )}
    </section>
  );
}
