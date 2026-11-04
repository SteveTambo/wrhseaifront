import { useState } from "react";
import { Alert, Button, CircularProgress, TextField } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import {
  createStoreEmbedOrigin,
  fetchStoreEmbedOrigins,
  removeStoreEmbedOrigin,
  verifyStoreEmbedOrigin,
} from "../../api/storeEmbedApi";
import type { StoreProfile } from "../../api/storeProfileApi";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { storeEmbedCode } from "../../lib/embedCode";
import { config } from "../../config";
import { showToast } from "../../lib/toastStore";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import "./MerchantEmbedsPanel.scss";

interface MerchantEmbedsPanelProps {
  store: StoreProfile | null;
}

export default function MerchantEmbedsPanel({
  store,
}: MerchantEmbedsPanelProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const queryKey = useAccountQueryKey(["store-embed-origins"]);
  const [origin, setOrigin] = useState("");
  const [actionError, setActionError] = useState("");
  const originsQuery = useQuery({
    queryKey,
    queryFn: fetchStoreEmbedOrigins,
    enabled: Boolean(store?.tenantSlug),
    retry: false,
  });
  const refreshOrigins = () => queryClient.invalidateQueries({ queryKey });
  const addMutation = useMutation({
    mutationFn: createStoreEmbedOrigin,
    onSuccess: async () => {
      setOrigin("");
      setActionError("");
      await refreshOrigins();
    },
    onError: (error) =>
      setActionError(
        apiErrorMessage(error, t("merchant.embeds.saveOriginFailed")),
      ),
  });
  const verifyMutation = useMutation({
    mutationFn: verifyStoreEmbedOrigin,
    onSuccess: async () => {
      setActionError("");
      await refreshOrigins();
    },
    onError: (error) =>
      setActionError(
        apiErrorMessage(error, t("merchant.embeds.verifyOriginFailed")),
      ),
  });
  const removeMutation = useMutation({
    mutationFn: removeStoreEmbedOrigin,
    onSuccess: async () => {
      setActionError("");
      await refreshOrigins();
    },
    onError: (error) =>
      setActionError(
        apiErrorMessage(error, t("merchant.embeds.removeOriginFailed")),
      ),
  });

  const canEmbedStore =
    store?.isPublic === true && store.status === "APPROVED" && store.tenantSlug;
  const code = canEmbedStore
    ? storeEmbedCode(
        config.publicSiteUrl ||
          (typeof window === "undefined"
            ? "https://www.wrhse.top"
            : window.location.origin),
        store.tenantSlug!,
      )
    : null;
  const copyStoreCode = () => {
    if (!code) return;
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(code))
      .then(
        () => showToast(t("merchant.embeds.storeCodeCopied"), "success"),
        () => showToast(t("merchant.embeds.copyFailed"), "error"),
      );
  };

  if (!store?.tenantSlug) return null;

  return (
    <section className="storeSetupPanel merchantEmbedsPanel">
      <h2>{t("merchant.embeds.heading")}</h2>
      <p>{t("merchant.embeds.description")}</p>
      {!canEmbedStore && (
        <Alert severity="info">{t("merchant.embeds.publicOnly")}</Alert>
      )}
      {actionError && <Alert severity="error">{actionError}</Alert>}
      {originsQuery.isError && (
        <Alert severity="error">
          {apiErrorMessage(
            originsQuery.error,
            t("merchant.embeds.loadOriginsFailed"),
          )}
          <Button
            type="button"
            size="small"
            onClick={() => void originsQuery.refetch()}
          >
            {t("merchant.embeds.retry")}
          </Button>
        </Alert>
      )}
      {originsQuery.isPending ? (
        <CircularProgress size={24} aria-label={t("merchant.embeds.loading")} />
      ) : (
        <>
          <div className="merchantEmbedOriginForm">
            <TextField
              fullWidth
              label={t("merchant.embeds.originLabel")}
              placeholder="https://shop.example.com"
              value={origin}
              onChange={(event) => setOrigin(event.target.value)}
              helperText={t("merchant.embeds.originHelp")}
              disabled={addMutation.isPending}
            />
            <Button
              type="button"
              variant="contained"
              disabled={!origin.trim() || addMutation.isPending}
              onClick={() => addMutation.mutate(origin)}
            >
              {addMutation.isPending
                ? t("merchant.embeds.adding")
                : t("merchant.embeds.addOrigin")}
            </Button>
          </div>
          {originsQuery.data?.length === 0 && (
            <p>{t("merchant.embeds.noOrigins")}</p>
          )}
          <ul className="merchantEmbedOriginList">
            {originsQuery.data?.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.origin}</strong>
                  {item.verifiedAt ? (
                    <p>{t("merchant.embeds.verified")}</p>
                  ) : (
                    <>
                      <p>{t("merchant.embeds.dnsInstructions")}</p>
                      <code>
                        {t("merchant.embeds.txtName")}:{" "}
                        _wrhse-embed-verification.{item.hostname}
                      </code>
                      <code>
                        {t("merchant.embeds.txtValue")}: wrhse-embed=
                        {item.challenge}
                      </code>
                      <Button
                        type="button"
                        size="small"
                        disabled={verifyMutation.isPending}
                        onClick={() => verifyMutation.mutate(item.id)}
                      >
                        {verifyMutation.isPending
                          ? t("merchant.embeds.verifying")
                          : t("merchant.embeds.verify")}
                      </Button>
                    </>
                  )}
                </div>
                <Button
                  type="button"
                  color="error"
                  disabled={removeMutation.isPending}
                  onClick={() => removeMutation.mutate(item.id)}
                >
                  {t("merchant.embeds.remove")}
                </Button>
              </li>
            ))}
          </ul>
          {code && originsQuery.data?.some((item) => item.verifiedAt) && (
            <div className="merchantEmbedSnippet">
              <h3>{t("merchant.embeds.storeCodeTitle")}</h3>
              <pre>
                <code>{code}</code>
              </pre>
              <Button type="button" variant="outlined" onClick={copyStoreCode}>
                {t("merchant.embeds.copyCode")}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
