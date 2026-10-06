// @ts-nocheck
import { useSyncExternalStore } from "react";

// Tiny toast queue. A module-level array exposed through
// useSyncExternalStore; no provider or Redux needed.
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
  // Already gone (its timer fired after a manual dismiss): nothing changed.
  if (!toasts.some((t) => t.id === id)) return;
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
