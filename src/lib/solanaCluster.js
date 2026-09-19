const DEFAULT_CLUSTER = (
  import.meta.env?.VITE_SOLANA_CLUSTER || "devnet"
).toLowerCase();

export const SOLANA_CLUSTER = ["devnet", "mainnet"].includes(DEFAULT_CLUSTER)
  ? DEFAULT_CLUSTER
  : "devnet";

export const SOLANA_CLUSTER_LABEL =
  SOLANA_CLUSTER === "mainnet" ? "Mainnet" : "Devnet";

export function buildSolscanTxUrl(signature) {
  const url = new URL("https://solscan.io/tx/");
  url.pathname = `/tx/${encodeURIComponent(signature)}`;
  if (SOLANA_CLUSTER === "devnet") url.searchParams.set("cluster", "devnet");
  return url.toString();
}

export function getSolanaClusterConfig() {
  return {
    cluster: SOLANA_CLUSTER,
    label: SOLANA_CLUSTER_LABEL,
    rpc: import.meta.env?.VITE_SOLANA_RPC || "https://api.devnet.solana.com",
    usdcMint:
      import.meta.env?.VITE_USDC_MINT_ADDRESS ||
      "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
    explorerBase:
      SOLANA_CLUSTER === "mainnet"
        ? "https://solscan.io"
        : "https://solscan.io?cluster=devnet",
  };
}
