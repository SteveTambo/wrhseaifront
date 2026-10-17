import { useSyncExternalStore } from "react";

// Tiny toast queue. A module-level array exposed through
// useSyncExternalStore; no provider or Redux needed.
export type ToastType = "success" | "error" | "info";

interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}

let toasts: ToastMessage[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emitChange(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ToastMessage[] {
  return toasts;
}

export function showToast(
  message: unknown,
  type: ToastType = "success",
  duration = 3500,
): number {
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

export function hideToast(id: number): void {
  // Already gone (its timer fired after a manual dismiss): nothing changed.
  if (!toasts.some((t) => t.id === id)) return;
  toasts = toasts.filter((t) => t.id !== id);
  emitChange();
}

const EMPTY_TOASTS: ToastMessage[] = [];
function getServerSnapshot(): ToastMessage[] {
  return EMPTY_TOASTS;
}

export function useToasts(): ToastMessage[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
