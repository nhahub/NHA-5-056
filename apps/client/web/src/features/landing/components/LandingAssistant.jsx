'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CalendarCheck2, MessageSquareText, Mic, UserRoundSearch } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { AUTH_ROUTES } from '@/features/auth/constants';
import { Mascot } from '@/features/assistant/components/mascot/Mascot';
import { ASSISTANT_TONE } from '@/features/assistant/theme';
import '@/features/assistant/components/tones.css';
import { SectionHeader } from './SectionHeader';

const ICONS = [MessageSquareText, UserRoundSearch, CalendarCheck2, Mic];
// The assistant lives in the patient's dashboard: after signing in, it opens by itself (AssistantWidget reads ?assistant=open)
const TRY_HREF = { pathname: AUTH_ROUTES.login, query: { returnTo: '/patient/dashboard?assistant=open' } };

/** Jo, the assistant: what it does, with the animated mascot and a short sample conversation. */
export function LandingAssistant() {
  const t = useTranslations('landing.assistant');
  const root = useRef(null);
  const [seen, setSeen] = useState(null);
  const [hovered, setHovered] = useState(false);
  const [wave, setWave] = useState(0);

  useEffect(() => {
    const node = root.current;
    if (!node || !('IntersectionObserver' in window)) return undefined;
    let timer = null;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setSeen(true);
        setWave((n) => n + 1);
        // A friendly wave now and then while the section is on screen
        if (!timer && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => setWave((n) => n + 1), 7000);
      } else {
        setSeen((value) => (value === null ? false : value));
        clearInterval(timer);
        timer = null;
      }
    }, { threshold: 0.35 });
    observer.observe(node);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, []);

  const items = t.raw('items');
  const chat = t.raw('chat');

  return (
    <section ref={root} id="assistant" data-seen={seen === null ? undefined : String(seen)} className="tg-ai py-16 md:py-24" aria-labelledby="assistant-title">
      <div className="tg-container tg-ai-grid">
        <div className="min-w-0">
          <SectionHeader titleId="assistant-title" eyebrow={t('eyebrow')} title={t('title')} description={t('description')} className="!mb-0" />
          <ul className="tg-ai-list">
            {items.map((item, index) => {
              const Icon = ICONS[index] || MessageSquareText;
              return (
                <li key={item.title}>
                  <span className="tg-ai-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.7} /></span>
                  <div className="min-w-0">
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="tg-ai-cta">
            <Link href={TRY_HREF} className="tg-button tg-button-primary">{t('cta')}</Link>
            <span className="tg-ai-note">{t('note')}</span>
          </div>
        </div>

        <div className="tg-ai-stage" onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}>
          <span className="tg-ai-glow" aria-hidden="true" />
          <span className="tg-ai-ring" aria-hidden="true" />
          <span className="tg-ai-ring tg-ai-ring-2" aria-hidden="true" />
          <div className="tg-ai-mascot asst-widget-root" data-tone={ASSISTANT_TONE} style={{ '--asst-mascot-w': '100%', '--asst-mascot-h': '100%' }}>
            <Mascot mood={hovered ? 'happy' : 'idle'} hovered={hovered} pressed={false} waveSignal={wave} />
          </div>
          {chat.map((line, index) => (
            <p key={line.text} className={`tg-ai-bubble tg-ai-bubble-${index + 1}`} data-from={line.from} dir="auto">{line.text}</p>
          ))}
        </div>
      </div>
    </section>
  );
}
