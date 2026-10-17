import { useEffect, useRef } from "react";
import { newsletterDismissed } from "../../api/newsletterApi";

const DELAY_MS = 20_000;
const SESSION_KEY = "wrhse.newsletter.shown";

export function useNewsletterInvitation(
  eligible: boolean,
  setOpen: (open: boolean) => void,
) {
  const shown = useRef(false);

  useEffect(() => {
    if (!eligible || shown.current || newsletterDismissed()) return;
    try {
      if (sessionStorage.getItem(SESSION_KEY)) return;
    } catch {
      // Session storage is optional.
    }

    let remaining = DELAY_MS;
    let started = 0;
    let timer: number | undefined;

    const resume = () => {
      if (document.hidden) return;
      started = Date.now();
      timer = window.setTimeout(show, remaining);
    };

    const show = () => {
      if (newsletterDismissed()) return;
      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) {
        remaining = 1000;
        resume();
        return;
      }
      shown.current = true;
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        // Session storage is optional.
      }
      setOpen(true);
    };

    const handleVisibilityChange = () => {
      window.clearTimeout(timer);
      if (document.hidden) {
        remaining = Math.max(0, remaining - (Date.now() - started));
      } else {
        resume();
      }
    };

    resume();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [eligible, setOpen]);

  return shown;
}
