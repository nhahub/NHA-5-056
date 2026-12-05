"use client";

import { NotificationLive } from '@/features/notifications/components/NotificationLive';
import { ChatLive } from '@/features/chat/components/ChatLive';
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef } from "react";
import { tokens } from "@/components/ui/tokens";
import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import "../../styles/patient-glass.css";
import { MobileTopBar } from "./MobileTopBar";
import { PatientSidebar } from "./PatientSidebar";
import { ScrollFade } from "./ScrollFade";
import { usePauseOnScroll } from "../../hooks/usePauseOnScroll";
import { useSmoothWheel } from "../../hooks/useSmoothWheel";
import { PatientLocaleProvider } from "./PatientLocaleProvider";
import { PatientSessionProvider } from "./session-context";

/**
 * A theme or language switch sets data-pt-calm on <html> so the page's rise-in does not replay under the fade.
 * That flag used to stay for the whole session, so no page ever rose in again. It is cleared when the patient
 * goes to another page (new screen, new rise-in). Removing it on the same page would replay the rise-in, so not there.
 */
function CalmReset() {
  const pathname = usePathname();
  // The language switch changes the locale part of the address in place; only the page itself counts.
  const page = (pathname || "").replace(/^\/(en|ar)(?=\/|$)/, "");
  const last = useRef(page);
  useLayoutEffect(() => {
    if (last.current !== page) {
      last.current = page;
      document.documentElement.removeAttribute("data-pt-calm");
    }
  }, [page]);
  return null;
}

/**
 * App frame for /patient/*: floating sidebar (desktop), top bar + bottom tabs (phones), one <main>.
 *
 * PatientLocaleProvider is rendered here — inside this Client Component — rather than in the Server
 * Component layout. This guarantees that LocaleSwitchContext is available to every consumer in the
 * tree, including components passed via {children} from the server (e.g. DashboardHeader →
 * PatientAccountMenu, PatientQuickToggles → LanguageSwitch). PatientShellContent owns all translation hooks, so they run beneath the provider.
 * The sidebar, top bar, and page content inherit the same active client locale.
 */
export function PatientShell({ user, initialLocale, bundles, children }) {
  useSmoothWheel();
  usePauseOnScroll();
  return (
    <PatientLocaleProvider initialLocale={initialLocale} bundles={bundles}>
      <PatientShellContent user={user}>{children}</PatientShellContent>
    </PatientLocaleProvider>
  );
}

// Hooks must execute below the provider, not in the component that returns it.
function PatientShellContent({ user, children }) {
  const t = useTranslations("patient.nav");
  return (
    <PatientSessionProvider user={user}>
      <ChatLive>
      <NotificationLive/>
      <div className="patient-area">
        <ScrollFade />
        <CalmReset />
        <a
          href="#main"
          className={cn(
            "sr-only z-50 rounded-lg px-4 py-2 text-sm font-semibold focus:not-sr-only focus:fixed focus:start-4 focus:top-4",
            tokens.inkButton,
          )}
        >
          {t("skip")}
        </a>
        <div className="flex min-h-dvh">
          <PatientSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <MobileTopBar />
            <main
              id="main"
              tabIndex={-1}
              className="mx-auto w-full max-w-[1920px] flex-1 px-4 pt-4 pb-6 outline-none lg:pt-4 lg:pb-4"
            >
              {children}
            </main>
          </div>
        </div>
      </div>
    </ChatLive>
    </PatientSessionProvider>
  );
}
