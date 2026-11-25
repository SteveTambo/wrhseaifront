import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CONFIRM_DEADLINE_MS,
  connectEvmWallet,
  sendAtomicBatch,
  supportsAtomicBatch,
  waitUntilWalletIdle,
  withConfirmDeadline,
} from "./evmWallet";

const account = "0x1111111111111111111111111111111111111111";
const intent = {
  chainId: 8453,
  tokenIdentifier: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  transfers: [
    {
      to: "0x2222222222222222222222222222222222222222",
      amountUnits: "5000000",
    },
    { to: "0x3333333333333333333333333333333333333333", amountUnits: "800000" },
    { to: "0x4444444444444444444444444444444444444444", amountUnits: "80000" },
  ],
} as never;
const legs = [0, 1, 2];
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

describe("atomic batch (EIP-5792)", () => {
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
        legs,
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

  it("uses separate transfers when the wallet has no batching", async () => {
    const rpc = wallet({});
    const sent = vi.fn();
    expect(
      await sendAtomicBatch(rpc, intent, legs, account, vi.fn(), sent),
    ).toBeNull();
    expect(rpc.calls.map((call) => call.method)).toEqual([
      "wallet_getCapabilities",
    ]);
    expect(sent).not.toHaveBeenCalled();
  });

  it("does not ask the buyer to upgrade their account", async () => {
    const rpc = wallet({
      wallet_getCapabilities: () => ({
        "0x2105": { atomic: { status: "ready" } },
      }),
    });
    expect(
      await sendAtomicBatch(rpc, intent, legs, account, vi.fn(), vi.fn()),
    ).toBeNull();
    expect(rpc.calls.some((call) => call.method === "wallet_sendCalls")).toBe(
      false,
    );
  });

  it("sends every leg as one atomic batch and records the shared hash", async () => {
    const rpc = wallet({
      wallet_getCapabilities: () => supported,
      wallet_sendCalls: () => ({ id: "batch-1" }),
      wallet_getCallsStatus: () => ({
        status: 200,
        receipts: [{ transactionHash: "0xbatch" }],
      }),
    });
    const sent = vi.fn();
    const hashes = await sendAtomicBatch(
      rpc,
      intent,
      legs,
      account,
      vi.fn(),
      sent,
    );
    expect(hashes).toEqual(["0xbatch"]);
    expect(sent.mock.calls).toEqual([
      [0, "0xbatch"],
      [1, "0xbatch"],
      [2, "0xbatch"],
    ]);
    const request = rpc.calls.find(
      (call) => call.method === "wallet_sendCalls",
    );
    const batch = (request?.params?.[0] ?? {}) as {
      atomicRequired: boolean;
      chainId: string;
      calls: Array<{ to: string; data: string }>;
    };
    expect(batch.atomicRequired).toBe(true);
    expect(batch.chainId).toBe("0x2105");
    expect(batch.calls).toHaveLength(3);
    for (const call of batch.calls) {
      expect(call.to).toBe("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913");
      expect(call.data.startsWith("0xa9059cbb")).toBe(true); // ERC-20 transfer
    }
  });

  it("never falls back after the buyer declines", async () => {
    const rpc = wallet({
      wallet_getCapabilities: () => supported,
      wallet_sendCalls: () => {
        throw Object.assign(new Error("rejected"), { code: 4001 });
      },
    });
    await expect(
      sendAtomicBatch(rpc, intent, legs, account, vi.fn(), vi.fn()),
    ).rejects.toThrow("rejected");
  });

  it("falls back when the wallet refuses atomic execution before submitting", async () => {
    const rpc = wallet({
      wallet_getCapabilities: () => supported,
      wallet_sendCalls: () => {
        throw Object.assign(new Error("atomic not supported"), { code: 5750 });
      },
    });
    expect(
      await sendAtomicBatch(rpc, intent, legs, account, vi.fn(), vi.fn()),
    ).toBeNull();
  });

  it("reports a failed batch as unpaid", async () => {
    const rpc = wallet({
      wallet_getCapabilities: () => supported,
      wallet_sendCalls: () => "batch-2",
      wallet_getCallsStatus: () => ({ status: 500 }),
    });
    await expect(
      sendAtomicBatch(rpc, intent, legs, account, vi.fn(), vi.fn()),
    ).rejects.toThrow(/Nothing was paid/);
  });
});

describe("waiting for the wallet to be idle", () => {
  let counts: { latest: number; pending: number };
  beforeEach(() => {
    vi.useFakeTimers();
    counts = { latest: 7, pending: 7 };
    (window as unknown as { ethereum: unknown }).ethereum = {
      request: async ({
        method,
        params,
      }: {
        method: string;
        params: string[];
      }) => {
        if (method !== "eth_getTransactionCount")
          throw new Error(`unexpected ${method}`);
        return `0x${counts[params[1] as "latest" | "pending"].toString(16)}`;
      },
    };
  });
  afterEach(() => {
    vi.useRealTimers();
    delete (window as unknown as { ethereum?: unknown }).ethereum;
  });

  it("returns at once when nothing is in flight", async () => {
    await expect(waitUntilWalletIdle(account)).resolves.toBeUndefined();
  });

  it("waits for an unconfirmed transaction to mine before letting a payment start", async () => {
    counts.pending = 8; // broadcast, answer lost, not yet mined
    let done = false;
    const idle = waitUntilWalletIdle(account).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(4000);
    expect(done).toBe(false);
    counts.latest = 8; // it mined
    await vi.advanceTimersByTimeAsync(2000);
    await idle;
    expect(done).toBe(true);
  });

  it("gives up with a clear message if the transaction never mines", async () => {
    counts.pending = 9;
    const idle = waitUntilWalletIdle(account, 6000);
    const assertion = expect(idle).rejects.toThrow(/still pending/);
    await vi.advanceTimersByTimeAsync(10000);
    await assertion;
  });
});

