'use client';

import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import { Actions, CardLink, Meta } from './Shared';
import s from './Cards.styles';

export function ProvidersCard({ card, busy, onPrompt, onNavigate }) {
  const t = useTranslations('assistant.cards');
  return (
    <section className={s.card}>
      {card.title && <h4 className={s.cardTitle}>{card.title}</h4>}
      <ul className={s.items}>
        {card.items.map((p) => (
          <li key={p.id} className={s.item}>
            <div className={s.itemHead}>
              <ProviderAvatar name={p.name} photoUrl={p.photoUrl} size={44} />
              <div className={s.itemBody}>
                <p className={s.itemTitle}>{p.name}</p>
                {p.role && <p className={s.itemSubtitle}>{p.role}</p>}
                <Meta
                  items={[
                    p.rating ? (
                      <span key="r" className={s.metaItem}>
                        <Star aria-hidden="true" size={13} className={s.star} fill="currentColor" />
                        {t('rating', { rating: p.rating, count: p.ratingCount })}
                      </span>
                    ) : (
                      t('new')
                    ),
                    p.years ? t('years', { count: p.years }) : null,
                    p.place || null,
                    Number.isFinite(p.distanceKm) ? t('distance', { km: p.distanceKm }) : null,
                    p.available === false ? t('unavailable') : null,
                  ]}
                />
              </div>
            </div>
            <div className={s.actions}>
              <Actions actions={p.actions} busy={busy} onPrompt={onPrompt} onNavigate={onNavigate} />
              <CardLink link={{ href: p.href, label: t('profile') }} onNavigate={onNavigate} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
