import { Button } from "@mui/material";
import { useTranslation } from "../../i18n";
import { config } from "../../config";
import { productEmbedCode } from "../../lib/embedCode";
import { showToast } from "../../lib/toastStore";
import "../../i18n/lazy";

export default function ProductEmbedButton({
  productId,
}: {
  productId: string | number;
}) {
  const { t } = useTranslation();
  const copy = () => {
    const siteUrl =
      config.publicSiteUrl ||
      (typeof window === "undefined"
        ? "https://www.wrhse.top"
        : window.location.origin);
    Promise.resolve()
      .then(() =>
        navigator.clipboard.writeText(productEmbedCode(siteUrl, productId)),
      )
      .then(
        () => showToast(t("merchant.embeds.productCodeCopied"), "success"),
        () => showToast(t("merchant.embeds.copyFailed"), "error"),
      );
  };
  return (
    <Button type="button" onClick={copy}>
      {t("merchant.embeds.copyCode")}
    </Button>
  );
}
