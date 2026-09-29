// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// Saves a jsPDF document in a way the current browser can keep. doc.save()
// fails in iPhone wallet browsers (they navigate to the blob URL and show a
// black screen), so phones use the share sheet instead. The share sheet
// needs a recent tap, which is why Cart.jsx builds the PDF in advance.
//
// Resolves to:
//   "shared"    the share sheet took the file
//   "saved"     a normal download started
//   "cancelled" the share sheet was closed without saving
//   "retry"     the tap was too long ago; tapping again works
import { isMobileBrowser } from "../walletProviders";

export async function savePdf(
  doc,
  filename,
  { mobile = isMobileBrowser() } = {},
) {
  if (
    mobile &&
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function"
  ) {
    const file = new File([doc.output("blob")], filename, {
      type: "application/pdf",
    });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        return "shared";
      } catch (err) {
        if (err?.name === "AbortError") return "cancelled";
        if (err?.name === "NotAllowedError") return "retry";
        // Anything else: fall back to the ordinary download below.
      }
    }
  }
  doc.save(filename);
  return "saved";
}
