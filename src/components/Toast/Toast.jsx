// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useToasts, hideToast } from "../../lib/toastStore";
import "./Toast.scss";

// Same minimal line-icon style used across the app's own SVGs (see
// ProductForm.jsx) — no icon library needed for three glyphs.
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

// Single app-wide toast stack, mounted once in App.jsx's Layout —
// replaces the four separate react-toastify <ToastContainer>s that used
// to be scattered across Contact.jsx, Cart.jsx, Product.jsx and
// ReportModal.jsx (each with its own containerId, all styled identically
// via app.scss's old .Toastify__toast overrides). One store (toastStore.js),
// one stack, one place to style.
function Toast() {
  const toasts = useToasts();
  if (toasts.length === 0) return null;

  return (
    <div className="toastStack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.type}`}>
          <span className="toast__icon" aria-hidden="true">
            {ICONS[t.type] || ICONS.success}
          </span>
          <span className="toast__message">{t.message}</span>
          <button
            type="button"
            className="toast__close"
            onClick={() => hideToast(t.id)}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

export default Toast;
