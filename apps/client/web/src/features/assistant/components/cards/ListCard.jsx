'use client';

import { Link } from '@/i18n/navigation';
import { Actions, Badge, FooterLink, Meta } from './Shared';
import s from './Cards.styles';

/** Bookings, visits, requests, offers, services to apply for: one row each, with a status badge. */
export function ListCard({ card, busy, onPrompt, onNavigate }) {
  return (
    <section className={s.card}>
      {card.title && <h4 className={s.cardTitle}>{card.title}</h4>}
      <ul className={s.items}>
        {card.items.map((item) => (
          <li key={item.id} className={s.item}>
            <div className={s.itemHead}>
              <div className={s.itemBody}>
                <p className={s.itemTitle}>
                  {item.href ? (
                    <Link href={item.href} onClick={onNavigate} className="hover:underline">
                      {item.title}
                    </Link>
                  ) : (
                    item.title
                  )}
                </p>
                {item.subtitle && <p className={s.itemSubtitle}>{item.subtitle}</p>}
                <Meta items={item.meta} />
              </div>
              <Badge badge={item.badge} />
            </div>
            <Actions actions={item.actions} busy={busy} onPrompt={onPrompt} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>
      <FooterLink link={card.link} onNavigate={onNavigate} />
    </section>
  );
}
