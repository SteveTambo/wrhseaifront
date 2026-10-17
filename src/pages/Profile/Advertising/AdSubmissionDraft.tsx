import { Button } from "@mui/material";
import { cloudinaryUrl } from "../../../lib/cloudinaryImage";
import { monthLabel } from "../../../lib/adMonths";
import type { AdSubmission } from "../../../api/advertisingApi";

interface Props {
  draft: AdSubmission;
  feeUsdc: number;
  busy: boolean;
  onDelete: () => void;
  onPay: () => void;
}

export default function AdSubmissionDraft({
  draft,
  feeUsdc,
  busy,
  onDelete,
  onPay,
}: Props) {
  return (
    <section className="adPanel">
      <h3>Unpaid draft for {monthLabel(draft.month)}</h3>
      <p className="adMeta">
        Your photos are saved. Pay {feeUsdc} USDC to send them for review.
      </p>
      <div className="adPhotoGrid">
        {draft.photos.map((photo) => (
          <figure key={photo.id} className="adPhotoCard">
            <img src={cloudinaryUrl(photo.url, 400)} alt="" />
          </figure>
        ))}
      </div>
      <div className="adActions">
        <Button onClick={onDelete} disabled={busy}>
          Delete draft
        </Button>
        <Button
          variant="contained"
          className="adPrimary"
          onClick={onPay}
          disabled={busy}
        >
          Pay {feeUsdc} USDC &amp; Submit
        </Button>
      </div>
    </section>
  );
}
