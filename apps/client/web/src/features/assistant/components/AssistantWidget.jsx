'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { lazy, Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { AssistantStoreProvider, useAssistant, useAssistantStore } from '../hooks/useAssistantStore';
import { useLatest, usePageVisible } from '../hooks/useBrowser';
import { useDraggableDock } from '../hooks/useDraggableDock';
import { useHelpOffers } from '../hooks/useHelpOffers';
import { deriveMood } from '../lib/mood';
import { ASSISTANT_TONE } from '../theme';
import { Mascot } from './mascot/Mascot';
import { TeaserBubble } from './teaser/TeaserBubble';
import s from './AssistantWidget.styles';

// The chat itself is its own chunk, fetched on the first open
const ChatPanel = lazy(() => import('./panel/ChatPanel'));

const PHONE = '(max-width: 560px)';

function Shell({ role, firstName, fileKinds, locale, pathname, offerContextRef }) {
  const t = useTranslations('assistant');
  const store = useAssistantStore();
  const status = useAssistant((state) => state.status);
  const unread = useAssistant((state) => state.unread);
  const panelId = useId();
  const titleId = useId();

  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [offerHovered, setOfferHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focusSignal, setFocusSignal] = useState(0);
  const [waveSignal, setWaveSignal] = useState(0);
  const [wavedFor, setWavedFor] = useState(0);
  const launcher = useRef(null);
  const restoreFocus = useRef(false);
  const rootRef = useRef(null);
  const dockRef = useRef(null);
  const probeRef = useRef(null);
  // The user can drag the mascot anywhere; the spot is remembered per role
  const drag = useDraggableDock({ rootRef, dockRef, probeRef, storageKey: `tabibi-assistant:spot:${role}` });

  const pageVisible = usePageVisible();
  const { offer, dismiss, clear } = useHelpOffers({ role, path: pathname, enabled: !open && pageVisible, paused: hovered || offerHovered });
  const offerText = offer ? t(offer.kind === 'greeting' ? `greeting.${role}` : `proactive.${offer.key}.text`) : null;

  // Every new offer: the mascot waves and hops
  if (offer && offer.n !== wavedFor) {
    setWavedFor(offer.n);
    setWaveSignal((n) => n + 1);
  }

  const mood = deriveMood({ status, teaserVisible: offer !== null, hovered });

  useEffect(() => store.setViewing(open), [open, store]);

  const openChat = useCallback(
    (fromOffer) => {
      if (fromOffer?.kind === 'page') {
        // Continue from the offer: its line and quick replies, and the next message tells the model why it opened
        const chips = t.raw(`proactive.${fromOffer.key}.chips`);
        store.seed(t(`proactive.${fromOffer.key}.text`), Array.isArray(chips) ? chips : []);
        offerContextRef.current = { idleSeconds: fromOffer.idleSeconds };
      }
      clear();
      setOpen(true);
      setHasOpened(true);
      setFocusSignal((n) => n + 1);
    },
    [clear, store, t, offerContextRef]
  );

  // Arriving from the landing page's "Try the assistant" (…?assistant=open): open the chat once, then tidy the address
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const url = new URL(window.location.href);
      if (url.searchParams.get('assistant') !== 'open') return;
      url.searchParams.delete('assistant');
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
      openChat();
    });
    return () => cancelAnimationFrame(frame);
  }, [openChat]);

  const closeChat = useCallback(() => {
    restoreFocus.current = Boolean(document.getElementById(panelId)?.contains(document.activeElement));
    setOpen(false);
  }, [panelId]);

  // Back to the mascot only if focus was inside the panel (never steal focus from the page)
  useLayoutEffect(() => {
    if (!open && restoreFocus.current) {
      restoreFocus.current = false;
      launcher.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeChat();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closeChat]);

  // On a phone the chat covers the page: going to a page from a card closes it
  const onNavigate = useCallback(() => {
    if (window.matchMedia(PHONE).matches) setOpen(false);
  }, []);

  return (
    <div ref={rootRef} className={s.root} data-role={role} data-tone={ASSISTANT_TONE} dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale}>
      <span ref={probeRef} className={s.probe} aria-hidden="true" />
      {hasOpened && (
        <Suspense fallback={null}>
          <ChatPanel
            id={panelId}
            titleId={titleId}
            open={open}
            role={role}
            firstName={firstName}
            fileKinds={fileKinds}
            focusSignal={focusSignal}
            onClose={closeChat}
            onNavigate={onNavigate}
          />
        </Suspense>
      )}
      <div ref={dockRef} className={s.dock} data-corner="end" data-open={open}>
        <TeaserBubble text={offerText} onOpen={() => openChat(offer)} onDismiss={dismiss} onHoverChange={setOfferHovered} />
        <button
          ref={launcher}
          type="button"
          className={s.launcher}
          aria-label={open ? t('close') : t('open')}
          title={open ? undefined : t('dragHint')}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => {
            if (drag.consumeClick()) return;
            if (open) closeChat();
            else openChat();
          }}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => {
            setHovered(false);
            setPressed(false);
          }}
          onPointerDown={(event) => {
            drag.onPointerDown(event);
            setPressed(true);
          }}
          onPointerMove={drag.onPointerMove}
          onPointerUp={(event) => {
            drag.onPointerUp(event);
            setPressed(false);
          }}
          onPointerCancel={(event) => {
            drag.onPointerCancel(event);
            setPressed(false);
          }}
        >
          <span className={cn(s.halo, (offer !== null || status === 'thinking' || status === 'streaming') && s.haloActive)} aria-hidden="true" />
          <Mascot mood={mood} hovered={hovered} pressed={pressed} waveSignal={waveSignal} />
          {unread > 0 && !open && (
            <span className={s.badge} role="status" aria-label={t('unread', { count: unread })}>
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

/**
 * The assistant for the signed-in patient or provider: mascot, help offers and chat. Rendered into <body> so no page
 * layout (transforms, overflow) can clip it. Loaded only on the client, after the page is idle (AssistantLauncher).
 */
export default function AssistantWidget({ role, firstName, fileKinds = [] }) {
  const locale = useLocale();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const latestRef = useLatest({ locale, pathname });
  const offerContextRef = useRef(null);

  const [deps] = useState(() => ({
    getLocale: () => latestRef.current.locale,
    getContext: () => {
      const extra = offerContextRef.current;
      offerContextRef.current = null;
      return { path: latestRef.current.pathname, ...(extra || {}) };
    },
    // A confirmed change (booking, offer, cancellation): the page behind the chat refreshes its data
    onDataChanged: () => queryClient.invalidateQueries(),
  }));

  return createPortal(
    <AssistantStoreProvider deps={deps}>
      <Shell role={role} firstName={firstName} fileKinds={fileKinds} locale={locale} pathname={pathname} offerContextRef={offerContextRef} />
    </AssistantStoreProvider>,
    document.body
  );
}
