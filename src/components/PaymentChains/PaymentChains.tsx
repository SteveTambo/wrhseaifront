import { useEffect, useState } from "react";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Alert, Button } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import {
  fetchMerchantChains,
  type PaymentChain,
} from "../../api/multichainApi";
import { SOLANA_CLUSTER } from "../../lib/solanaCluster";
import "./PaymentChains.scss";

// Simplified network marks, drawn here so nothing is fetched from a third party.
function NetworkMark({ chain }: { chain: string }) {
  if (chain === "solana")
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <defs>
          <linearGradient id="pc-solana" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#9945ff" />
            <stop offset="1" stopColor="#14f195" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="12" fill="#111" />
        <g fill="url(#pc-solana)">
          <path d="M13 12.5h16.5l-2.5 3H10.5z" />
          <path d="M10.5 18.5H27l2.5 3H13z" />
          <path d="M13 24.5h16.5l-2.5 3H10.5z" />
        </g>
      </svg>
    );
  if (/^evm:(8453|84532)$/.test(chain))
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="12" fill="#0052ff" />
        <circle cx="20" cy="20" r="10" fill="#fff" />
        <rect x="9" y="18.5" width="12" height="3" fill="#0052ff" />
      </svg>
    );
  if (/^evm:(137|80002)$/.test(chain))
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="12" fill="#8247e5" />
        <path
          d="M16 14.5l-5 2.9v5.8l5 2.9 5-2.9v-2.6l3-1.7 3 1.7v3.5l-3 1.7-2.2-1.3v2.3l2.2 1.3 5-2.9v-5.8l-5-2.9-5 2.9v2.6l-3 1.7-3-1.7v-3.5l3-1.7 2.2 1.3v-2.3z"
          fill="#fff"
        />
      </svg>
    );
  if (/^evm:(5042|5042002)$/.test(chain))
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="12" fill="#171717" />
        <path
          d="M20 8 31 31h-5l-2.2-5H16L13.8 31H9L20 8Zm0 9-2.1 5h4.2L20 17Z"
          fill="#fff"
        />
      </svg>
    );
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="#999" />
    </svg>
  );
}

const detailFor = (chain: string) =>
  chain === "solana" ? i18n.t("chains.solana") : i18n.t("chains.evm");

/** `waiting`: the page is still checking the saved key, so show placeholders. */
export default function PaymentChains({
  waiting = false,
}: { waiting?: boolean } = {}) {
  const { t } = useTranslation();
  const dashboardUrl =
    import.meta.env.DEV && import.meta.env.VITE_LOCAL_EVM_WALLET === "true"
      ? "http://localhost:5174/wallets-mints"
      : "https://ivanabeta.habixgroup.top/wallets-mints";
  const [chains, setChains] = useState<PaymentChain[]>([]);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const load = () => {
    setError(false);
    setLoading(true);
    fetchMerchantChains()
      .then(setChains)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
  }, []);
  const needsAddress = chains.some(
    (chain) => chain.chain !== "solana" && !(chain.ready && chain.enabled),
  );
  return (
    <section className="paymentNetworks" aria-label={t("chains.label")}>
      <span className="paymentNetworksEyebrow">{t("chains.eyebrow")}</span>
      <h2 className="paymentNetworksTitle">{t("chains.title")}</h2>
      <p className="paymentNetworksLead">{t("chains.lead")}</p>
      {error && (
        <Alert severity="info" className="paymentNetworksAlert">
          {t("chains.checkFailed")}{" "}
          <Button onClick={load} size="small">
            {t("chains.tryAgain")}
          </Button>
        </Alert>
      )}
      {(waiting || loading) && chains.length === 0 && !error && (
        <div
          className="paymentNetworksLoading"
          role="status"
          aria-label={t("chains.loading")}
        >
          <div className="paymentsLoadingBar" aria-hidden="true">
            <span />
          </div>
          {[0, 1, 2].map((row) => (
            <div className="paymentsSkeleton" key={row} aria-hidden="true">
              <span className="paymentsSkeletonIcon" />
              <span className="paymentsSkeletonLines">
                <span />
                <span />
              </span>
            </div>
          ))}
        </div>
      )}
      {!waiting && chains.length > 0 && (
        <ul className="paymentNetworksList">
          {chains.map((chain) => {
            const ready = chain.ready && chain.enabled;
            // The API does not flag Solana; it is a test network while the site runs on devnet.
            const testnet =
              chain.chain === "solana"
                ? SOLANA_CLUSTER === "devnet"
                : chain.testnet;
            return (
              <li key={chain.chain} className="paymentNetwork">
                <span className="paymentNetworkMark">
                  <NetworkMark chain={chain.chain} />
                </span>
                <span className="paymentNetworkText">
                  <span className="paymentNetworkName">
                    {chain.name}
                    {testnet && (
                      <span className="paymentNetworkTag">
                        {t("chains.testNetwork")}
                      </span>
                    )}
                  </span>
                  <span className="paymentNetworkDetail">
                    {detailFor(chain.chain)}
                  </span>
                </span>
                <span
                  className={`paymentNetworkStatus${ready ? " is-ready" : ""}`}
                >
                  {ready ? (
                    <CheckRoundedIcon fontSize="inherit" />
                  ) : (
                    <ScheduleRoundedIcon fontSize="inherit" />
                  )}
                  {ready ? t("chains.ready") : t("chains.needsAddress")}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <a
        className="paymentNetworksLink"
        href={dashboardUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        {needsAddress ? t("chains.addAddress") : t("chains.openWallets")}
      </a>
    </section>
  );
}
