import { useEffect, useRef, useState } from "react";
import "./UploadWidget.scss";

// Same widget/pattern already proven on Cradle's own listing-photo upload
// (cradleaifront's components/uploadWidget/UploadWidget.jsx) — an unsigned
// Cloudinary widget, so no upload credential ever has to reach this
// browser. Product images here are plain URL strings (see
// api::product.product.img's schema comment: "no longer a Strapi media
// upload"), same as Cradle's listing photos, just written to Cloudinary
// under its own preset/folder instead — see VITE_CLOUDINARY_UPLOAD_PRESET.
function UploadWidget({ uwConfig, setState }) {
  const [loaded, setLoaded] = useState(false);
  const widgetRef = useRef(null);

  useEffect(() => {
    if (loaded) return;
    const existing = document.getElementById("cloudinary-upload-widget-script");
    if (existing) {
      setLoaded(true);
      return;
    }
    const script = document.createElement("script");
    script.setAttribute("async", "");
    script.setAttribute("id", "cloudinary-upload-widget-script");
    script.src = "https://upload-widget.cloudinary.com/global/all.js";
    script.addEventListener("load", () => setLoaded(true));
    document.body.appendChild(script);
  }, [loaded]);

  useEffect(() => {
    if (!loaded) return;

    widgetRef.current = window.cloudinary.createUploadWidget(
      uwConfig,
      (error, result) => {
        if (error) {
          console.error(error);
          return;
        }
        if (result?.event === "success") {
          setState((prev) => [...prev, result.info.secure_url]);
        }
      },
    );

    return () => {
      widgetRef.current?.destroy();
      widgetRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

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
