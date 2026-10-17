import { getSolanaClusterConfig, getSolanaWsEndpoint } from "./solanaCluster";
import { ensureConnected, getStoredWalletId } from "../walletProviders";

// The connected wallet pays its own ATA rent and signs this transaction.
// IVANA later sponsors only the HBX token transfer transaction fee.
/**
 * @param {string} walletAddress
 * @param {string|null|undefined} mintAddress
 * @returns {Promise<string>}
 */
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
    TOKEN_2022_PROGRAM_ID,
    TOKEN_PROGRAM_ID,
  } = splToken;
  const owner = new PublicKey(walletAddress);
  const mint = new PublicKey(mintAddress);
  const rpc = getSolanaClusterConfig().rpc;
  const connection = new Connection(rpc, {
    commitment: "confirmed",
    wsEndpoint: getSolanaWsEndpoint(rpc),
  });
  const mintAccount = await connection.getAccountInfo(mint, "confirmed");
  if (!mintAccount) {
    throw new Error(
      `The HBX mint is not available on ${getSolanaClusterConfig().label}. Check that your wallet and WRHSE are using the same Solana network.`,
    );
  }
  const tokenProgramId = [TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID].find(
    (programId) => mintAccount.owner.equals(programId),
  );
  if (!tokenProgramId) {
    throw new Error(
      "The configured HBX mint is not owned by a supported Solana token program.",
    );
  }
  const ata = await getAssociatedTokenAddress(
    mint,
    owner,
    false,
    tokenProgramId,
  );
  const transaction = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(
      owner,
      ata,
      owner,
      mint,
      tokenProgramId,
    ),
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
