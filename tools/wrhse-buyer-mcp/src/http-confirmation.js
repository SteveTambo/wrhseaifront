const CONFIRMATION_TIMEOUT_MS = 8_000;
const POLL_INTERVAL_MS = 800;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * IVANA's intent-scoped RPC relay is HTTP JSON-RPC only. web3.js
 * confirmTransaction opens a WebSocket and calls signatureSubscribe, which
 * the relay intentionally does not expose. Replace that one method with
 * status polling while leaving all other Connection methods intact.
 */
export function useHttpConfirmation(connection) {
  connection.confirmTransaction = async (strategy) => {
    const signature =
      typeof strategy === "string" ? strategy : strategy?.signature;
    if (!signature) throw new Error("A transaction signature is required.");

    const deadline = Date.now() + CONFIRMATION_TIMEOUT_MS;
    do {
      const response = await connection.getSignatureStatuses([signature], {
        searchTransactionHistory: true,
      });
      const status = response?.value?.[0];
      if (status?.err) {
        return { context: { slot: 0 }, value: { err: status.err } };
      }
      if (
        status?.confirmationStatus === "confirmed" ||
        status?.confirmationStatus === "finalized"
      ) {
        return { context: { slot: status.slot ?? 0 }, value: { err: null } };
      }

      const remaining = deadline - Date.now();
      if (remaining > 0) await delay(Math.min(POLL_INTERVAL_MS, remaining));
    } while (Date.now() < deadline);

    throw Object.assign(new Error("RPC confirmation timed out."), {
      code: "RPC_TIMEOUT",
    });
  };
  return connection;
}
