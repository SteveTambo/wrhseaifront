import { useEffect, useState } from "react";
import { Alert, Button } from "@mui/material";
import {
  fetchMerchantChains,
  type PaymentChain,
} from "../../api/multichainApi";

export default function PaymentChains() {
  const dashboardUrl =
    import.meta.env.DEV && import.meta.env.VITE_LOCAL_EVM_WALLET === "true"
      ? "http://localhost:5174/wallets-mints"
      : "https://ivanabeta.habixgroup.top/wallets-mints";
  const [chains, setChains] = useState<PaymentChain[]>([]);
  const [error, setError] = useState(false);
  const load = () => {
    setError(false);
    fetchMerchantChains()
      .then(setChains)
      .catch(() => setError(true));
  };
  useEffect(() => {
    load();
  }, []);
  return (
    <section aria-label="Merchant payment networks">
      <h2>Payment networks</h2>
      <p>
        Add one EVM address under Wallets &amp; mints in IVANA and buyers can
        also pay you in USDC on the networks below. Your existing tenant key
        connects it to WRHSE.
      </p>
      {error && (
        <Alert severity="info">
          Could not check network readiness.{" "}
          <Button onClick={load}>Try again</Button>
        </Alert>
      )}
      {chains.map((chain) => (
        <p key={chain.chain}>
          <strong>{chain.name}</strong>:{" "}
          {chain.ready && chain.enabled
            ? "Ready for checkout"
            : "Add your EVM address"}
        </p>
      ))}
      <a href={dashboardUrl} target="_blank" rel="noopener noreferrer">
        Open IVANA Wallets &amp; mints
      </a>
    </section>
  );
}
