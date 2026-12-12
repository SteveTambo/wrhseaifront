import { getSolanaClusterConfig } from "./solanaCluster";
import i18n from "../i18n";
import { ensureConnected, getStoredWalletId } from "../walletProviders";

// The connected wallet pays its own ATA rent and signs this transaction.
// IVANA later sponsors only the HBX token transfer transaction fee.
export async function createHbxTokenAccount(
  walletAddress: string,
  mintAddress: string | null | undefined,
): Promise<string> {
  if (!mintAddress) {
    throw new Error(i18n.t("ui.rewardsAta.hbxTokenAccountSetupIs"));
  }
  const walletId = getStoredWalletId();
  if (!walletId) {
    throw new Error(i18n.t("ui.rewardsAta.reconnectYourWalletBeforeCreating"));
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
  const connection = new Connection(rpc, "confirmed");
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
    throw new Error(i18n.t("ui.rewardsAta.theConfiguredHbxMintIs"));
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
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const confirmation = await connection.getSignatureStatuses([signature], {
      searchTransactionHistory: true,
    });
    const status = confirmation.value[0];
    if (status?.err) {
      throw new Error(i18n.t("ui.rewardsAta.hbxTokenAccountCreationDid"));
    }
    if (
      status?.confirmationStatus === "confirmed" ||
      status?.confirmationStatus === "finalized"
    ) {
      return signature;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(i18n.t("ui.rewardsAta.hbxTokenAccountCreationDid"));
}
