import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// False on the server and during the browser's hydration render, true from the
// commit after (and on the very first render of a page that was not
// server-rendered, such as a client-side navigation). Anything that exists
// only in the browser (data fetched before React started, browser storage)
// has to wait for this to be true, or the first render no longer matches the
// server's HTML and React throws the whole route away.
export default function useAfterHydration(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
