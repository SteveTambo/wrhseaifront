import { useState } from "react";
import { Alert, Button, CircularProgress } from "@mui/material";
import { useTranslation } from "../../i18n";
import i18n from "../../i18n";
import type { MerchantAgentProReceipt } from "../../api/merchantAgentApi";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { downloadAgentProReceipt } from "../../lib/agentProReceipt";

export default function AgentReceiptDownloadButton({
  receipt,
  variant = "text",
  label,
}: {
  receipt?: MerchantAgentProReceipt;
  variant?: "text" | "outlined";
  label?: string;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const download = async () => {
    if (busy) return;
    setBusy(true);
    setFailed("");
    try {
      await downloadAgentProReceipt(receipt);
    } catch (caught) {
      setFailed(apiErrorMessage(caught, i18n.t("fees.agentPro.receiptFailed")));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button
        variant={variant}
        onClick={download}
        disabled={busy}
        aria-label={label}
      >
        {busy ? (
          <CircularProgress size={18} />
        ) : (
          t("fees.agentPro.downloadReceipt")
        )}
      </Button>
      {failed && <Alert severity="error">{failed}</Alert>}
    </>
  );
}
