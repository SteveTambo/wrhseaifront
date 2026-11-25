import { buildSolscanTxUrl } from "./solanaCluster";

// Block explorers for the EVM chains WRHSE accepts. Local test chains have none.
const EVM_EXPLORERS: Record<string, string> = {
  "evm:8453": "https://basescan.org",
  "evm:137": "https://polygonscan.com",
  "evm:84532": "https://sepolia.basescan.org",
  "evm:80002": "https://amoy.polygonscan.com",
  "evm:5042": "https://explorer.arc.io",
  "evm:5042002": "https://testnet.arcscan.app",
};

export function buildPaymentExplorerUrl(signature: string, chain = "solana") {
  const explorer = EVM_EXPLORERS[chain];
  if (explorer && /^0x[0-9a-fA-F]{64}$/.test(signature))
    return `${explorer}/tx/${signature}`;
  if (chain.startsWith("evm:")) return null;
  return buildSolscanTxUrl(signature);
}
