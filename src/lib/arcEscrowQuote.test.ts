import { describe, expect, it } from "vitest";
import { AbiCoder, Interface, Wallet, id, keccak256 } from "ethers";
import type { EvmIntent } from "../api/multichainApi";
import { validateArcEscrowQuote } from "./arcEscrowQuote";

const unitType =
  "tuple(bytes32 id,uint8 kind,bytes32 codeHash,uint64 deadline,address[] recipients,uint256[] amounts)";
const contract = "0x1111111111111111111111111111111111111111";
const fund = new Interface([
  `function fund(bytes32 intentId,address payer,uint256 total,uint64 expiry,uint64 buffer,uint32 policyVersion,${unitType}[] quotedUnits,bytes signature)`,
]);

async function fixture() {
  const signer = new Wallet(id("test quote signer")),
    payer = new Wallet(id("test payer")).address,
    recipient = new Wallet(id("test recipient")).address;
  const token = "0x3600000000000000000000000000000000000000";
  const expiry = Math.floor(Date.now() / 1000) + 600,
    intentId = "evm:5042002:test";
  const units = [
    {
      id: id("unit"),
      kind: 0,
      codeHash: id("code"),
      deadline: expiry + 86400,
      recipients: [recipient],
      amounts: [1000000n],
    },
  ];
  const types = {
    EscrowQuote: [
      { name: "intentId", type: "bytes32" },
      { name: "payer", type: "address" },
      { name: "token", type: "address" },
      { name: "total", type: "uint256" },
      { name: "expiry", type: "uint64" },
      { name: "buffer", type: "uint64" },
      { name: "policyVersion", type: "uint32" },
      { name: "unitsHash", type: "bytes32" },
    ],
  };
  const unitsHash = keccak256(
    AbiCoder.defaultAbiCoder().encode([`${unitType}[]`], [units]),
  );
  const signature = await signer.signTypedData(
    {
      name: "WRHSE Arc Escrow",
      version: "1",
      chainId: 5042002,
      verifyingContract: contract,
    },
    types,
    {
      intentId: id(intentId),
      payer,
      token,
      total: 1000000n,
      expiry,
      buffer: 86400,
      policyVersion: 1,
      unitsHash,
    },
  );
  const intent = {
    intentId,
    chainId: 5042002,
    chain: "evm:5042002",
    paymentMode: "arc-escrow",
    paymentContract: contract,
    tokenIdentifier: token,
    payer,
    amountUnits: "1000000",
    expiresAt: new Date(expiry * 1000).toISOString(),
    breakdown: { total: 1 },
    transfers: [{ to: recipient, amountUnits: "1000000" }],
    escrowCallData: fund.encodeFunctionData("fund", [
      id(intentId),
      payer,
      1000000n,
      expiry,
      86400,
      1,
      units,
      signature,
    ]),
  } as EvmIntent;
  return { intent, pins: { contract, authorizer: signer.address, payer } };
}

describe("Arc escrow quote validation", () => {
  it("checks the signed fund call and rejects substituted pins or displayed payouts", async () => {
    const { intent, pins } = await fixture();
    expect(() => validateArcEscrowQuote(intent, pins)).not.toThrow();
    expect(() =>
      validateArcEscrowQuote(intent, {
        ...pins,
        authorizer: new Wallet(id("other signer")).address,
      }),
    ).toThrow();
    expect(() =>
      validateArcEscrowQuote(intent, {
        ...pins,
        contract: new Wallet(id("other contract")).address,
      }),
    ).toThrow();
    expect(() =>
      validateArcEscrowQuote(
        {
          ...intent,
          transfers: [{ ...intent.transfers[0], amountUnits: "2" }],
        },
        pins,
      ),
    ).toThrow();
    expect(() =>
      validateArcEscrowQuote(intent, { ...pins, now: Date.now() + 1000000 }),
    ).toThrow();
  });
});
