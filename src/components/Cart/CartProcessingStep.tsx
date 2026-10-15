import { DialogContent, Typography } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { formatHbx, formatUsdc } from "../../lib/money";

// The stages usePaymentFlow reports for a wallet payment, in order. "preparing"
// comes before the first listed step, so every step still reads as pending.
const STEPS = [
  {
    id: "wallet",
    label: "Approve in your wallet",
    hint: "Confirm the payment in your wallet app, then come back here.",
  },
  {
    id: "confirming",
    label: "Confirming on {network}",
    hint: "Your payment was sent. This usually takes a few seconds.",
  },
  {
    id: "verifying",
    label: "Verifying payment",
    hint: "Checking the payment on the network.",
  },
];

const HEADLINES = {
  preparing: "Preparing your payment",
  wallet: "Approve in your wallet",
  confirming: "Confirming your payment",
  verifying: "Verifying your payment",
};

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
  const activeIndex = STEPS.findIndex((step) => step.id === stage);
  // On EVM networks the flow also says which transfer it is on ("Confirm payment 2 of 3").
  const hint =
    detail ||
    (activeIndex >= 0
      ? STEPS[activeIndex].hint
      : "Setting up your order. This takes a moment.");
  // After the wallet has signed, the money may already be moving.
  const sent = activeIndex >= 1;
  return (
    <>
      <div className="paymentDialogHeader">
        <Typography variant="h6" className="paymentDialogTitle">
          Processing payment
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
          <strong className="processingHeadline">{HEADLINES[stage]}</strong>
          <span className="processingHint">{hint}</span>
        </div>
        <span className="processingAmount">
          {paymentMethod === "HBX" && hbxTotal !== null
            ? `About ${formatHbx(hbxTotal)} HBX`
            : `${formatUsdc(total)} USDC`}
        </span>
        <ol className="processingSteps" aria-label="Payment progress">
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
                  {step.label.replace("{network}", network)}
                </span>
                <span className="srOnly">
                  {state === "done"
                    ? " (done)"
                    : state === "active"
                      ? " (in progress)"
                      : " (waiting)"}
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
            ? "Your payment has been sent. Keep this window open and do not pay again."
            : "Keep this window open until the payment is confirmed."}
        </p>
      </DialogContent>
    </>
  );
}
