import { useEffect, useRef, useState } from "react";
import type {
  Dispatch,
  MutableRefObject,
  PointerEvent,
  SetStateAction,
} from "react";
import { Alert, Button, CircularProgress, Slider } from "@mui/material";
import {
  AD_HEIGHT,
  AD_MIN_CROP_SOURCE_WIDTH,
  AD_WIDTH,
  cropGeometry,
  renderCrop,
  uploadAdPhoto,
  validateSourceFile,
} from "../../../lib/adImage";
import type { CropGeometry } from "../../../lib/adImage";

const FRAME_W = 300;
const FRAME_H = Math.round((FRAME_W * AD_HEIGHT) / AD_WIDTH);

interface PhotoCropperProps {
  file: File | null;
  onDone: (photo: { url: string; preview: string }) => void;
  onCancel: () => void;
}

interface DragStart {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

type CropOffset = { x: number; y: number };

function startCropDrag(
  event: PointerEvent<HTMLDivElement>,
  geometry: CropGeometry | null,
  drag: MutableRefObject<DragStart | null>,
) {
  if (!geometry) return;
  event.currentTarget.setPointerCapture?.(event.pointerId);
  drag.current = {
    x: event.clientX,
    y: event.clientY,
    ox: geometry.ox,
    oy: geometry.oy,
  };
}

function moveCropDrag(
  event: PointerEvent<HTMLDivElement>,
  drag: MutableRefObject<DragStart | null>,
  setOffset: Dispatch<SetStateAction<CropOffset>>,
) {
  if (!drag.current) return;
  setOffset({
    x: drag.current.ox + event.clientX - drag.current.x,
    y: drag.current.oy + event.clientY - drag.current.y,
  });
}

// Pick a photo, move and zoom it inside a frame with the standard proportions,
// then upload exactly that crop. Nothing is uploaded until "Use this crop".
export default function PhotoCropper({
  file,
  onDone,
  onCancel,
}: PhotoCropperProps) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<CropOffset>({ x: 0, y: 0 });
  const [error, setError] = useState<string | null>(() =>
    validateSourceFile(file),
  );
  const [busy, setBusy] = useState(false);
  const drag = useRef<DragStart | null>(null);

  // Read as a data URL, not an object URL: the CSP only allowed blob: images
  // from 2026-10-13, and a browser can keep an older policy cached.
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file || validateSourceFile(file)) return;
    let cancelled = false;
    const reader = new FileReader();
    reader.onload = () => !cancelled && setUrl(String(reader.result));
    reader.onerror = () =>
      !cancelled && setError("That file could not be read. Try another.");
    reader.readAsDataURL(file);
    return () => {
      cancelled = true;
    };
  }, [file]);
  useEffect(() => {
    if (!url) return;
    const img = new Image();
    img.onload = () => setImage(img);
    img.onerror = () => setError("That file could not be opened as an image.");
    img.src = url;
  }, [url]);

  const geometry: CropGeometry | null = image
    ? cropGeometry({
        imgW: image.naturalWidth,
        imgH: image.naturalHeight,
        frameW: FRAME_W,
        frameH: FRAME_H,
        zoom,
        ox: offset.x,
        oy: offset.y,
      })
    : null;
  const tooSmall = geometry && geometry.source.width < AD_MIN_CROP_SOURCE_WIDTH;

  const startDrag = (event: PointerEvent<HTMLDivElement>) =>
    startCropDrag(event, geometry, drag);
  const moveDrag = (event: PointerEvent<HTMLDivElement>) =>
    moveCropDrag(event, drag, setOffset);
  const endDrag = () => {
    drag.current = null;
  };

  const confirm = async () => {
    if (!image || !geometry || tooSmall || busy) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await renderCrop(image, geometry.source);
      const photoUrl = await uploadAdPhoto(blob);
      onDone({ url: photoUrl, preview: photoUrl });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message || "The upload failed. Please try again."
          : "The upload failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adCropper">
      {error && <Alert severity="error">{error}</Alert>}
      {geometry && (
        <>
          <p className="adHint">
            Drag to position the photo, then zoom. The frame is exactly what is
            reviewed and shown.
          </p>
          <div
            className="adCropFrame"
            style={{ width: FRAME_W, height: FRAME_H }}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            data-testid="crop-frame"
          >
            <img
              src={url || undefined}
              alt="Crop preview"
              draggable={false}
              style={{
                width: image!.naturalWidth * geometry.scale,
                height: image!.naturalHeight * geometry.scale,
                transform: `translate(${geometry.ox}px, ${geometry.oy}px)`,
              }}
            />
          </div>
          <Slider
            aria-label="Zoom"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(_, value) => {
              if (typeof value === "number") setZoom(value);
            }}
            sx={{ width: FRAME_W, color: "var(--color-ink)" }}
          />
          {tooSmall && (
            <Alert severity="warning">
              This part of the photo is too small to stay sharp at {AD_WIDTH} px
              wide. Zoom out, or choose a larger original.
            </Alert>
          )}
        </>
      )}
      <div className="adActions">
        <Button onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button
          variant="contained"
          className="adPrimary"
          onClick={confirm}
          disabled={!geometry || tooSmall || busy}
        >
          {busy ? (
            <CircularProgress size={16} color="inherit" />
          ) : (
            "Use this crop"
          )}
        </Button>
      </div>
    </div>
  );
}
