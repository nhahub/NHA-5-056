'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import s from './Cards.styles';

/** An app page link from a card (paths have no locale prefix; Link adds it). */
export function CardLink({ link, onNavigate, className = s.linkButton, children }) {
  if (!link?.href || !link.href.startsWith('/')) return null;
  return (
    <Link href={link.href} className={className} onClick={onNavigate}>
      {children ?? link.label}
    </Link>
  );
}

/** "See all ›" under a card. */
export function FooterLink({ link, onNavigate }) {
  if (!link?.href) return null;
  return (
    <CardLink link={link} onNavigate={onNavigate} className={s.footerLink}>
      {link.label}
      <ChevronRight aria-hidden="true" size={14} className="rtl:hidden" />
      <ChevronLeft aria-hidden="true" size={14} className="ltr:hidden" />
    </CardLink>
  );
}

export function Badge({ badge }) {
  if (!badge?.label) return null;
  return <span className={cn(s.badge, s[`tone-${badge.tone || 'neutral'}`])}>{badge.label}</span>;
}

/** Buttons under an item: a prompt is sent as the user's next message, an href opens a page. */
export function Actions({ actions, busy, onPrompt, onNavigate }) {
  if (!actions?.length) return null;
  return (
    <div className={s.actions}>
      {actions.map((action) =>
        action.href ? (
          <CardLink key={action.href} link={action} onNavigate={onNavigate} />
        ) : (
          <button key={action.prompt} type="button" className={s.action} disabled={busy} onClick={() => onPrompt(action.prompt)}>
            {action.label}
          </button>
        )
      )}
    </div>
  );
}

export function Meta({ items }) {
  const list = (items || []).filter(Boolean);
  if (!list.length) return null;
  return (
    <ul className={s.meta}>
      {list.map((item, i) => (
        <li key={i} className={s.metaItem}>
          {item}
        </li>
      ))}
    </ul>
  );
}
