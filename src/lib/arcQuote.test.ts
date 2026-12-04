import { AbiCoder, Interface, Wallet, id, keccak256 } from "ethers";
import { describe, expect, it } from "vitest";
import type { EvmIntent } from "../api/multichainApi";
import { validateArcQuote } from "./arcQuote";

const auth = new Wallet(`0x${"1".padStart(64, "0")}`);
const payer = "0x1111111111111111111111111111111111111111";
const routerAddress = "0x2222222222222222222222222222222222222222";
const recipients = [
  "0x3333333333333333333333333333333333333333",
  "0x4444444444444444444444444444444444444444",
];
const amounts = [7_000_000n, 3_000_000n];
const total = 10_000_000n;
const usdc = "0x3600000000000000000000000000000000000000";
const intentId = "evm:5042002:00000000-0000-4000-8000-000000000001";
const router = new Interface([
  "function settle(bytes32 intentHash,address payer,uint256 total,uint256 expiry,address[] recipients,uint256[] amounts,bytes signature)",
]);
const types = {
  Checkout: [
    { name: "intentHash", type: "bytes32" },
    { name: "payer", type: "address" },
    { name: "token", type: "address" },
    { name: "total", type: "uint256" },
    { name: "expiry", type: "uint256" },
    { name: "payoutsHash", type: "bytes32" },
  ],
};

async function createIntent(): Promise<EvmIntent> {
  const expiry = BigInt(Math.floor(Date.now() / 1000) + 60);
  const payoutsHash = keccak256(
    AbiCoder.defaultAbiCoder().encode(
      ["address[]", "uint256[]"],
      [recipients, amounts],
    ),
  );
  const signature = await auth.signTypedData(
    {
      name: "WRHSE Arc Settlement",
      version: "1",
      chainId: 5042002,
      verifyingContract: routerAddress,
    },
    types,
    {
      intentHash: id(intentId),
      payer,
      token: usdc,
      total,
      expiry,
      payoutsHash,
    },
  );
  return {
    intentId,
    chain: "evm:5042002",
    chainId: 5042002,
    checkoutToken: "test-checkout-token",
    expiresAt: new Date(Number(expiry) * 1000).toISOString(),
    status: "pending",
    amountUnits: total.toString(),
    payer,
    tokenIdentifier: usdc,
    paymentContract: routerAddress,
    routerCallData: router.encodeFunctionData("settle", [
      id(intentId),
      payer,
      total,
      expiry,
      recipients,
      amounts,
      signature,
    ]),
    paymentMode: "arc-router",
    confirmationPolicy: "deterministic",
    transfers: recipients.map((to, index) => ({
      to,
      amountUnits: amounts[index].toString(),
    })),
    breakdown: {
      netAmount: 10,
      vatAmount: 0,
      transactionFee: 0,
      total: 10,
      currency: "USDC",
      supplierAmounts: [],
    },
    catalogItems: [
      {
        productId: "test",
        title: "Test item",
        quantity: 1,
        unitPriceUsdc: 10,
      },
    ],
  };
}

describe("Arc quote validation", () => {
  it("verifies the pinned router, authorizer signature, payer, payouts and displayed total", async () => {
    const intent = await createIntent();
    expect(() =>
      validateArcQuote(intent, {
        routerAddress,
        authorizerAddress: auth.address,
        payer,
      }),
    ).not.toThrow();
  });

  it("rejects an untrusted router or quote signer", async () => {
    const intent = await createIntent();
    expect(() =>
      validateArcQuote(intent, {
        routerAddress: "0x5555555555555555555555555555555555555555",
        authorizerAddress: auth.address,
        payer,
      }),
    ).toThrow(/untrusted payment router/);
    expect(() =>
      validateArcQuote(intent, {
        routerAddress,
        authorizerAddress: "0x5555555555555555555555555555555555555555",
        payer,
      }),
    ).toThrow(/trusted authorizer/);
  });

  it("rejects a mismatch between the signed amount and checkout display", async () => {
    const intent = await createIntent();
    expect(() =>
      validateArcQuote(
        {
          ...intent,
          breakdown: { ...intent.breakdown, total: 11 },
        },
        {
          routerAddress,
          authorizerAddress: auth.address,
          payer,
        },
      ),
    ).toThrow(/displayed checkout total/);
  });
});
