// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect } from "react";
import { pushBackHandler } from "../lib/native";

/**
 * Handles the Android back press while `active`, for anything dismissable
 * on top of the page (cart, wallet picker, menu, modals). The newest
 * registration wins (native.js). No-op in a browser.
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
