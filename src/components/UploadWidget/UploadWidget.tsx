import { useEffect, useRef, useState } from "react";
import "./UploadWidget.scss";
import {
  CLOUDINARY_UPLOAD_WIDGET_SCRIPT,
  prepareAuthorizedScript,
} from "../../lib/scriptIntegrity";

type CloudinaryUploadResult = {
  event: string;
  info?: { secure_url?: string };
};
type CloudinaryUploadWidget = { destroy: () => void; open: () => void };
type CloudinaryApi = {
  createUploadWidget: (
    config: Record<string, unknown>,
    callback: (error: unknown, result?: CloudinaryUploadResult) => void,
  ) => CloudinaryUploadWidget;
};

declare global {
  interface Window {
    cloudinary?: CloudinaryApi;
  }
}

// Unsigned Cloudinary upload widget, so no upload credential reaches the
// browser. Images are stored as plain URLs.
//
// onUpload(url): called once per successful upload with the secure_url.
// onUploadStateChange(isUploading): on at "upload-added", off at
//   "success", "close", or unmount mid-upload, so it can't get stuck on.
// hasUrlFallback: the caller also shows a URL field, so the timeout
//   message can suggest pasting one.
function UploadWidget({
  uwConfig,
  onUpload,
  onUploadStateChange,
  hasUrlFallback = true,
}: {
  uwConfig: Record<string, unknown>;
  onUpload: (url: string) => void;
  onUploadStateChange?: (isUploading: boolean) => void;
  hasUrlFallback?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  // The script load has no timeout (ad blockers often drop it silently).
  // Give up after 20s and suggest the URL field; slow connections can still
  // finish before then.
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  // Bumped by "try again" to rerun both effects.
  const [retryCount, setRetryCount] = useState(0);
  const widgetRef = useRef<CloudinaryUploadWidget | null>(null);
  const uploadingRef = useRef(false);

  useEffect(() => {
    if (loaded) return;
    setLoadTimedOut(false);
    const timeoutId = setTimeout(() => setLoadTimedOut(true), 20000);
    return () => clearTimeout(timeoutId);
  }, [loaded, retryCount]);

  useEffect(() => {
    if (loaded) return;

    // Check window.cloudinary, not whether the script tag exists. Under
    // StrictMode the second effect run found the first run's tag still loading
    // and created the widget too early.
    if (window.cloudinary) {
      setLoaded(true);
      return;
    }

    // A failed script tag won't refetch, so replace it.
    if (retryCount > 0) {
      document.getElementById("cloudinary-upload-widget-script")?.remove();
    }

    // Listen for script errors so a blocked request is logged.
    const existing = document.getElementById("cloudinary-upload-widget-script");
    if (existing) {
      const onLoad = () => setLoaded(true);
      const onError = () =>
        console.error(
          "[UploadWidget] Cloudinary widget script failed to load (existing <script> tag). " +
            "Likely an ad-blocker/privacy extension blocking upload-widget.cloudinary.com.",
        );
      existing.addEventListener("load", onLoad);
      existing.addEventListener("error", onError);
      return () => {
        existing.removeEventListener("load", onLoad);
        existing.removeEventListener("error", onError);
      };
    }

    const script = document.createElement("script");
    script.setAttribute("async", "");
    script.setAttribute("id", "cloudinary-upload-widget-script");
    prepareAuthorizedScript(script, CLOUDINARY_UPLOAD_WIDGET_SCRIPT);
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

    const cloudinary = window.cloudinary;
    if (!cloudinary) return;
    widgetRef.current = cloudinary.createUploadWidget(
      uwConfig,
      (error, result) => {
        if (error) {
          console.error(error);
          return;
        }
        if (result?.event === "upload-added") {
          uploadingRef.current = true;
          onUploadStateChange?.(true);
        } else if (result?.event === "success") {
          // Off before onUpload: the caller may unmount this widget in
          // response (ProductForm hides it at two photos), and then "close"
          // never arrives, leaving the form's submit disabled.
          uploadingRef.current = false;
          onUploadStateChange?.(false);
          if (typeof result.info?.secure_url === "string") {
            onUpload(result.info.secure_url);
          }
        } else if (result?.event === "close") {
          uploadingRef.current = false;
          onUploadStateChange?.(false);
        }
      },
    );

    return () => {
      widgetRef.current?.destroy();
      widgetRef.current = null;
      // Unmounted mid-upload: nothing else will report the end.
      if (uploadingRef.current) {
        uploadingRef.current = false;
        onUploadStateChange?.(false);
      }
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
