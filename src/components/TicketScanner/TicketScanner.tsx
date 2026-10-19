import { useCallback, useEffect, useRef, useState } from "react";
import i18n, { useTranslation } from "../../i18n";
import SharedDialog from "../SharedDialog/SharedDialog";
import "./TicketScanner.scss";

// Camera QR scanning for the door. BarcodeDetector is used where available
// (Chromium), with jsQR as a fallback for iOS, where every browser is
// WebKit. jsQR (~13KB gzipped) loads only when the fallback is needed.
export function isScanSupported() {
  // A camera in a secure context is all that's required. Note that plain
  // http:// over a LAN IP isn't secure, so the button won't show when
  // testing from a phone against the dev server.
  return (
    typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia
  );
}

function hasNativeDetector() {
  return typeof window !== "undefined" && "BarcodeDetector" in window;
}

// A few reads a second is plenty; rAF would decode 60 times a second and
// drain the battery.
const SCAN_INTERVAL_MS = 250;

interface TicketScannerProps {
  open: boolean;
  onDetected?: (value: string) => void;
  onClose?: () => void;
}

interface NativeBarcodeDetector {
  detect(video: HTMLVideoElement): Promise<Array<{ rawValue?: string }>>;
}

interface WindowWithBarcodeDetector extends Window {
  BarcodeDetector?: new (options: {
    formats: string[];
  }) => NativeBarcodeDetector;
}

type Decoder = (video: HTMLVideoElement) => Promise<string | null>;

const TicketScanner = ({ open, onDetected, onClose }: TicketScannerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Ignore detections after the first while the parent handles it.
  const doneRef = useRef(false);
  // setInterval doesn't wait for an async tick, so a slow decode could
  // overlap the next one and report the same code twice. The losing
  // redeem's 409 could then overwrite the winning 200 in the result banner.
  // Set synchronously before any await.
  const decodingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const { t } = useTranslation();
  // Parents pass plain closures; keeping the latest in a ref stops every
  // parent re-render from restarting the camera.
  const onDetectedRef = useRef(onDetected);
  useEffect(() => {
    onDetectedRef.current = onDetected;
  });

  // An open stream keeps the camera light on and blocks other apps.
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
        // Ask for the back camera by facing mode; device ids vary by handset.
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });

        // The dialog may have closed during the permission prompt.
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          // iOS needs play() awaited, and the video muted and playsInline.
          await videoRef.current.play().catch(() => {});
        }

        // Pick a decoder once, not per frame.
        let decode: Decoder;
        const Detector =
          typeof window === "undefined"
            ? undefined
            : (window as WindowWithBarcodeDetector).BarcodeDetector;
        if (hasNativeDetector() && Detector) {
          const detector = new Detector({ formats: ["qr_code"] });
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
            // Keep full camera resolution; downscaling stops small or blurry codes
            // decoding.
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
            }
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (!ctx) return null;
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
            const video = videoRef.current;
            if (!video) return;
            const value = await decode(video);
            // Check again after the await in case another tick finished first.
            if (!value || doneRef.current) return;
            doneRef.current = true;
            stopCamera();
            onDetectedRef.current?.(value);
          } catch {
            // Individual frames fail all the time (blur, focus); ignore them.
          } finally {
            decodingRef.current = false;
          }
        }, SCAN_INTERVAL_MS);
      } catch (err: unknown) {
        if (cancelled) return;
        const errorName =
          typeof err === "object" && err !== null && "name" in err
            ? err.name
            : undefined;
        setError(
          errorName === "NotAllowedError"
            ? i18n.t("ticketScanner.cameraBlocked")
            : i18n.t("ticketScanner.cameraFailed"),
        );
      }
    })();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, stopCamera]);

  if (!open) return null;

  return (
    <SharedDialog
      open={open}
      onClose={onClose}
      aria-labelledby="ticketScannerTitle"
      slotProps={{ paper: { className: "ticketScanner" } }}
    >
      <div className="ticketScannerHeader">
        <h3 id="ticketScannerTitle">{t("ticketScanner.title")}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("ticketScanner.close")}
        >
          ×
        </button>
      </div>

      {error ? (
        <p className="ticketScannerError">{error}</p>
      ) : (
        <div className="ticketScannerStage">
          {/* playsInline stops iOS going fullscreen over the dialog. */}
          <video ref={videoRef} muted playsInline />
          {/* For jsQR. Always rendered so the ref exists before decoding starts. */}
          <canvas ref={canvasRef} hidden />
          <div className="ticketScannerReticle" aria-hidden="true" />
        </div>
      )}

      <p className="ticketScannerHint">
        {error ? "" : t("ticketScanner.hint")}
      </p>
    </SharedDialog>
  );
};

export default TicketScanner;
