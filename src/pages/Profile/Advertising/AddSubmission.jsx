// @ts-nocheck
import { cloudinaryUrl } from "../../../lib/cloudinaryImage";
import React, { useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  TextField,
} from "@mui/material";
import {
  createAdDraft,
  deleteAdDraft,
  submitAdSubmission,
} from "../../../api/advertisingApi";
import { canUploadAdPhotos } from "../../../lib/adImage";
import { monthLabel, nairobiDate } from "../../../lib/adMonths";
import PhotoCropper from "./PhotoCropper";
import AdvertisingPaymentDialog from "./AdvertisingPaymentDialog";

const fail = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

// What a photo must be, shown before anything is paid.
export function Requirements({ config }) {
  const { width, height, formats, maxBytes } = config.image;
  return (
    <ul className="adChecklist">
      <li>
        Submit up to {config.maxPhotos} photos. We select one of them to run on
        the homepage for the month; the others are not used.
      </li>
      <li>
        Colour or black-and-white photography. Bold, vibrant colour is welcome
        and stands out on the homepage.
      </li>
      <li>
        High-quality apparel photography with your brand logo clearly visible.
      </li>
      <li>
        Sharp, well-lit images, with no distracting overlays or watermarks.
      </li>
      <li>
        Keep the apparel and the logo in view when the photo is cropped to the
        homepage.
      </li>
      <li>
        {width} × {height} pixels,{" "}
        {formats.map((f) => f.toUpperCase()).join(", ")}, up to{" "}
        {Math.round(maxBytes / 1024 / 1024)} MB. You can upload a larger
        original and crop it to this size before paying.
      </li>
      <li>
        You have the right to use the photography publicly, including on WRHSE's
        homepage.
      </li>
    </ul>
  );
}

// How the first photo sits in the homepage hero on a wide and a narrow screen.
function Previews({ src }) {
  if (!src) return null;
  return (
    <div className="adPreviews" aria-label="Storefront previews">
      <figure>
        <div className="adPreview adPreview--desktop">
          <img src={src} alt="" />
        </div>
        <figcaption>Desktop</figcaption>
      </figure>
      <figure>
        <div className="adPreview adPreview--mobile">
          <img src={src} alt="" />
        </div>
        <figcaption>Mobile</figcaption>
      </figure>
    </div>
  );
}

