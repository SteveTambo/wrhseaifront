// Counts GET requests currently waiting for a sleeping server (see
// httpRetry.js), so the UI can say it's waking up rather than looking stuck.
import { useSyncExternalStore } from "react";

let waiting = 0;
const listeners = new Set();

const notify = () => listeners.forEach((listener) => listener());

export function beginServerWaking() {
  waiting += 1;
  notify();
}

export function endServerWaking() {
  waiting = Math.max(0, waiting - 1);
  notify();
}

/** @param {() => void} listener */
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => waiting > 0;
const getServerSnapshot = () => false;

export function useServerWaking() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
