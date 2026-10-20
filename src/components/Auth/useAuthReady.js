import { useSyncExternalStore } from "react";
import { persistor } from "../../redux/store";

/** @param {() => void} listener */
const subscribe = (listener) =>
  persistor ? persistor.subscribe(listener) : () => {};
const getSnapshot = () => Boolean(persistor?.getState().bootstrapped);
// The server and the hydrating first render both report "not ready", so the
// markup matches; a route mounted later, after the session was restored,
// reads the real value on its first render instead of painting a blank frame.
const getServerSnapshot = () => false;

export default function useAuthReady() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
