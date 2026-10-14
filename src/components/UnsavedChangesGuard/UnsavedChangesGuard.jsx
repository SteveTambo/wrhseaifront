import { useContext, useEffect, useRef } from "react";
import { UNSAFE_DataRouterContext, useBlocker } from "react-router-dom";
import ConfirmDialog from "../ConfirmDialog/ConfirmDialog";

// In-app navigation to another page. A change of query string alone (a tab,
// a filter) stays on the same form, so it is not a way to lose edits.
/** @param {{ dirtyRef: { current: boolean }, bypassRef?: { current: boolean } }} props */
function BlockLeaving({ dirtyRef, bypassRef }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirtyRef.current &&
      !bypassRef?.current &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  // The app's own dialog rather than the browser's confirm(), which can't be
  // styled and looks like a different site.
  return (
    <ConfirmDialog
      open={blocker.state === "blocked"}
      title="Leave this page?"
      message="You have unsaved changes. If you leave now they will be lost."
      confirmLabel="Leave page"
      cancelLabel="Keep editing"
      onConfirm={() => blocker.proceed?.()}
      onClose={() => blocker.reset?.()}
    />
  );
}

// Warns before unsaved edits are lost: on closing or reloading the tab, and on
// moving to another page inside the app. Render it inside a form page and pass
// whether the form differs from what is saved. Set `bypassRef.current = true`
// just before a deliberate navigation (after a successful save).
/** @param {{ dirty: boolean, bypassRef?: { current: boolean } }} props */
export default function UnsavedChangesGuard({ dirty, bypassRef }) {
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (/** @type {BeforeUnloadEvent} */ event) => {
      if (bypassRef?.current) return;
      event.preventDefault();
      // Some browsers still require a value to show their own prompt.
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, bypassRef]);

  // useBlocker needs a data router with a client history: not the server's
  // static router, and not a plain MemoryRouter in a test.
  const inDataRouter = useContext(UNSAFE_DataRouterContext) != null;
  if (!inDataRouter || typeof window === "undefined") return null;
  return <BlockLeaving dirtyRef={dirtyRef} bypassRef={bypassRef} />;
}
