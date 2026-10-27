import { Button } from "@mui/material";
import { useTranslation } from "../../../i18n";
import { formatUsdc } from "../../../lib/money";
import { singleAmountTotals } from "../../../lib/orderTotals";
import { cloudinaryUrl } from "../../../lib/cloudinaryImage";
import { monthLabel } from "../../../lib/adMonths";
import type { AdSubmission } from "../../../api/advertisingApi";

// What the wallet is asked for: the fee plus the transaction fee.
const amountToPay = (fee: number) => formatUsdc(singleAmountTotals(fee).total);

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
  const { t } = useTranslation();
  return (
    <section className="adPanel">
      <h3>{t("ads.draftTitle", { month: monthLabel(draft.month) })}</h3>
      <p className="adMeta">
        {t("ads.draftBody", { fee: amountToPay(feeUsdc) })}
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
          {t("ads.deleteDraft")}
        </Button>
        <Button
          variant="contained"
          className="adPrimary"
          onClick={onPay}
          disabled={busy}
        >
          {t("ads.payAndSubmit", { fee: amountToPay(feeUsdc) })}
        </Button>
      </div>
    </section>
  );
}
