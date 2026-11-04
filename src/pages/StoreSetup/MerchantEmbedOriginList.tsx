import { Button } from "@mui/material";
import { useTranslation } from "../../i18n";
import type { StoreEmbedOrigin } from "../../api/storeEmbedApi";
import "../../i18n/lazy";

interface MerchantEmbedOriginListProps {
  origins: StoreEmbedOrigin[];
  verifyPending: boolean;
  removePending: boolean;
  actionsDisabled?: boolean;
  onVerify: (id: string) => void;
  onRemove: (id: string) => void;
}

export default function MerchantEmbedOriginList({
  origins,
  verifyPending,
  removePending,
  actionsDisabled = false,
  onVerify,
  onRemove,
}: MerchantEmbedOriginListProps) {
  const { t } = useTranslation();
  return (
    <ul className="merchantEmbedOriginList">
      {origins.map((item) => (
        <li key={item.id}>
          <div>
            <strong>{item.origin}</strong>
            {item.verifiedAt ? (
              <p>{t("merchant.embeds.verified")}</p>
            ) : (
              <>
                <p>{t("merchant.embeds.dnsInstructions")}</p>
                <code>
                  {t("merchant.embeds.txtName")}: _wrhse-embed-verification.
                  {item.hostname}
                </code>
                <code>
                  {t("merchant.embeds.txtValue")}: wrhse-embed={item.challenge}
                </code>
                <Button
                  type="button"
                  size="small"
                  disabled={actionsDisabled || verifyPending}
                  onClick={() => onVerify(item.id)}
                >
                  {verifyPending
                    ? t("merchant.embeds.verifying")
                    : t("merchant.embeds.verify")}
                </Button>
              </>
            )}
          </div>
          <Button
            type="button"
            color="error"
            disabled={actionsDisabled || removePending}
            onClick={() => onRemove(item.id)}
          >
            {t("merchant.embeds.remove")}
          </Button>
        </li>
      ))}
    </ul>
  );
}
