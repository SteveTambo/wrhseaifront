import { useState } from "react";
import { Button } from "@mui/material";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import { useTranslation } from "../../i18n";
import { config } from "../../config";
import { productEmbedCode } from "../../lib/embedCode";
import { showToast } from "../../lib/toastStore";
import "../../i18n/lazy";
import "./ProductEmbedButton.scss";

export default function ProductEmbedButton({
  productId,
}: {
  productId: string | number;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const siteUrl =
    config.publicSiteUrl ||
    (typeof window === "undefined"
      ? "https://www.wrhse.top"
      : window.location.origin);
  const code = productEmbedCode(siteUrl, productId);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(t("merchant.embeds.productCodeCopied"), "success");
      setOpen(false);
    } catch {
      showToast(t("merchant.embeds.copyFailed"), "error");
    }
  };
  return (
    <>
      <Button
        type="button"
        className="storeSetupProductEmbedButton"
        onClick={() => setOpen(true)}
      >
        {t("merchant.embeds.productCodeAction")}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="product-embed-dialog-title"
        PaperProps={{ className: "productEmbedDialog" }}
      >
        <DialogTitle id="product-embed-dialog-title">
          {t("merchant.embeds.productCodeTitle")}
        </DialogTitle>
        <DialogContent>
          <p>{t("merchant.embeds.productCodeDescription")}</p>
          <pre>
            <code>{code}</code>
          </pre>
        </DialogContent>
        <DialogActions>
          <Button type="button" onClick={() => setOpen(false)}>
            {t("merchant.embeds.closeCode")}
          </Button>
          <Button type="button" variant="contained" onClick={() => void copy()}>
            {t("merchant.embeds.copyCode")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
