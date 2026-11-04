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
import type { StoreEmbedOrigin } from "../../api/storeEmbedApi";
import type { StoreProfile } from "../../api/storeProfileApi";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { storeEmbedCode } from "../../lib/embedCode";
import { config } from "../../config";
import { showToast } from "../../lib/toastStore";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import MerchantEmbedOriginList from "./MerchantEmbedOriginList";
import "./MerchantEmbedsPanel.scss";

interface MerchantEmbedsPanelProps {
  store: Pick<StoreProfile, "tenantSlug" | "isPublic" | "status"> | null;
  demoOrigins?: StoreEmbedOrigin[];
}

export default function MerchantEmbedsPanel({
  store,
  demoOrigins,
}: MerchantEmbedsPanelProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const queryKey = useAccountQueryKey(["store-embed-origins"]);
  const [origin, setOrigin] = useState("");
  const [actionError, setActionError] = useState("");
  const originsQuery = useQuery({
    queryKey,
    queryFn: fetchStoreEmbedOrigins,
    enabled: Boolean(store?.tenantSlug) && demoOrigins === undefined,
    retry: false,
  });
  const origins = demoOrigins ?? originsQuery.data ?? [];
  const isDemo = demoOrigins !== undefined;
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
      {!isDemo && originsQuery.isError && (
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
      {!isDemo && originsQuery.isPending ? (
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
              disabled={isDemo || !origin.trim() || addMutation.isPending}
              onClick={() => addMutation.mutate(origin)}
            >
              {addMutation.isPending
                ? t("merchant.embeds.adding")
                : t("merchant.embeds.addOrigin")}
            </Button>
          </div>
          {origins.length === 0 && <p>{t("merchant.embeds.noOrigins")}</p>}
          <MerchantEmbedOriginList
            origins={origins}
            verifyPending={verifyMutation.isPending}
            removePending={removeMutation.isPending}
            actionsDisabled={isDemo}
            onVerify={(id) => verifyMutation.mutate(id)}
            onRemove={(id) => removeMutation.mutate(id)}
          />
          {code && origins.some((item) => item.verifiedAt) && (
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
