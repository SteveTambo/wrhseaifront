// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect } from "react";
import { pushBackHandler } from "../lib/native";

/**
 * Claims the Android hardware/gesture back press while `active` is true.
 *
 * Use it from anything that renders on top of the page and can be
 * dismissed — the cart panel, the wallet picker, the mobile menu, a modal.
 * Without it, back navigates away from the whole page while a sheet is
 * open, which reads as the app losing the user's place.
 *
 * Handlers are consulted newest-registered first (see native.js), so a
 * modal opened on top of an already-open panel correctly gets the press.
 * No-op in a browser, where there is no back button to intercept.
 */
export default function useBackButton(active, onBack) {
  useEffect(() => {
    if (!active) return undefined;
    return pushBackHandler(() => {
      onBack();
      return true;
    });
  }, [active, onBack]);
}
