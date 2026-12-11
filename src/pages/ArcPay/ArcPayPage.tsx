import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Button, CircularProgress, Typography } from "@mui/material";
import { http } from "../../api/httpClient";
import { fetchCheckoutChains, type EvmIntent } from "../../api/multichainApi";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import { useTranslation } from "../../i18n";
import {
  bindArcScanIntent,
  intentForVisit,
  settleArcIntent,
} from "../../lib/arcScanPay";
import {
  canExecuteAtomicBatch,
  connectEvmWallet,
  discoverEvmWallets,
} from "../../lib/evmWallet";
import { isMobileDevice } from "../../walletProviders";
import "./ArcPay.scss";

type ScanStatus = {
  status: string;
  productIds?: Array<string | number>;
};

export default function ArcPayPage() {
  const { token = "" } = useParams();
  const { t } = useTranslation();
  const [session, setSession] = useState<ScanStatus | null>(null);
  const [intent, setIntent] = useState<EvmIntent | null>(null);
  const [address, setAddress] = useState("");
  const mobile = isMobileDevice();
  const [phase, setPhase] = useState(mobile ? "desktop-only" : "loading");
  const [message, setMessage] = useState("");
  const autoStarted = useRef(false);

  useDocumentMeta({ title: t("checkout.arcPay.title"), description: "" });

  useEffect(() => {
    if (mobile) return;
    let stop = false;
    http
      .get<ScanStatus>(`/webthree/evm/arc-scan/${encodeURIComponent(token)}`)
      .then(({ data }) => {
        if (stop) return;
        setSession(data);
        setPhase(
          data.status === "paid" ||
            data.status === "expired" ||
            data.status === "cancelled"
            ? data.status
            : "ready",
        );
      })
      .catch((error: unknown) => {
        if (stop) return;
        setPhase("error");
        setMessage(
          error instanceof Error ? error.message : t("checkout.arcPay.failed"),
        );
      });
    return () => {
      stop = true;
    };
  }, [mobile, token, t]);

  const connectAndPay = useCallback(async () => {
    if (!session || phase === "connecting" || phase === "paying") return;
    setPhase("connecting");
    setMessage("");
    try {
      const chains = await fetchCheckoutChains(session.productIds || []);
      const arc = chains.find((chain) => chain.chain === "evm:5042002");
      const metamask = (await discoverEvmWallets()).find(
        (wallet) => wallet.brand === "metamask",
      );
      if (!arc || !metamask) throw new Error(t("checkout.arcPay.install"));
      const account = await connectEvmWallet(arc, metamask);
      if (
        !arc.chainId ||
        !(await canExecuteAtomicBatch(metamask.provider, account, arc.chainId))
      )
        throw new Error(t("ui.evmWallet.arcNeedsAtomicWallet"));
      setAddress(account);
      const next = await intentForVisit(intent, account, () =>
        bindArcScanIntent(token, account),
      );
      setIntent(next);
      setPhase("paying");
      await settleArcIntent(next, () => undefined);
      setPhase("paid");
    } catch (error) {
      const text =
        error instanceof Error ? error.message : t("checkout.arcPay.failed");
      setMessage(text);
      setPhase(
        text === t("ui.evmWallet.arcNeedsAtomicWallet") ? "update" : "error",
      );
    }
  }, [intent, phase, session, t, token]);

  useEffect(() => {
    if (phase !== "ready" || !session || autoStarted.current) return;
    autoStarted.current = true;
    void connectAndPay();
  }, [connectAndPay, phase, session]);

  const total = intent?.breakdown.total;
  return (
    <main className="arcPay">
      <Typography variant="h5" component="h1">
        {t("checkout.arcPay.title")}
      </Typography>
      {phase === "loading" || phase === "connecting" || phase === "paying" ? (
        <p className="arcPayWaiting" role="status" aria-busy="true">
          <CircularProgress size={18} />
          {phase === "paying"
            ? t("checkout.arcPay.confirming")
            : t("checkout.arcPay.waiting")}
        </p>
      ) : null}
      {address ? (
        <p>
          {t("checkout.arcPay.connected")} {address.slice(0, 6)}…
          {address.slice(-4)}
        </p>
      ) : null}
      {total != null ? (
        <p>
          <strong>{total} USDC</strong>
        </p>
      ) : null}
      {phase === "paid" || session?.status === "paid" ? (
        <p>{t("checkout.arcPay.paid")}</p>
      ) : null}
      {phase === "expired" ? <p>{t("checkout.arcPay.expired")}</p> : null}
      {phase === "cancelled" ? <p>{t("checkout.arcPay.cancelled")}</p> : null}
      {phase === "desktop-only" ? (
        <p role="alert">{t("checkout.arcPay.desktopOnly")}</p>
      ) : null}
      {phase === "update" || phase === "error" ? (
        <p role="alert">{message}</p>
      ) : null}
      {phase === "ready" || phase === "error" || phase === "update" ? (
        <Button variant="contained" onClick={() => void connectAndPay()}>
          {t("checkout.arcPay.connect")}
        </Button>
      ) : null}
    </main>
  );
}
