// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { getSolanaClusterConfig, getSolanaWsEndpoint } from "./solanaCluster";

// A confirmed-commitment connection to the configured RPC. @solana/web3.js
// is imported here, on first use, rather than at the top of each payment
// module: it is ~400 KB, and a static import anywhere in the entry graph made
// every visitor download it (the build preloads it on every page) even though
// only someone paying ever needs it.
export async function createSolanaConnection() {
  const { Connection } = await import("@solana/web3.js");
  const solanaRpc = getSolanaClusterConfig().rpc;
  return new Connection(solanaRpc, {
    commitment: "confirmed",
    wsEndpoint: getSolanaWsEndpoint(solanaRpc),
  });
}
