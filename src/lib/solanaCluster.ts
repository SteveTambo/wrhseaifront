import { config } from "../config";
const DEFAULT_CLUSTER = (config.solanaCluster || "mainnet").toLowerCase();

export const SOLANA_CLUSTER = ["devnet", "mainnet"].includes(DEFAULT_CLUSTER)
  ? DEFAULT_CLUSTER
  : "mainnet";

export const SOLANA_CLUSTER_LABEL =
  SOLANA_CLUSTER === "mainnet" ? "Mainnet" : "Devnet";

export function buildSolscanTxUrl(signature: string): string {
  const url = new URL("https://solscan.io/tx/");
  url.pathname = `/tx/${encodeURIComponent(signature)}`;
  if (SOLANA_CLUSTER === "devnet") url.searchParams.set("cluster", "devnet");
  return url.toString();
}

export function getSolanaWsEndpoint(rpcUrl: string): string {
  const url = new URL(rpcUrl);
  url.protocol = "wss:";
  // Alchemy hosts Solana JSON-RPC and PubSub separately. Switching only the
  // scheme leaves signatureSubscribe on the HTTP hostname, which answers
  // with JSON-RPC -32601 instead of opening the subscription stream.
  if (url.hostname.endsWith(".g.alchemy.com")) {
    url.hostname = url.hostname.replace(
      /\.g\.alchemy\.com$/,
      ".streaming.alchemy.com",
    );
  }
  return url.toString();
}

export function getSolanaClusterConfig() {
  return {
    cluster: SOLANA_CLUSTER,
    label: SOLANA_CLUSTER_LABEL,
    rpc:
      config.solanaRpc ||
      (SOLANA_CLUSTER === "mainnet"
        ? "https://api.mainnet-beta.solana.com"
        : "https://api.devnet.solana.com"),
    usdcMint:
      config.usdcMintAddress ||
      (SOLANA_CLUSTER === "mainnet"
        ? "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
        : "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"),
    explorerBase:
      SOLANA_CLUSTER === "mainnet"
        ? "https://solscan.io"
        : "https://solscan.io?cluster=devnet",
  };
}
