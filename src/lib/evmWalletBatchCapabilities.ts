import type { InjectedProvider } from "./evmWalletProvider";
type Rpc = Pick<InjectedProvider, "request">;
// EIP-5792 errors raised before anything is submitted, where the right response is to
// fall back to separate transfers.
export const BATCH_UNSUPPORTED = [4200, -32601, 5700, 5710, 5740, 5750, 5760];
export const codeOf = (error: unknown) => (error as { code?: number })?.code;
export async function canExecuteAtomicBatch(
  rpc: Rpc,
  account: string,
  chainId: number,
): Promise<boolean> {
  const rpcChainId = `0x${chainId.toString(16)}`;
  try {
    const capabilities = (await rpc.request({
      method: "wallet_getCapabilities",
      params: [account, [rpcChainId]],
    })) as Record<string, { atomic?: { status?: string } }> | null;
    const status = capabilities?.[rpcChainId]?.atomic?.status;
    return status === "supported" || status === "ready";
  } catch (error) {
    if (BATCH_UNSUPPORTED.includes(codeOf(error) ?? 0)) return false;
    throw error;
  }
}
