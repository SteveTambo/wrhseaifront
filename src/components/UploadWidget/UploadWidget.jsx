// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect, useRef, useState } from "react";
import "./UploadWidget.scss";

// Same widget/pattern already proven on Cradle's own listing-photo upload
// (cradleaifront's components/uploadWidget/UploadWidget.jsx) — an unsigned
// Cloudinary widget, so no upload credential ever has to reach this
// browser. Product images here are plain URL strings (see
// api::product.product.img's schema comment: "no longer a Strapi media
// upload"), same as Cradle's listing photos, just written to Cloudinary
// under its own preset/folder instead — see VITE_CLOUDINARY_UPLOAD_PRESET.
// onUpload(url) fires with the raw Cloudinary secure_url once per
// successful upload — the caller decides what to do with it (append to
// an array of images, replace a single logo/banner field, etc), rather
// than this component assuming array-shaped state.
//
// onUploadStateChange(isUploading), if given, tracks whether a file is
// actively mid-upload — without it, nothing stopped a caller's submit
// button from being clicked (and the form submitted with no image)
// during the window between picking a file and Cloudinary's success
// callback actually firing. Driven off the widget's own event names:
// "upload-added" (a file was picked and started uploading) flips it on,
// "success" and "close" both flip it off. "close" — which Cloudinary
// fires whenever the widget's modal closes for ANY reason (a completed
// upload, a cancelled one, or an error) — is what makes this safe to
// rely on: it's not just "the happy path also resets this," it's
// guaranteed to eventually fire no matter how the widget session ends.
// hasUrlFallback: true when the caller also renders a plain URL text
// field next to this widget (ImageField does; ProductForm's bare usage
// doesn't) — changes the copy in the timed-out state below so it never
// tells a merchant to "paste a URL above" on a form with no such field
// to paste into.
function UploadWidget({
  uwConfig,
  onUpload,
  onUploadStateChange,
  hasUrlFallback = true,
}) {
  const [loaded, setLoaded] = useState(false);
  // The script fetch itself has no built-in timeout — a slow network, an
  // ad-blocker silently dropping the request, or Cloudinary being briefly
  // unreachable all leave this stuck on "Loading uploader…" forever with
  // no way out. After a generous window, stop waiting and tell the buyer
  // to fall back to the URL field instead of leaving them staring at a
  // spinner-that-never-resolves. 20s (not 10s) — a genuinely slow
  // connection legitimately finishing at, say, 12s should still get to
  // "Upload image" instead of being told to give up.
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  // Bumped by the "try again" link in the timed-out state below — forces
  // both effects to re-run and make a fresh attempt.
  const [retryCount, setRetryCount] = useState(0);
  const widgetRef = useRef(null);

  useEffect(() => {
    if (loaded) return;
    setLoadTimedOut(false);
    const timeoutId = setTimeout(() => setLoadTimedOut(true), 20000);
    return () => clearTimeout(timeoutId);
  }, [loaded, retryCount]);

  useEffect(() => {
    if (loaded) return;

    // window.cloudinary is the actual thing this component needs — a
    // script TAG existing in the DOM doesn't mean the (async) script has
    // finished executing yet. Trusting tag-presence as a loaded-proxy is
    // exactly what broke under React.StrictMode's double-invoked effects
    // (see main.jsx): the second invocation found the first invocation's
    // still-loading tag and immediately called setLoaded(true), so the
    // widget-creation effect below ran window.cloudinary.createUploadWidget
    // before window.cloudinary actually existed.
    if (window.cloudinary) {
      setLoaded(true);
      return;
    }

    // A retry means the PREVIOUS attempt already failed — reusing that
    // same <script> element wouldn't actually re-issue the network
    // request (a script tag whose fetch already errored doesn't retry
    // itself), so drop it and let the block below create a fresh one.
    if (retryCount > 0) {
      document.getElementById("cloudinary-upload-widget-script")?.remove();
    }

    // Neither branch below previously listened for "error" at all — if the
    // request was blocked or failed outright (an ad-blocker/privacy
    // extension silently dropping requests to this exact kind of
    // third-party CDN URL is the single most common cause), this used to
    // fail completely silently: no console trace, nothing to debug from,
    // just "Loading uploader…" forever until the timeout above kicked in.
    const existing = document.getElementById("cloudinary-upload-widget-script");
    if (existing) {
      existing.addEventListener("load", () => setLoaded(true));
      existing.addEventListener("error", () =>
        console.error(
          "[UploadWidget] Cloudinary widget script failed to load (existing <script> tag). " +
            "Likely an ad-blocker/privacy extension blocking upload-widget.cloudinary.com.",
        ),
      );
      return;
    }

    const script = document.createElement("script");
    script.setAttribute("async", "");
    script.setAttribute("id", "cloudinary-upload-widget-script");
    script.src = "https://upload-widget.cloudinary.com/global/all.js";
    script.addEventListener("load", () => setLoaded(true));
    script.addEventListener("error", () =>
      console.error(
        "[UploadWidget] Cloudinary widget script failed to load from " +
          script.src +
          ". Likely an ad-blocker/privacy extension is blocking this request. Check the Network tab " +
          "for a blocked/failed request to upload-widget.cloudinary.com.",
      ),
    );
    document.body.appendChild(script);
  }, [loaded, retryCount]);

  useEffect(() => {
    if (!loaded) return;

    widgetRef.current = window.cloudinary.createUploadWidget(
      uwConfig,
      (error, result) => {
        if (error) {
          console.error(error);
          return;
        }
        if (result?.event === "upload-added") {
          onUploadStateChange?.(true);
        } else if (result?.event === "success") {
          onUpload(result.info.secure_url);
        } else if (result?.event === "close") {
          onUploadStateChange?.(false);
        }
      },
    );

    return () => {
      widgetRef.current?.destroy();
      widgetRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  if (!loaded && loadTimedOut) {
    return (
      <span className="uploadWidgetUnavailable">
        Uploader unavailable. {hasUrlFallback ? "Paste a URL above, or " : ""}
        <button
          type="button"
          className="uploadWidgetRetry"
          onClick={() => setRetryCount((c) => c + 1)}
        >
          try again
        </button>
        .
      </span>
    );
  }

  return (
    <button
      type="button"
      className="uploadWidgetButton"
      onClick={() => widgetRef.current?.open()}
      disabled={!loaded}
    >
      {loaded ? "Upload image" : "Loading uploader…"}
    </button>
  );
}

export default UploadWidget;
