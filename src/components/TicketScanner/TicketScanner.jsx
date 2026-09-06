import React, { useCallback, useEffect, useRef, useState } from "react";
import useBackButton from "../../hooks/useBackButton";
import "./TicketScanner.scss";

// Camera QR scanning for the door, built on the platform's own
// BarcodeDetector rather than a bundled decoder.
//
// The reason is where this actually runs: the person admitting a queue is
// on an Android phone, either in Chrome or in the app's WebView, and both
// ship BarcodeDetector. Pulling in a JS decoder (jsQR, zxing) would add
// ~200KB to a bundle every buyer downloads so that a handful of merchants
// can scan — and the merchants are precisely the users who already have
// the native API. Anyone without it keeps the typed/pasted input, which
// has always been the fallback for a scan that won't focus anyway.
export function isScanSupported() {
  return (
    typeof window !== "undefined" &&
    "BarcodeDetector" in window &&
    !!navigator.mediaDevices?.getUserMedia
  );
}

// Poll rather than rAF: a door only needs a few reads a second, and rAF
// would run the detector 60x/s, heating the phone and flattening the
// battery of the one device the door depends on.
const SCAN_INTERVAL_MS = 250;

const TicketScanner = ({ open, onDetected, onClose }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  // Guards against a second detection firing while the parent is still
  // acting on the first — the loop keeps running until cleanup lands.
  const doneRef = useRef(false);
  const [error, setError] = useState(null);

  useBackButton(open, onClose);

  // Releasing the camera matters more than usual here: a stream left open
  // keeps the phone's camera light on and locks the device out of any
  // other scanning app until the tab is closed.
  const stopCamera = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;

    doneRef.current = false;
    setError(null);
    let cancelled = false;

    (async () => {
      try {
        // facingMode "environment" rather than a device id: the back camera
        // is the one pointed at a guest's phone, and asking by id would
        // break on every handset with a different enumeration order.
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });

        // The dialog can be dismissed while the permission prompt is still
        // up; without this the stream comes back to an unmounted component
        // and stays open forever.
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        // eslint-disable-next-line no-undef
        const detector = new BarcodeDetector({ formats: ["qr_code"] });

        timerRef.current = setInterval(async () => {
          if (doneRef.current || !videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const value = codes?.[0]?.rawValue;
            if (!value) return;
            doneRef.current = true;
            stopCamera();
            onDetected(value);
          } catch {
            // A single failed frame is normal (motion blur, no focus yet).
            // Swallowed deliberately: surfacing it would flash an error at
            // the door on almost every scan.
          }
        }, SCAN_INTERVAL_MS);
      } catch (err) {
        if (cancelled) return;
        setError(
          err?.name === "NotAllowedError"
            ? "Camera access was blocked. Allow it in your browser settings, or type the code instead."
            : "Couldn't start the camera. Type the code instead.",
        );
      }
    })();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, onDetected, stopCamera]);

  if (!open) return null;

  return (
    <div className="ticketScannerOverlay" onClick={onClose}>
      <div className="ticketScanner" onClick={(e) => e.stopPropagation()}>
        <div className="ticketScannerHeader">
          <h3>Scan a ticket</h3>
          <button type="button" onClick={onClose} aria-label="Close scanner">
            ×
          </button>
        </div>

        {error ? (
          <p className="ticketScannerError">{error}</p>
        ) : (
          <div className="ticketScannerStage">
            {/* playsInline is what stops iOS taking the video fullscreen
                and hiding the whole dialog behind it. */}
            <video ref={videoRef} muted playsInline />
            <div className="ticketScannerReticle" aria-hidden="true" />
          </div>
        )}

        <p className="ticketScannerHint">
          {error ? "" : "Point the camera at the QR on the ticket."}
        </p>
      </div>
    </div>
  );
};

export default TicketScanner;
