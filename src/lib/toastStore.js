// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useSyncExternalStore } from "react";

// Minimal dependency-free toast queue — no state library needed for
// something this small, and WRHSE's own state convention (Redux) is
// overkill for a fire-and-forget notification queue that nothing else
// in the app needs to read. useSyncExternalStore (built into React 18)
// is what lets a single module-level array double as a store any
// component can subscribe to, without Context or a provider tree.
let toasts = [];
let nextId = 1;
const listeners = new Set();

function emitChange() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return toasts;
}

export function showToast(message, type = "success", duration = 3500) {
  const normalizedMessage = String(message ?? "");
  const duplicate = toasts.find(
    (toast) => toast.message === normalizedMessage && toast.type === type,
  );

  if (duplicate) {
    hideToast(duplicate.id);
  }

  const id = nextId++;
  toasts = [...toasts, { id, message: normalizedMessage, type }];
  emitChange();
  setTimeout(() => hideToast(id), duration);
  return id;
}

export function hideToast(id) {
  toasts = toasts.filter((t) => t.id !== id);
  emitChange();
}

const EMPTY_TOASTS = [];
function getServerSnapshot() {
  return EMPTY_TOASTS;
}

export function useToasts() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
