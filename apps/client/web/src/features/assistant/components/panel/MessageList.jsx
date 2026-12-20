'use client';

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { useStickToBottom } from '../../hooks/useStickToBottom';
import { EmptyState } from './EmptyState';
import { MessageBubble } from './MessageBubble';
import { QuickReplies } from './QuickReplies';
import s from './Panel.styles';

export function MessageList({ messages, actions, status, loading, suggestions, role, firstName, fileKinds = [], onPrompt, onConfirm, onCancel, onNavigate }) {
  const t = useTranslations('assistant');
  const lastUserId = useMemo(() => messages.findLast((m) => m.role === 'user')?.id, [messages]);
  const busy = status === 'thinking' || status === 'streaming';
  const { ref, onScroll, atBottom, scrollToBottom } = useStickToBottom(messages, lastUserId, busy ? lastUserId : null);
  const empty = messages.length === 0;

  return (
    <div className={s.wrap}>
      <div ref={ref} className={s.scroller} onScroll={onScroll}>
        {empty ? (
          !loading && (
            <>
              <EmptyState role={role} firstName={firstName} fileKinds={fileKinds} />
              <QuickReplies items={suggestions} onPick={onPrompt} disabled={busy} />
            </>
          )
        ) : (
          <ol className={s.list} role="log" aria-live="polite" aria-busy={busy}>
            {messages.map((m) => (
              <MessageBubble
                key={m.id}
                message={m}
                actions={actions}
                busy={busy}
                onPrompt={onPrompt}
                onConfirm={onConfirm}
                onCancel={onCancel}
                onNavigate={onNavigate}
              />
            ))}
          </ol>
        )}
      </div>
      {!atBottom && !empty && (
        <button type="button" className={s.jump} onClick={scrollToBottom} aria-label={t('scrollToLatest')}>
          <ChevronDown aria-hidden="true" size={20} />
        </button>
      )}
    </div>
  );
}
