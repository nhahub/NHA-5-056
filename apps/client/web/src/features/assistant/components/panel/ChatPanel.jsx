'use client';

import { ImagePlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAssistant, useAssistantStore } from '../../hooks/useAssistantStore';
import { useAttachments } from '../../hooks/useAttachments';
import { ChatHeader } from './ChatHeader';
import { Composer } from './Composer';
import { ErrorBanner } from './ErrorBanner';
import { MessageList } from './MessageList';
import s from './Panel.styles';

/** The chat itself. Loaded on the first open only (its own chunk). The saved conversation is fetched then. */
export default function ChatPanel({ id, titleId, open, role, firstName, fileKinds = [], focusSignal, onClose, onNavigate }) {
  const t = useTranslations('assistant');
  const store = useAssistantStore();
  const messages = useAssistant((state) => state.messages);
  const actions = useAssistant((state) => state.actions);
  const status = useAssistant((state) => state.status);
  const error = useAssistant((state) => state.error);
  const loading = useAssistant((state) => state.loading);
  const busy = status === 'thinking' || status === 'streaming';
  const suggestions = t.raw(`suggestions.${role}`);
  const canPhoto = fileKinds.includes('image');
  const attachments = useAttachments({ enabled: canPhoto });
  const send = useCallback((text, files) => store.send(text, {}, files), [store]);

  // A photo dropped anywhere on the chat joins the message being written
  const [dropping, setDropping] = useState(false);
  const depth = useRef(0);
  const hasFiles = (event) => [...(event.dataTransfer?.types || [])].includes('Files');
  const dropHandlers = canPhoto
    ? {
        onDragEnter: (event) => {
          if (!hasFiles(event)) return;
          event.preventDefault();
          depth.current += 1;
          setDropping(true);
        },
        onDragOver: (event) => {
          if (hasFiles(event)) event.preventDefault();
        },
        onDragLeave: () => {
          depth.current = Math.max(0, depth.current - 1);
          if (!depth.current) setDropping(false);
        },
        onDrop: (event) => {
          if (!hasFiles(event)) return;
          event.preventDefault();
          depth.current = 0;
          setDropping(false);
          attachments.add(event.dataTransfer.files);
        },
      }
    : {};

  useEffect(() => {
    if (open) store.load();
  }, [open, store]);

  return (
    <section id={id} className={s.panel} role="dialog" aria-labelledby={titleId} data-open={open} inert={!open} {...dropHandlers}>
      <ChatHeader titleId={titleId} busy={busy} canReset={messages.length > 0 && !busy} onReset={store.reset} onClose={onClose} />
      <MessageList
        messages={messages}
        actions={actions}
        status={status}
        loading={loading}
        suggestions={Array.isArray(suggestions) ? suggestions : []}
        role={role}
        firstName={firstName}
        fileKinds={fileKinds}
        onPrompt={store.send}
        onConfirm={store.confirm}
        onCancel={store.cancel}
        onNavigate={onNavigate}
      />
      {status === 'error' && error && <ErrorBanner error={error} onRetry={store.retry} />}
      <Composer busy={busy} focusSignal={focusSignal} kinds={fileKinds} attachments={attachments} onSend={send} onStop={store.stop} />
      {dropping && (
        <div className={s.dropZone} aria-hidden="true">
          <ImagePlus size={30} />
          <span>{t('files.drop')}</span>
        </div>
      )}
    </section>
  );
}