describe("connecting a wallet to a network", () => {
  const base = {
    chainId: 84532,
    name: "Base Sepolia",
    rpcUrl: "https://sepolia.base.org",
    testnet: true,
  } as never;

  it("connects first, then switches, and accepts any spelling of the chain id", async () => {
    let current = "0x1";
    const rpc = wallet({
      eth_requestAccounts: () => [account],
      wallet_switchEthereumChain: () => {
        current = "0x14A34"; // upper-case hex, as some wallets report it
        return null;
      },
      eth_chainId: () => current,
    });
    const found = await connectEvmWallet(base, {
      id: "phantom",
      name: "Phantom",
      provider: rpc,
    });
    expect(found).toBe(account);
    const order = rpc.calls.map((c) => c.method);
    expect(order.indexOf("eth_requestAccounts")).toBeLessThan(
      order.indexOf("wallet_switchEthereumChain"),
    );
  });

  it("says which network the wallet is on when it will not switch", async () => {
    vi.useFakeTimers();
    const rpc = wallet({
      eth_requestAccounts: () => [account],
      wallet_switchEthereumChain: () => null,
      eth_chainId: () => "0x1",
    });
    const result = connectEvmWallet(base, {
      id: "phantom",
      name: "Phantom",
      provider: rpc,
    });
    const expectation = expect(result).rejects.toThrow(
      /network 0x1, not Base Sepolia/,
    );
    await vi.advanceTimersByTimeAsync(5000);
    await expectation;
    vi.useRealTimers();
  });
});

describe("a wallet batch whose answer is lost", () => {
  it("records the request before sending, and keeps the record if the answer never comes", async () => {
    const saves: unknown[] = [];
    const rpc = wallet({
      wallet_getCapabilities: () => supported,
      wallet_sendCalls: () => {
        throw new Error("connection lost");
      },
    });
    await expect(
      sendAtomicBatch(rpc, intent, legs, account, vi.fn(), vi.fn(), {
        save: (b) => saves.push(b),
      }),
    ).rejects.toThrow(/connection lost/);
    expect(saves).toEqual([{}]); // marker kept: the wallet may still send it
  });

  it("never sends a second batch while the first one's reference is unknown", async () => {
    const rpc = wallet({ wallet_getCapabilities: () => supported });
    await expect(
      sendAtomicBatch(rpc, intent, legs, account, vi.fn(), vi.fn(), {
        saved: {},
        save: vi.fn(),
      }),
    ).rejects.toThrow(/earlier payment request/);
    expect(rpc.calls.some((c) => c.method === "wallet_sendCalls")).toBe(false);
  });

  it("follows a saved batch reference instead of sending again", async () => {
    const sent = vi.fn();
    const rpc = wallet({
      wallet_getCallsStatus: () => ({
        status: 200,
        receipts: [{ transactionHash: "0xbatch" }],
      }),
    });
    const hashes = await sendAtomicBatch(
      rpc,
      intent,
      legs,
      account,
      vi.fn(),
      sent,
      {
        saved: { id: "batch-1" },
        save: vi.fn(),
      },
    );
    expect(hashes).toEqual(["0xbatch"]);
    expect(rpc.calls.some((c) => c.method === "wallet_sendCalls")).toBe(false);
    expect(sent).toHaveBeenCalledTimes(3);
  });

  it("clears the record when the buyer declines, since nothing was sent", async () => {
    const saves: unknown[] = [];
    const rpc = wallet({
      wallet_getCapabilities: () => supported,
      wallet_sendCalls: () => {
        throw Object.assign(new Error("rejected"), { code: 4001 });
      },
    });
    await expect(
      sendAtomicBatch(rpc, intent, legs, account, vi.fn(), vi.fn(), {
        save: (b) => saves.push(b),
      }),
    ).rejects.toThrow(/rejected/);
    expect(saves).toEqual([{}, undefined]);
  });
});

describe("a wallet batch that failed for good", () => {
  it("forgets the failed batch, so a retry can pay afresh", async () => {
    const saves: unknown[] = [];
    const rpc = wallet({ wallet_getCallsStatus: () => ({ status: 500 }) });
    await expect(
      sendAtomicBatch(rpc, intent, legs, account, vi.fn(), vi.fn(), {
        saved: { id: "batch-1" },
        save: (b) => saves.push(b),
      }),
    ).rejects.toThrow(/Nothing was paid/);
    expect(saves).toEqual([undefined]);
  });
});

describe("withConfirmDeadline", () => {
  afterEach(() => vi.useRealTimers());

  it("gives up on a transaction that never confirms with the still-confirming error", async () => {
    vi.useFakeTimers();
    const stalled = new Promise<never>(() => {});
    const result = expect(withConfirmDeadline(stalled)).rejects.toThrow(
      /still confirming. Do not pay again/,
    );
    await vi.advanceTimersByTimeAsync(CONFIRM_DEADLINE_MS);
    await result;
    expect(vi.getTimerCount()).toBe(0);
  });

  it("passes through a confirmation that arrives in time and clears its timer", async () => {
    vi.useFakeTimers();
    await expect(withConfirmDeadline(Promise.resolve("receipt"))).resolves.toBe(
      "receipt",
    );
    expect(vi.getTimerCount()).toBe(0);
  });
});
