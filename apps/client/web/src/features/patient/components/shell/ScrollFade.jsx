"use client";

import { useEffect } from "react";

/**
 * Marks whatever is scrolling (the page or the sidebar) with data-pt-scrolling for about a second, so the CSS can
 * fade its scrollbar in while it moves and out when it is idle. Renders nothing.
 */
export function ScrollFade() {
  useEffect(() => {
    const timers = new WeakMap();
    const onScroll = (event) => {
      const target =
        event.target === document ? document.documentElement : event.target;
      if (!(target instanceof Element)) return;
      target.setAttribute("data-pt-scrolling", "");
      window.clearTimeout(timers.get(target));
      timers.set(
        target,
        window.setTimeout(
          () => target.removeAttribute("data-pt-scrolling"),
          900,
        ),
      );
    };
    document.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () =>
      document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);
  return null;
}
