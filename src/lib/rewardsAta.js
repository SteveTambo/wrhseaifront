// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { getSolanaClusterConfig, getSolanaWsEndpoint } from "./solanaCluster";
import { ensureConnected, getStoredWalletId } from "../walletProviders";

// The connected wallet pays its own ATA rent and signs this transaction.
// IVANA later sponsors only the HBX token transfer transaction fee.
export async function createHbxTokenAccount(walletAddress, mintAddress) {
  if (!mintAddress) {
    throw new Error(
      "HBX token account setup is not configured. Please contact support.",
    );
  }
  const walletId = getStoredWalletId();
  if (!walletId) {
    throw new Error("Reconnect your wallet before creating its HBX account.");
  }

  const provider = await ensureConnected(walletId, walletAddress);
  const [{ Connection, PublicKey, Transaction }, splToken] = await Promise.all([
    import("@solana/web3.js"),
    import("@solana/spl-token"),
  ]);
  const {
    createAssociatedTokenAccountIdempotentInstruction,
    getAssociatedTokenAddress,
  } = splToken;
  const owner = new PublicKey(walletAddress);
  const mint = new PublicKey(mintAddress);
  const rpc = getSolanaClusterConfig().rpc;
  const connection = new Connection(rpc, {
    commitment: "confirmed",
    wsEndpoint: getSolanaWsEndpoint(rpc),
  });
  const ata = await getAssociatedTokenAddress(mint, owner);
  const transaction = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(owner, ata, owner, mint),
  );
  const latest = await connection.getLatestBlockhash("confirmed");
  transaction.feePayer = owner;
  transaction.recentBlockhash = latest.blockhash;
  const signed = await provider.signTransaction(transaction);
  const signature = await connection.sendRawTransaction(signed.serialize(), {
    skipPreflight: false,
    maxRetries: 3,
  });
  const confirmation = await connection.confirmTransaction(
    { signature, ...latest },
    "confirmed",
  );
  if (confirmation.value.err) {
    throw new Error(
      "HBX token account creation did not confirm. Please try again.",
    );
  }
  return signature;
}
