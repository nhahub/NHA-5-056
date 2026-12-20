'use client';

import { useTranslations } from 'next-intl';
import { Actions, CardLink, Meta } from './Shared';
import s from './Cards.styles';

export function ServicesCard({ card, busy, onPrompt, onNavigate }) {
  const t = useTranslations('assistant.cards');
  return (
    <section className={s.card}>
      {card.title && <h4 className={s.cardTitle}>{card.title}</h4>}
      <ul className={s.items}>
        {card.items.map((item) => (
          <li key={item.id} className={s.item}>
            <div className={s.itemBody}>
              <p className={s.itemTitle}>{item.title}</p>
              {item.subtitle && <p className={s.itemSubtitle}>{item.subtitle}</p>}
              <Meta items={item.meta} />
            </div>
            <div className={s.actions}>
              <Actions actions={item.action ? [item.action] : []} busy={busy} onPrompt={onPrompt} onNavigate={onNavigate} />
              <CardLink link={{ href: item.href, label: t('details') }} onNavigate={onNavigate} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
