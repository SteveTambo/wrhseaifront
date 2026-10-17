import type { Dispatch, SetStateAction } from "react";
import { showToast } from "../../lib/toastStore";

export default function reportProductFormFailure(
  message: string,
  fieldId: string | undefined,
  setError: Dispatch<SetStateAction<string>>,
) {
  setError(message);
  showToast(message, "error", 5000);
  if (fieldId) {
    document
      .getElementById(fieldId)
      ?.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }
}
