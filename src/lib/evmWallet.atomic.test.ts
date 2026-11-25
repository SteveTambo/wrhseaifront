import { describe, expect, it, vi } from "vitest";
import { sendAtomicBatch, supportsAtomicBatch } from "./evmWallet";

const account = "0x1111111111111111111111111111111111111111";
const supported = { "0x2105": { atomic: { status: "supported" } } };

function wallet(handlers: Record<string, (params?: unknown[]) => unknown>) {
  const calls: Array<{ method: string; params?: unknown[] }> = [];
  return {
    calls,
    request: vi.fn(
      async ({ method, params }: { method: string; params?: unknown[] }) => {
        calls.push({ method, params });
        const handler = handlers[method];
        if (!handler)
          throw Object.assign(new Error("unsupported"), { code: 4200 });
        return handler(params);
      },
    ),
  };
}

describe("EIP-5792 atomic wallet support", () => {
  it("checks atomic support for the connected account and chain", async () => {
    const rpc = wallet({ wallet_getCapabilities: () => supported });
    await expect(supportsAtomicBatch(rpc, account, 8453)).resolves.toBe(true);
    expect(rpc.calls).toEqual([
      {
        method: "wallet_getCapabilities",
        params: [account, ["0x2105"]],
      },
    ]);
  });

  it("rejects wallets that do not report atomic execution as supported", async () => {
    const rpc = wallet({
      wallet_getCapabilities: () => ({
        "0x2105": { atomic: { status: "ready" } },
      }),
    });
    await expect(supportsAtomicBatch(rpc, account, 8453)).resolves.toBe(false);
  });

  it("never submits an Arc payment when the wallet lacks atomic support", async () => {
    const rpc = wallet({ wallet_getCapabilities: () => ({}) });
    await expect(
      sendAtomicBatch(
        rpc,
        {
          chainId: 5042002,
          paymentMode: "arc-router",
        } as never,
        [0],
        account,
        vi.fn(),
        vi.fn(),
      ),
    ).rejects.toThrow(/atomic-batch wallet/);
    expect(rpc.calls.map((call) => call.method)).toEqual([
      "wallet_getCapabilities",
    ]);
  });

  it("surfaces capability lookup failures other than unsupported-method errors", async () => {
    const rpc = wallet({
      wallet_getCapabilities: () => {
        throw Object.assign(new Error("RPC unavailable"), { code: -32000 });
      },
    });
    await expect(supportsAtomicBatch(rpc, account, 8453)).rejects.toThrow(
      "RPC unavailable",
    );
  });
});