export default function AddSubmission({
  config,
  submissions,
  onChanged,
  onSubmitted,
}) {
  const open = config.months;
  const [month, setMonth] = useState(open[0]?.month ?? "");
  const [photos, setPhotos] = useState([]);
  const [agreed, setAgreed] = useState(false);
  const [cropFile, setCropFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [payDraft, setPayDraft] = useState(null);
  const input = useRef(null);

  const forMonth = submissions.find(
    (row) => row.month === month && row.status !== "REJECTED",
  );
  const draft = forMonth?.status === "DRAFT" ? forMonth : null;
  const taken = forMonth && !draft;
  const period = open.find((entry) => entry.month === month);
  const full = photos.length >= config.maxPhotos;

  const chooseFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) setCropFile(file);
  };

  const startPayment = async () => {
    setBusy(true);
    setError(null);
    try {
      const created = await createAdDraft({
        month,
        photoUrls: photos.map((photo) => photo.url),
        termsAccepted: true,
      });
      onChanged();
      setPayDraft(created);
    } catch (caught) {
      setError(
        fail(caught, "Could not save your submission. Please try again."),
      );
    } finally {
      setBusy(false);
    }
  };

  const removeDraft = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAdDraft(draft.id);
      onChanged();
    } catch (caught) {
      setError(fail(caught, "Could not delete the draft."));
    } finally {
      setBusy(false);
    }
  };

  const paid = async (fee) => {
    await submitAdSubmission(payDraft.id, fee);
    onChanged();
  };
  const closePayment = (success) => {
    setPayDraft(null);
    if (success) {
      setPhotos([]);
      setAgreed(false);
      onSubmitted();
    } else {
      onChanged();
    }
  };

  if (!open.length) {
    return (
      <Alert severity="info">
        Submissions are closed for now. They open again next month.
      </Alert>
    );
  }

  return (
    <div className="adAdd">
      <section className="adPanel">
        <h3>Before you submit</h3>
        <Requirements config={config} />
        <p className="adFee">
          <strong>Monthly submission fee: {config.feeUsdc} USDC.</strong>{" "}
          Selection is subject to review. Rejected submissions are
          non-refundable.
        </p>
      </section>

      <TextField
        select
        size="small"
        label="Advertising month"
        value={month}
        onChange={(e) => setMonth(e.target.value)}
        sx={{ maxWidth: 320 }}
      >
        {open.map((entry) => (
          <MenuItem key={entry.month} value={entry.month}>
            {monthLabel(entry.month)}
          </MenuItem>
        ))}
      </TextField>
      {period && (
        <p className="adMeta">
          {new Date(period.startsAt) <= new Date()
            ? "This month is under way: a selected photo goes up as soon as it is approved,"
            : `A selected photo goes up on ${nairobiDate(period.startsAt)},`}{" "}
          and stays until a new photo takes its slot. Submissions close{" "}
          {nairobiDate(new Date(new Date(period.deadline).getTime() - 1))}.
          Africa/Nairobi time.
        </p>
      )}

      {error && <Alert severity="error">{error}</Alert>}

      {taken ? (
        <Alert severity="info">
          You already have a{" "}
          {forMonth.status === "ACCEPTED" ? "accepted" : "submitted"} entry for{" "}
          {monthLabel(month)}. See it under{" "}
          {forMonth.status === "ACCEPTED" ? "Accepted" : "Submitted"}.
        </Alert>
      ) : draft ? (
        <section className="adPanel">
          <h3>Unpaid draft for {monthLabel(month)}</h3>
          <p className="adMeta">
            Your photos are saved. Pay {config.feeUsdc} USDC to send them for
            review.
          </p>
          <div className="adPhotoGrid">
            {draft.photos.map((photo) => (
              <figure key={photo.id} className="adPhotoCard">
                <img src={cloudinaryUrl(photo.url, 400)} alt="" />
              </figure>
            ))}
          </div>
          <div className="adActions">
            <Button onClick={removeDraft} disabled={busy}>
              Delete draft
            </Button>
            <Button
              variant="contained"
              className="adPrimary"
              onClick={() => setPayDraft(draft)}
              disabled={busy}
            >
              Pay {config.feeUsdc} USDC &amp; Submit
            </Button>
          </div>
        </section>
      ) : !canUploadAdPhotos() ? (
        <Alert severity="warning">
          Photo upload is not available right now.
        </Alert>
      ) : (
        <>
          <section className="adPanel">
            <h3>
              Photos ({photos.length}/{config.maxPhotos})
            </h3>
            {cropFile ? (
              <PhotoCropper
                file={cropFile}
                onCancel={() => setCropFile(null)}
                onDone={(photo) => {
                  setPhotos((current) => [...current, photo]);
                  setCropFile(null);
                }}
              />
            ) : (
              <>
                <button
                  type="button"
                  className="adDrop"
                  onClick={() => input.current?.click()}
                  disabled={full}
                >
                  <span>{full ? "Photo limit reached" : "Add a photo"}</span>
                  <small>
                    JPEG, PNG or WebP · you will crop it to {config.image.width}{" "}
                    × {config.image.height}
                  </small>
                </button>
                <input
                  ref={input}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={chooseFile}
                  aria-label="Choose a photo"
                />
              </>
            )}
            {photos.length > 0 && (
              <div className="adPhotoGrid">
                {photos.map((photo, index) => (
                  <figure key={photo.url} className="adPhotoCard">
                    <img
                      src={cloudinaryUrl(photo.preview || photo.url, 400)}
                      alt={`Selected ${index + 1} of ${photos.length}`}
                    />
                    <figcaption>
                      <button
                        type="button"
                        className="adLink"
                        onClick={() =>
                          setPhotos((current) =>
                            current.filter((_, i) => i !== index),
                          )
                        }
                      >
                        Remove
                      </button>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>
          <Previews
            src={cloudinaryUrl(photos[0]?.preview || photos[0]?.url, 800)}
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
            }
            label={`I confirm these photos meet the requirements, I have permission to use them publicly, and I understand the ${config.feeUsdc} USDC fee is non-refundable if they are rejected.`}
          />
          <div className="adActions">
            <Button
              variant="contained"
              className="adPrimary"
              onClick={startPayment}
              disabled={busy || !photos.length || !agreed}
            >
              {busy ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                `Pay ${config.feeUsdc} USDC & Submit`
              )}
            </Button>
          </div>
        </>
      )}

      <AdvertisingPaymentDialog
        open={Boolean(payDraft)}
        submission={payDraft}
        onClose={closePayment}
        onPaid={paid}
      />
    </div>
  );
}
