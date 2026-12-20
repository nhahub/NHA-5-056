'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils/cn';
import { CardView } from '../cards/CardView';
import { MessageAttachments } from './MessageAttachments';
import { Orb } from '../ui/Orb';
import { Markdown } from './Markdown';
import { QuickReplies } from './QuickReplies';
import s from './Panel.styles';

/** One message. Memoised: while an answer streams, only the last one re-renders. */
export const MessageBubble = memo(function MessageBubble({ message, actions, busy, onPrompt, onConfirm, onCancel, onNavigate }) {
  if (message.role === 'user') {
    return (
      <li className={cn(s.row, s.user)} data-mid={message.id}>
        <div className={cn(s.bubble, message.attachments?.length > 0 && s.withAttachments)}>
          {message.attachments?.length > 0 && <MessageAttachments items={message.attachments} />}
          {message.text && (
            <p className={s.plain} dir="auto">
              {message.text}
            </p>
          )}
        </div>
      </li>
    );
  }

  const streaming = message.status === 'streaming';
  const hasText = message.text.trim().length > 0;
  return (
    <li className={cn(s.row, s.assistant)} data-mid={message.id}>
      <Orb size={28} spinning={streaming && !hasText} className={s.avatar} />
      <div className={s.assistantColumn}>
        {hasText && (
          <div className={cn(s.bubble, message.status === 'error' && s.failed)} dir="auto">
            <Markdown source={message.text} />
            {streaming && <span className={s.caret} aria-hidden="true" />}
          </div>
        )}
        {message.cards.map((card, i) => (
          <CardView
            key={card.actionId || `${message.id}-${i}`}
            card={card}
            action={card.actionId ? actions[card.actionId] : undefined}
            busy={busy}
            onPrompt={onPrompt}
            onConfirm={onConfirm}
            onCancel={onCancel}
            onNavigate={onNavigate}
          />
        ))}
        {streaming && !hasText && <Working activity={message.activity} />}
        {message.chips?.length > 0 && <QuickReplies items={message.chips} onPick={onPrompt} disabled={busy} align="start" />}
      </div>
    </li>
  );
});

/** From "sent" until the first word: the dots, and what the assistant is doing (searching providers, ...). */
function Working({ activity }) {
  const t = useTranslations('assistant');
  const label = activity && t.has(`activity.${activity}`) ? t(`activity.${activity}`) : t('thinking');
  return (
    <div className={cn(s.bubble, s.typing)} role="status">
      <span className={s.dots} aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className={s.activity}>{label}</span>
    </div>
  );
}
