import { useRef, useState } from "react";
import { useTranslation } from "../../../i18n";
import { advertisingAmountToPay } from "./adFeeTotals";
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
  const { t } = useTranslation();
  const { width, height, formats, maxBytes } = config.image;
  return (
    <ul className="adChecklist">
      <li>{t("ads.req.submit", { count: config.maxPhotos })}</li>
      <li>{t("ads.req.colour")}</li>
      <li>{t("ads.req.quality")}</li>
      <li>{t("ads.req.sharp")}</li>
      <li>{t("ads.req.crop")}</li>
      <li>
        {t("ads.req.size", {
          width,
          height,
          formats: formats.map((format) => format.toUpperCase()).join(", "),
          mb: Math.round(maxBytes / 1024 / 1024),
        })}
      </li>
      <li>{t("ads.req.rights")}</li>
    </ul>
  );
}

function Previews({ src }: { src?: string }) {
  const { t } = useTranslation();
  if (!src) return null;
  return (
    <div className="adPreviews" aria-label={t("ads.previews")}>
      <figure>
        <div className="adPreview adPreview--desktop">
          <img src={src} alt="" />
        </div>
        <figcaption>{t("ads.desktop")}</figcaption>
      </figure>
      <figure>
        <div className="adPreview adPreview--mobile">
          <img src={src} alt="" />
        </div>
        <figcaption>{t("ads.mobile")}</figcaption>
      </figure>
    </div>
  );
}

type AdvertisingMonth = AdvertisingConfig["months"][number];

function SubmissionMonthPicker({
  month,
  months,
  period,
  onChange,
}: {
  month: string;
  months: AdvertisingMonth[];
  period?: AdvertisingMonth;
  onChange: (month: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <TextField
        select
        size="small"
        label={t("ads.month")}
        value={month}
        onChange={(event) => onChange(event.target.value)}
        sx={{ maxWidth: 320 }}
      >
        {months.map((entry) => (
          <MenuItem key={entry.month} value={entry.month}>
            {monthLabel(entry.month)}
          </MenuItem>
        ))}
      </TextField>
      {period && (
        <p className="adMeta">
          {new Date(period.startsAt) <= new Date()
            ? t("ads.underWay")
            : t("ads.goesUp", { date: nairobiDate(period.startsAt) })}{" "}
          {t("ads.stays", {
            date: nairobiDate(
              new Date(new Date(period.deadline).getTime() - 1),
            ),
          })}
        </p>
      )}
    </>
  );
}

export default function AddSubmission({
  config,
  submissions,
  onChanged,
  onSubmitted,
}: Props) {
  const { t } = useTranslation();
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
    return <Alert severity="info">{t("ads.closed")}</Alert>;
  }

  return (
    <div className="adAdd">
      <section className="adPanel">
        <h3>{t("ads.before")}</h3>
        <Requirements config={config} />
        <p className="adFee">
          <strong>{t("ads.fee", { fee: config.feeUsdc })}</strong>{" "}
          {t("ads.review")}
        </p>
      </section>

      <SubmissionMonthPicker
        month={month}
        months={openMonths}
        period={period}
        onChange={setMonth}
      />

      {actions.error && <Alert severity="error">{actions.error}</Alert>}
      {taken && forMonth ? (
        <Alert severity="info">
          {t("ads.haveEntry", {
            status:
              forMonth.status === "ACCEPTED"
                ? t("ads.statusAccepted")
                : t("ads.statusSubmitted"),
            month: monthLabel(month),
            list:
              forMonth.status === "ACCEPTED"
                ? t("ads.listAccepted")
                : t("ads.listSubmitted"),
          })}
        </Alert>
      ) : draft ? (
        <AdSubmissionDraft
          draft={draft}
          feeUsdc={config.feeUsdc}
          busy={actions.busy}
          onDelete={() => void actions.removeDraft(draft)}
          onPay={() => actions.setPayDraft(draft)}
          onChanged={onChanged}
        />
      ) : !canUploadAdPhotos() ? (
        <Alert severity="warning">{t("ads.uploadUnavailable")}</Alert>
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
              setPhotos((current) => [...current, { ...photo, link: "" }]);
              setCropFile(null);
            }}
            onRemove={(index) =>
              setPhotos((current) =>
                current.filter((_, item) => item !== index),
              )
            }
            onLinkChange={(index, link) =>
              setPhotos((current) =>
                current.map((photo, item) =>
                  item === index ? { ...photo, link } : photo,
                ),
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
            label={t("ads.confirm", { fee: config.feeUsdc })}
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
                t("ads.payAndSubmit", {
                  fee: advertisingAmountToPay(config.feeUsdc),
                })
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
