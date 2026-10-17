// Saves a jsPDF document in a way the current browser can keep. doc.save()
// fails in iPhone wallet browsers (they navigate to the blob URL and show a
// black screen), so phones use the share sheet instead. The share sheet
// needs a recent tap, which is why Cart.jsx builds the PDF in advance.
// The Android app's WebView can't save blob downloads at all, so it writes
// the file to the cache and hands it to the native share sheet.
//
// Resolves to:
//   "shared"    the share sheet took the file
//   "saved"     a normal download started
//   "cancelled" the share sheet was closed without saving
//   "retry"     the tap was too long ago; tapping again works
import { Capacitor } from "@capacitor/core";
import { isMobileBrowser } from "../walletProviders";

/** @typedef {import("jspdf").jsPDF} JsPdfDocument */
/** @typedef {"shared"|"saved"|"cancelled"|"retry"} SavePdfResult */

/** @param {unknown} error @returns {string} */
function errorMessage(error) {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message);
  }
  return "";
}

/** @param {unknown} error @returns {string} */
function errorName(error) {
  if (error instanceof Error) return error.name;
  if (typeof error === "object" && error !== null && "name" in error) {
    return String(error.name);
  }
  return "";
}

/**
 * @param {JsPdfDocument} doc
 * @param {string} filename
 * @returns {Promise<SavePdfResult>}
 */
async function shareNativeFile(doc, filename) {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import("@capacitor/filesystem"),
    import("@capacitor/share"),
  ]);
  const dataUri = doc.output("datauristring");
  const { uri } = await Filesystem.writeFile({
    path: filename,
    data: dataUri.slice(dataUri.indexOf(",") + 1),
    directory: Directory.Cache,
  });
  try {
    await Share.share({ title: filename, url: uri });
    return "shared";
  } catch (err) {
    if (/cancel/i.test(errorMessage(err))) return "cancelled";
    throw err;
  }
}

/**
 * @param {JsPdfDocument} doc
 * @param {string} filename
 * @param {{mobile?: boolean, native?: boolean}} [options]
 * @returns {Promise<SavePdfResult>}
 */
export async function savePdf(
  doc,
  filename,
  { mobile = isMobileBrowser(), native = Capacitor.isNativePlatform() } = {},
) {
  if (native) return shareNativeFile(doc, filename);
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
        if (errorName(err) === "AbortError") return "cancelled";
        if (errorName(err) === "NotAllowedError") return "retry";
        // Anything else: fall back to the ordinary download below.
      }
    }
  }
  doc.save(filename);
  return "saved";
}
