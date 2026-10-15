import { useEffect, useRef } from "react";
import { pushBackHandler } from "../lib/native";

/**
 * Handles the Android back press while `active`, for anything dismissable
 * on top of the page (cart, wallet picker, menu, modals). The newest
 * registration wins (native.js). No-op in a browser.
 */
export default function useBackButton(active: boolean, onBack: () => void) {
  // Latest callback by ref: re-registering on every new closure would move an
  // older layer back to the top of the handler stack.
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  });
  useEffect(() => {
    if (!active) return undefined;
    return pushBackHandler(() => {
      onBackRef.current();
      return true;
    });
  }, [active]);
}
