import type { InjectedProvider } from "./evmWalletProvider";

// Public USDC contracts for checkout networks, plus Ethereum mainnet.
const USDC_TOKEN_ADDRESSES: Record<number, string> = {
  1: "0xA0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
  8453: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  137: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
  84532: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
  80002: "0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582",
  5042: "0x3600000000000000000000000000000000000000",
  5042002: "0x3600000000000000000000000000000000000000",
};

/** Reads the connected account's USDC balance on its currently selected network. */
export async function readEvmUsdcBalance(
  provider: InjectedProvider,
  address: string,
): Promise<number | null> {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address))
    throw new Error("The connected wallet returned an invalid EVM address.");

  const chainId = Number(await provider.request({ method: "eth_chainId" }));
  if (!Number.isSafeInteger(chainId) || chainId <= 0)
    throw new Error("The connected wallet returned an invalid chain ID.");
  const tokenAddress = USDC_TOKEN_ADDRESSES[chainId];
  if (!tokenAddress) return null;

  const owner = address.slice(2).toLowerCase().padStart(64, "0");
  const [balanceResult, decimalsResult] = await Promise.all([
    provider.request({
      method: "eth_call",
      params: [{ to: tokenAddress, data: `0x70a08231${owner}` }, "latest"],
    }),
    provider.request({
      method: "eth_call",
      params: [{ to: tokenAddress, data: "0x313ce567" }, "latest"],
    }),
  ]);
  if (
    typeof balanceResult !== "string" ||
    !/^0x[0-9a-fA-F]+$/.test(balanceResult) ||
    typeof decimalsResult !== "string" ||
    !/^0x[0-9a-fA-F]+$/.test(decimalsResult)
  )
    throw new Error("The USDC contract returned invalid balance data.");

  const decimals = Number(BigInt(decimalsResult));
  if (!Number.isSafeInteger(decimals) || decimals < 0 || decimals > 36)
    throw new Error("The USDC contract returned invalid decimal places.");

  const balance = Number(BigInt(balanceResult)) / 10 ** decimals;
  if (!Number.isFinite(balance))
    throw new Error("The USDC contract returned an invalid balance.");
  return balance;
}
