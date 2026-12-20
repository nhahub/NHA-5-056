'use client';

import { FooterLink } from './Shared';
import s from './Cards.styles';

/** Free visit times: tapping a time asks the assistant to prepare that booking. */
export function SlotsCard({ card, busy, onPrompt, onNavigate }) {
  return (
    <section className={s.card}>
      {card.title && <h4 className={s.cardTitle}>{card.title}</h4>}
      {card.subtitle && <p className={s.subtitle}>{card.subtitle}</p>}
      {card.days.map((day) => (
        <div key={day.label} className={s.day}>
          <p className={s.dayLabel}>{day.label}</p>
          <ul className={s.times}>
            {day.times.map((slot) => (
              <li key={slot.label}>
                <button type="button" className={s.time} disabled={busy} onClick={() => onPrompt(slot.prompt)}>
                  {slot.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <FooterLink link={card.link} onNavigate={onNavigate} />
    </section>
  );
}
