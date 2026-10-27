import React, { useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import { CircularProgress } from "@mui/material";
import { useServerWaking } from "../../lib/serverWaking";
import "./ServerWakingNotice.scss";

// Delay before showing, so a single quick retry doesn't flash the notice.
const SHOW_AFTER_MS = 1500;
const RETRY_AFTER_MS = 60_000;

// Shown while requests are waiting for a sleeping server to boot.
export default function ServerWakingNotice() {
  const { t } = useTranslation();
  const waking = useServerWaking();
  const [visible, setVisible] = useState(false);
  const [offerRetry, setOfferRetry] = useState(false);

  useEffect(() => {
    if (!waking) {
      setVisible(false);
      setOfferRetry(false);
      return undefined;
    }
    const timer = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    const retryTimer = setTimeout(() => setOfferRetry(true), RETRY_AFTER_MS);
    return () => {
      clearTimeout(timer);
      clearTimeout(retryTimer);
    };
  }, [waking]);

  if (!visible) return null;
  return (
    <div className="serverWakingNotice" role="status" aria-live="polite">
      <CircularProgress size={16} color="inherit" thickness={5} />
      <span>
        {t(offerRetry ? "errors.serverWakingLong" : "errors.serverWaking")}
      </span>
      {offerRetry && (
        <button type="button" onClick={() => window.location.reload()}>
          {t("errors.retryLoading")}
        </button>
      )}
    </div>
  );
}
