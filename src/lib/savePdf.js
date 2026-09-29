// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// Saves a jsPDF document the way the current browser can actually keep it.
//
// Why not just doc.save(): it clicks a download link pointing at a blob:
// URL. Desktop browsers download that, but a wallet's in-app browser on an
// iPhone (Phantom's, Solflare's) navigates to it instead and shows a black
// screen -- the file isn't kept, and the checkout's success screen, the
// buyer's one chance to save their tickets, is gone. So on a phone the
// file goes to the share sheet instead, which has "Save to Files" and works
// inside in-app browsers.
//
// The share sheet only opens straight after a tap (the browser's
// user-activation rule), which is why Cart.jsx builds the PDF ahead of the
// tap on mobile rather than inside it.
//
// Resolves to what happened:
//   "shared"    the share sheet took the file
//   "saved"     an ordinary download was started
//   "cancelled" the buyer closed the share sheet -- nothing was kept
//   "retry"     the browser refused to share because the tap was too long
//               ago; a second tap works, since the PDF is ready by then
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
