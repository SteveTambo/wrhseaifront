import { useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  TextField,
} from "@mui/material";
import type {
  AdSubmission,
  AdvertisingConfig,
} from "../../../api/advertisingApi";
import { canUploadAdPhotos } from "../../../lib/adImage";
import { monthLabel, nairobiDate } from "../../../lib/adMonths";
import type { HeldFee } from "../../../hooks/payment/feePaymentTypes";
import AdSubmissionDraft from "./AdSubmissionDraft";
import AdSubmissionPhotos from "./AdSubmissionPhotos";
import AdvertisingPaymentDialog from "./AdvertisingPaymentDialog";
import { useAdSubmissionActions } from "./useAdSubmissionActions";
import type { AdSubmissionPhoto } from "./useAdSubmissionActions";

interface Props {
  config: AdvertisingConfig;
  submissions: AdSubmission[];
  onChanged: () => void;
  onSubmitted: () => void;
}

export function Requirements({ config }: { config: AdvertisingConfig }) {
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
        {formats.map((format) => format.toUpperCase()).join(", ")}, up to{" "}
        {Math.round(maxBytes / 1024 / 1024)} MB. You can upload a larger
        original and crop it to this size before paying.
      </li>
      <li>
        You have the right to use the photography publicly, including on
        WRHSE&apos;s homepage.
      </li>
    </ul>
  );
}

function Previews({ src }: { src?: string }) {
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
}: Props) {
  const openMonths = config.months;
  const [month, setMonth] = useState(openMonths[0]?.month ?? "");
  const [photos, setPhotos] = useState<AdSubmissionPhoto[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const actions = useAdSubmissionActions({
    onChanged,
    onSubmitted,
    setPhotos,
    setAgreed,
  });

  const forMonth = submissions.find(
    (row) => row.month === month && row.status !== "REJECTED",
  );
  const draft = forMonth?.status === "DRAFT" ? forMonth : null;
  const taken = Boolean(forMonth && !draft);
  const period = openMonths.find((entry) => entry.month === month);

  if (!openMonths.length) {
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
        onChange={(event) => setMonth(event.target.value)}
        sx={{ maxWidth: 320 }}
      >
        {openMonths.map((entry) => (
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

      {actions.error && <Alert severity="error">{actions.error}</Alert>}
      {taken && forMonth ? (
        <Alert severity="info">
          You already have a{" "}
          {forMonth.status === "ACCEPTED" ? "accepted" : "submitted"} entry for{" "}
          {monthLabel(month)}. See it under{" "}
          {forMonth.status === "ACCEPTED" ? "Accepted" : "Submitted"}.
        </Alert>
      ) : draft ? (
        <AdSubmissionDraft
          draft={draft}
          feeUsdc={config.feeUsdc}
          busy={actions.busy}
          onDelete={() => void actions.removeDraft(draft)}
          onPay={() => actions.setPayDraft(draft)}
        />
      ) : !canUploadAdPhotos() ? (
        <Alert severity="warning">
          Photo upload is not available right now.
        </Alert>
      ) : (
        <>
          <AdSubmissionPhotos
            image={config.image}
            maxPhotos={config.maxPhotos}
            photos={photos}
            cropFile={cropFile}
            inputRef={inputRef}
            onChoose={(file) => {
              if (file) setCropFile(file);
            }}
            onCancelCrop={() => setCropFile(null)}
            onCropDone={(photo) => {
              setPhotos((current) => [...current, photo]);
              setCropFile(null);
            }}
            onRemove={(index) =>
              setPhotos((current) =>
                current.filter((_, item) => item !== index),
              )
            }
          />
          <Previews src={photos[0]?.preview || photos[0]?.url} />
          <FormControlLabel
            control={
              <Checkbox
                checked={agreed}
                onChange={(event) => setAgreed(event.target.checked)}
              />
            }
            label={`I confirm these photos meet the requirements, I have permission to use them publicly, and I understand the ${config.feeUsdc} USDC fee is non-refundable if they are rejected.`}
          />
          <div className="adActions">
            <Button
              variant="contained"
              className="adPrimary"
              onClick={() => void actions.startPayment(month, photos)}
              disabled={actions.busy || !photos.length || !agreed}
            >
              {actions.busy ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                `Pay ${config.feeUsdc} USDC & Submit`
              )}
            </Button>
          </div>
        </>
      )}

      <AdvertisingPaymentDialog
        open={Boolean(actions.payDraft)}
        submission={actions.payDraft}
        onClose={actions.closePayment}
        onPaid={(fee: HeldFee) => actions.paid(fee)}
      />
    </div>
  );
}
