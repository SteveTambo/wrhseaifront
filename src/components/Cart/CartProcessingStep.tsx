import { DialogContent, Typography } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { formatHbx, formatUsdc } from "../../lib/money";
import { useTranslation } from "../../i18n";

// The stages usePaymentFlow reports for a wallet payment, in order. "preparing"
// comes before the first listed step, so every step still reads as pending.
const STEPS = [
  {
    id: "wallet",
    labelKey: "wallet",
    hintKey: "walletHint",
  },
  {
    id: "confirming",
    labelKey: "confirmingHint",
    hintKey: "sentHint",
  },
  {
    id: "verifying",
    labelKey: "verifying",
    hintKey: "verifyingHint",
  },
] as const;

interface CartProcessingStepProps {
  stage: "preparing" | "wallet" | "confirming" | "verifying";
  network?: string;
  detail?: string | null;
  total: number;
  paymentMethod: "USDC" | "HBX";
  hbxTotal?: number | null;
}

export default function CartProcessingStep({
  stage,
  total,
  paymentMethod,
  hbxTotal = null,
  network = "Solana",
  detail = null,
}: CartProcessingStepProps) {
  const { t } = useTranslation();
  const activeIndex = STEPS.findIndex((step) => step.id === stage);
  // On EVM networks the flow also says which transfer it is on ("Confirm payment 2 of 3").
  const hint =
    detail ||
    (activeIndex >= 0
      ? t(`checkout.processing.${STEPS[activeIndex].hintKey}`)
      : t("checkout.processing.settingUpHint"));
  // After the wallet has signed, the money may already be moving.
  const sent = activeIndex >= 1;
  return (
    <>
      <div className="paymentDialogHeader">
        <Typography variant="h6" className="paymentDialogTitle">
          {t("checkout.processing.title")}
        </Typography>
      </div>
      <DialogContent
        className="paymentDialogContent paymentProcessingPanel"
        sx={{ pt: 0 }}
      >
        <div className="processingOrb" aria-hidden="true">
          <span className="processingOrb__ring" />
          <span className="processingOrb__ring processingOrb__ring--slow" />
          <span className="processingOrb__core" />
        </div>
        <div className="processingHeading" role="status" aria-live="polite">
          <strong className="processingHeadline">
            {t(`checkout.processing.${stage}`)}
          </strong>
          <span className="processingHint">{hint}</span>
        </div>
        <span className="processingAmount">
          {paymentMethod === "HBX" && hbxTotal !== null
            ? t("checkout.processing.amountHbx", {
                amount: formatHbx(hbxTotal),
              })
            : t("checkout.processing.amountUsdc", {
                amount: formatUsdc(total),
              })}
        </span>
        <ol
          className="processingSteps"
          aria-label={t("checkout.processing.progressLabel")}
        >
          {STEPS.map((step, index) => {
            const state =
              index < activeIndex
                ? "done"
                : index === activeIndex
                  ? "active"
                  : "pending";
            return (
              <li
                key={step.id}
                className={`processingStep processingStep--${state}`}
                aria-current={state === "active" ? "step" : undefined}
              >
                <span className="processingStep__mark" aria-hidden="true">
                  {state === "done" ? (
                    <CheckRoundedIcon fontSize="inherit" />
                  ) : (
                    <span className="processingStep__dot" />
                  )}
                </span>
                <span className="processingStep__label">
                  {step.id === "confirming"
                    ? t("checkout.processing.confirmingHint", { network })
                    : t(`checkout.processing.${step.labelKey}`)}
                </span>
                <span className="srOnly">
                  {state === "done"
                    ? t("checkout.processing.done")
                    : state === "active"
                      ? t("checkout.processing.inProgress")
                      : t("checkout.processing.waiting")}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="processingBar" aria-hidden="true">
          <span />
        </div>
        <p className={`processingNote${sent ? " is-sent" : ""}`}>
          {sent
            ? t("checkout.processing.sentNote")
            : t("checkout.processing.keepOpenNote")}
        </p>
      </DialogContent>
    </>
  );
}
