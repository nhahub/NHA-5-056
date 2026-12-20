'use client';

import { AlertTriangle, CheckCircle2, Phone, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { Badge, CardLink, FooterLink } from './Shared';
import s from './Cards.styles';

/** The outcome of a confirmed action. */
export function ResultCard({ card, onNavigate }) {
  const Icon = card.tone === 'success' ? CheckCircle2 : XCircle;
  return (
    <section className={s.card} role="status">
      <div className={s.result}>
        <Icon aria-hidden="true" size={20} className={cn(s.resultIcon, card.tone === 'success' ? 'text-status-success' : 'text-status-error')} />
        <div>
          <p className={s.resultText}>{card.text}</p>
          {card.link && (
            <div className={s.linksRow}>
              <CardLink link={card.link} onNavigate={onNavigate} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** Documents with their status, the admin's reason and the automatic photo check. */
export function DocumentsCard({ card, onNavigate }) {
  return (
    <section className={s.card}>
      {card.title && <h4 className={s.cardTitle}>{card.title}</h4>}
      <ul className={s.items}>
        {card.items.map((item) => (
          <li key={item.title} className={s.item}>
            <div className={s.itemHead}>
              <p className={cn(s.itemTitle, s.itemBody)}>{item.title}</p>
              <Badge badge={{ label: item.statusLabel, tone: item.tone }} />
            </div>
            {item.notes?.length > 0 && (
              <ul className={s.notes}>
                {item.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
            {item.action && (
              <div className={s.actions}>
                <CardLink link={item.action} onNavigate={onNavigate} />
              </div>
            )}
          </li>
        ))}
      </ul>
      <FooterLink link={card.link} onNavigate={onNavigate} />
    </section>
  );
}

/** Account or activation progress: steps, what is missing, and where to fix it. */
export function ProgressCard({ card, onNavigate }) {
  const percent = Number.isFinite(card.percent) ? Math.max(0, Math.min(100, card.percent)) : null;
  return (
    <section className={s.card}>
      {card.title && <h4 className={s.cardTitle}>{percent !== null ? `${card.title} · ${percent}%` : card.title}</h4>}
      {percent !== null && (
        <div className={s.bar} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <div className={s.barValue} style={{ width: `${percent}%` }} />
        </div>
      )}
      <ul className={s.steps}>
        {card.steps?.map((step) => (
          <li key={step.label} className={s.step}>
            <span>{step.label}</span>
            <Badge badge={{ label: step.statusLabel, tone: step.tone }} />
          </li>
        ))}
      </ul>
      {card.notes?.length > 0 && (
        <ul className={s.notes}>
          {card.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      {card.links?.length > 0 && (
        <div className={s.linksRow}>
          {card.links.map((link) => (
            <CardLink key={link.href} link={link} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </section>
  );
}

export function LinksCard({ card, onNavigate }) {
  return (
    <section className={s.card}>
      {card.title && <h4 className={s.cardTitle}>{card.title}</h4>}
      <div className={s.actions}>
        {card.items?.map((link) => (
          <CardLink key={link.href} link={link} onNavigate={onNavigate} />
        ))}
      </div>
    </section>
  );
}

export function EmergencyCard({ card }) {
  return (
    <section className={cn(s.card, s.emergency)} role="alert">
      <h4 className={s.emergencyTitle}>
        <AlertTriangle aria-hidden="true" size={18} />
        {card.title}
      </h4>
      <a href={`tel:${card.tel}`} className={cn(s.primary, s.call)}>
        <Phone aria-hidden="true" size={16} />
        {card.label}
      </a>
    </section>
  );
}
