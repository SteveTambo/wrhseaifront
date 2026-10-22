import { showToast } from "./toastStore";

// The Capacitor WebView never shows the browser's "Please fill out this
// field" bubble, so a form relying on native `required` just does nothing
// when submitted incomplete. Forms using these helpers set `noValidate` and
// validate here instead, so every failure is a visible toast.

type Field = [label: string, value: unknown, idOrName: string];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmail = (value: unknown) =>
  EMAIL_RE.test(String(value ?? "").trim());

// Error toast, plus scrolling `target` (an element id or a name attribute)
// into view. Returns false so callers can `return fail(...)`.
export function failValidation(message: string, target?: string): false {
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
export function requireFields(fields: Field[]): boolean {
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
export function requireEmail(fields: Field[], emailIndex: number): boolean {
  if (!requireFields(fields)) return false;
  const [, value, target] = fields[emailIndex];
  if (!isValidEmail(value)) {
    return failValidation("Enter a valid email address.", target);
  }
  return true;
}
