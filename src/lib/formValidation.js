import { showToast } from "./toastStore";

// The Capacitor WebView never shows the browser's "Please fill out this
// field" bubble, so a form relying on native `required` just does nothing
// when submitted incomplete. Forms using these helpers set `noValidate` and
// validate here instead, so every failure is a visible toast.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** @param {unknown} value */
export const isValidEmail = (value) =>
  EMAIL_RE.test(String(value ?? "").trim());

// Error toast, plus scrolling `target` (an element id or a name attribute)
// into view. Returns false so callers can `return fail(...)`.
/**
 * @param {string} message
 * @param {string} [target]
 * @returns {false}
 */
export function failValidation(message, target) {
  showToast(message, "error", 5000);
  if (target) {
    const el =
      document.getElementById(target) ??
      document.querySelector(`[name="${target}"]`);
    el?.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }
  return false;
}

// fields: [label, value, idOrName][]. Toasts the blank ones together.
// Returns true when every field has a value.
/**
 * @param {Array<[string, unknown, string]>} fields
 * @returns {boolean}
 */
export function requireFields(fields) {
  const missing = fields.filter(
    ([, value]) => String(value ?? "").trim() === "",
  );
  if (!missing.length) return true;
  return failValidation(
    `Please fill in: ${missing.map(([label]) => label).join(", ")}.`,
    missing[0][2],
  );
}

// requireFields, then an email format check on the field named by `emailIndex`.
/**
 * @param {Array<[string, unknown, string]>} fields
 * @param {number} emailIndex
 * @returns {boolean}
 */
export function requireEmail(fields, emailIndex) {
  if (!requireFields(fields)) return false;
  const [, value, target] = fields[emailIndex];
  if (!isValidEmail(value)) {
    return failValidation("Enter a valid email address.", target);
  }
  return true;
}
