import {
  AbiCoder,
  Interface,
  ZeroAddress,
  getAddress,
  id,
  keccak256,
  verifyTypedData,
} from "ethers";
import type { EvmIntent } from "../api/multichainApi";

const unitType =
  "tuple(bytes32 id,uint8 kind,bytes32 codeHash,uint64 deadline,address[] recipients,uint256[] amounts)";
const escrow = new Interface([
  `function fund(bytes32 intentId,address payer,uint256 total,uint64 expiry,uint64 buffer,uint32 policyVersion,${unitType}[] quotedUnits,bytes signature)`,
]);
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

// Validate the exact signed fund call before requesting any wallet approval.
export function validateArcEscrowQuote(
  intent: EvmIntent,
  pins: {
    contract: string;
    authorizer: string;
    payer: string;
    now?: number;
  },
) {
  if (
    !pins.contract ||
    !pins.authorizer ||
    intent.paymentMode !== "arc-escrow" ||
    !intent.escrowCallData ||
    !intent.paymentContract ||
    intent.chainId !== 5042002 ||
    intent.chain !== "evm:5042002" ||
    getAddress(intent.paymentContract) !== getAddress(pins.contract) ||
    getAddress(intent.tokenIdentifier) !==
      "0x3600000000000000000000000000000000000000" ||
    getAddress(intent.payer) !== getAddress(pins.payer)
  )
    throw new Error("Untrusted Arc escrow quote.");
  const [intentId, payer, total, expiry, buffer, version, rawUnits, signature] =
    escrow.decodeFunctionData("fund", intent.escrowCallData);
  const expiryMs = Date.parse(intent.expiresAt);
  if (
    String(intentId).toLowerCase() !== id(intent.intentId).toLowerCase() ||
    getAddress(payer) !== getAddress(pins.payer) ||
    BigInt(total) !== BigInt(intent.amountUnits) ||
    BigInt(total) <= 0n ||
    !Number.isFinite(expiryMs) ||
    expiryMs <= (pins.now ?? Date.now()) ||
    BigInt(expiry) !== BigInt(Math.floor(expiryMs / 1000)) ||
    BigInt(buffer) < 86400n ||
    BigInt(version) !== 1n ||
    !rawUnits.length ||
    rawUnits.length > 200
  )
    throw new Error("Invalid Arc escrow terms.");
  const unitIds = new Set<string>();
  const payouts = new Map<string, bigint>();
  let sum = 0n;
  for (const unit of rawUnits) {
    const unitId = String(unit.id).toLowerCase();
    if (
      unitIds.has(unitId) ||
      /^0x0{64}$/.test(unitId) ||
      /^0x0{64}$/.test(String(unit.codeHash)) ||
      BigInt(unit.kind) > 1n ||
      BigInt(unit.deadline) <= BigInt(expiry) ||
      !unit.recipients.length ||
      unit.recipients.length > 16 ||
      unit.recipients.length !== unit.amounts.length
    )
      throw new Error("Invalid Arc escrow unit.");
    unitIds.add(unitId);
    const recipients = new Set<string>();
    for (let i = 0; i < unit.recipients.length; i++) {
      const recipient = getAddress(unit.recipients[i]);
      const amount = BigInt(unit.amounts[i]);
      if (
        recipient === ZeroAddress ||
        recipient === getAddress(pins.contract) ||
        recipients.has(recipient) ||
        amount <= 0n
      )
        throw new Error("Invalid Arc escrow payout.");
      recipients.add(recipient);
      payouts.set(recipient, (payouts.get(recipient) ?? 0n) + amount);
      sum += amount;
    }
  }
  const cents = Math.round(intent.breakdown.total * 100);
  if (
    sum !== BigInt(total) ||
    !Number.isSafeInteger(cents) ||
    BigInt(cents) * 10000n !== BigInt(total)
  )
    throw new Error("Arc escrow total does not match checkout.");
  const unitsHash = keccak256(
    AbiCoder.defaultAbiCoder().encode([`${unitType}[]`], [rawUnits]),
  );
  const signer = verifyTypedData(
    {
      name: "WRHSE Arc Escrow",
      version: "1",
      chainId: intent.chainId,
      verifyingContract: pins.contract,
    },
    types,
    {
      intentId,
      payer,
      token: intent.tokenIdentifier,
      total,
      expiry,
      buffer,
      policyVersion: version,
      unitsHash,
    },
    signature,
  );
  if (signer !== getAddress(pins.authorizer))
    throw new Error("Untrusted Arc escrow signer.");
  const displayed = new Map<string, bigint>();
  for (const transfer of intent.transfers) {
    const recipient = getAddress(transfer.to);
    displayed.set(
      recipient,
      (displayed.get(recipient) ?? 0n) + BigInt(transfer.amountUnits),
    );
  }
  if (
    displayed.size !== payouts.size ||
    [...payouts].some(
      ([recipient, amount]) => displayed.get(recipient) !== amount,
    )
  )
    throw new Error("Arc escrow payouts do not match checkout.");
}
