import React, { useCallback, useEffect, useRef, useState } from "react";
import useBackButton from "../../hooks/useBackButton";
import useFocusTrap from "../../hooks/useFocusTrap";
import "./TicketScanner.scss";

// Camera QR scanning for the door.
//
// Two decoders, because one is not enough in practice. BarcodeDetector is
// the platform's own, hardware-accelerated and free of bundle cost, but it
// is Chromium-only: on iOS EVERY browser is Safari's engine, so an iPhone
// at the door has no BarcodeDetector at all. This first shipped detecting
// that API and hiding the Scan button without it, which meant the button
// simply never appeared on an iPhone — the scanner "didn't work" with
// nothing on screen to say why.
//
// So jsQR is the fallback, and it is imported dynamically: ~13KB gzipped
// that only downloads when someone without BarcodeDetector actually opens
// the scanner. Buyers, and merchants on Android, never fetch it.
export function isScanSupported() {
  // No BarcodeDetector check here any more. getUserMedia is the real
  // requirement — a secure context with a camera — and jsQR covers the
  // decoding everywhere else. Note this is false on plain http:// over a
  // LAN address, which is why testing from a phone against the dev server
  // shows no button: localhost and https are secure contexts, 192.168.x.x
  // is not.
  return (
    typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia
  );
}

function hasNativeDetector() {
  return typeof window !== "undefined" && "BarcodeDetector" in window;
}

// Poll rather than rAF: a door only needs a few reads a second, and rAF
// would run the decoder 60x/s, heating the phone and flattening the battery
// of the one device the door depends on.
const SCAN_INTERVAL_MS = 250;

const TicketScanner = ({ open, onDetected, onClose }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  // Guards against a second detection firing while the parent is still
  // acting on the first — the loop keeps running until cleanup lands.
  const doneRef = useRef(false);
  // Guards against a DIFFERENT race: setInterval doesn't wait for a
  // previous async tick to finish, so if decode() ever takes longer
  // than SCAN_INTERVAL_MS (plausible on the jsQR/iOS fallback path on
  // slower hardware), a second tick could start — and see
  // doneRef.current still false, since that only flips AFTER a decode
  // resolves — while the first tick's decode() is still in flight. Both
  // could then resolve with the same QR still in frame and both call
  // onDetected(), firing two redeem requests for one physical scan.
  // Server-side that's handled correctly (one 200, one 409), but
  // whichever response resolves last wins the single result banner —
  // if the 409 (loser) resolves after the 200 (winner), the merchant
  // sees "Already used" for a ticket their own scan just admitted. Set
  // synchronously before any await, so the very next tick's check
  // reliably sees it.
  const decodingRef = useRef(false);
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const [error, setError] = useState(null);

  useBackButton(open, onClose);
  useFocusTrap(dialogRef, open);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement;
    dialogRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  // Releasing the camera matters more than usual here: a stream left open
  // keeps the phone's camera light on and locks the device out of any other
  // scanning app until the tab is closed.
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
          // iOS needs the play() promise awaited before readyState climbs,
          // and rejects it silently if the element isn't muted+playsInline.
          await videoRef.current.play().catch(() => {});
        }

        // Pick a decoder once, not per frame.
        let decode;
        if (hasNativeDetector()) {
          // eslint-disable-next-line no-undef
          const detector = new BarcodeDetector({ formats: ["qr_code"] });
          decode = async (video) => {
            const codes = await detector.detect(video);
            return codes?.[0]?.rawValue || null;
          };
        } else {
          const { default: jsQR } = await import("jsqr");
          if (cancelled) return;
          decode = async (video) => {
            const canvas = canvasRef.current;
            if (!canvas) return null;
            const w = video.videoWidth;
            const h = video.videoHeight;
            if (!w || !h) return null;
            // Match the canvas to the frame so the pixel data jsQR reads is
            // the full resolution the camera gave us; downscaling here is
            // what makes a small or slightly blurred code stop resolving.
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
            }
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            ctx.drawImage(video, 0, 0, w, h);
            const result = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, {
              inversionAttempts: "dontInvert",
            });
            return result?.data || null;
          };
        }

        if (cancelled) return;

        timerRef.current = setInterval(async () => {
          if (
            doneRef.current ||
            decodingRef.current ||
            !videoRef.current ||
            videoRef.current.readyState < 2
          ) {
            return;
          }
          decodingRef.current = true;
          try {
            const value = await decode(videoRef.current);
            // Re-checked after the await, not just before it — doneRef
            // could have flipped while this decode was in flight if
            // this tick lost the race to an earlier one.
            if (!value || doneRef.current) return;
            doneRef.current = true;
            stopCamera();
            onDetected(value);
          } catch {
            // A single failed frame is normal (motion blur, no focus yet).
            // Swallowed deliberately: surfacing it would flash an error at
            // the door on almost every scan.
          } finally {
            decodingRef.current = false;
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
      <div
        ref={dialogRef}
        className="ticketScanner"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ticketScannerTitle"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ticketScannerHeader">
          <h3 id="ticketScannerTitle">Scan a ticket</h3>
          <button type="button" onClick={onClose} aria-label="Close scanner">
            ×
          </button>
        </div>

        {error ? (
          <p className="ticketScannerError">{error}</p>
        ) : (
          <div className="ticketScannerStage">
            {/* playsInline is what stops iOS taking the video fullscreen and
                hiding the whole dialog behind it. */}
            <video ref={videoRef} muted playsInline />
            {/* Only used by the jsQR path, which needs pixel data. Hidden
                rather than conditionally rendered so the ref is always
                attached by the time the decode loop starts. */}
            <canvas ref={canvasRef} hidden />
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
