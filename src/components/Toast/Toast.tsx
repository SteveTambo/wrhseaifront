import { useToasts, hideToast } from "../../lib/toastStore";
import { useTranslation } from "../../i18n";
import "./Toast.scss";

// Simple inline line icons.
const ICONS = {
  success: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5 10 17.5 19 7" />
    </svg>
  ),
  error: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 8v5M12 16.5v.01" />
      <circle cx="12" cy="12" r="9" />
    </svg>
  ),
  info: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 11v5.5M12 7.5v.01" />
      <circle cx="12" cy="12" r="9" />
    </svg>
  ),
};

// The app's single toast stack, mounted once in Layout (toastStore.js).
function Toast() {
  const { t: translate } = useTranslation();
  const toasts = useToasts();

  // The live region stays mounted while empty: screen readers announce text
  // added to a region that already exists, and often skip one that appears
  // together with its content. Errors are announced at once.
  return (
    <div className="toastStack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast toast--${t.type}`}
          role={t.type === "error" ? "alert" : undefined}
        >
          <span className="toast__icon" aria-hidden="true">
            {ICONS[t.type] || ICONS.success}
          </span>
          <span className="toast__message">{t.message}</span>
          <button
            type="button"
            className="toast__close"
            onClick={() => hideToast(t.id)}
            aria-label={translate("toast.dismiss")}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

export default Toast;
