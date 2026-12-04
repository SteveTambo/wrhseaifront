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

const router = new Interface([
  "function settle(bytes32 intentHash,address payer,uint256 total,uint256 expiry,address[] recipients,uint256[] amounts,bytes signature)",
]);
const quoteTypes = {
  Checkout: [
    { name: "intentHash", type: "bytes32" },
    { name: "payer", type: "address" },
    { name: "token", type: "address" },
    { name: "total", type: "uint256" },
    { name: "expiry", type: "uint256" },
    { name: "payoutsHash", type: "bytes32" },
  ],
};

export function validateArcQuote(
  intent: EvmIntent,
  {
    routerAddress,
    authorizerAddress,
    payer,
    now = Date.now(),
  }: {
    routerAddress: string;
    authorizerAddress: string;
    payer: string;
    now?: number;
  },
) {
  if (!routerAddress || !authorizerAddress)
    throw new Error(
      "Trusted Arc router and quote-authorizer configuration is required.",
    );
  if (intent.chainId !== 5042002 || intent.chain !== "evm:5042002")
    throw new Error("Arc checkout is pinned to Arc Testnet.");
  if (
    !intent.paymentContract ||
    getAddress(intent.paymentContract) !== getAddress(routerAddress)
  )
    throw new Error("The Arc quote uses an untrusted payment router.");
  if (intent.paymentMode !== "arc-router" || !intent.routerCallData)
    throw new Error("The Arc quote is missing its router payment call.");
  if (
    getAddress(intent.tokenIdentifier) !==
    "0x3600000000000000000000000000000000000000"
  )
    throw new Error("The Arc quote does not use Circle's Arc Testnet USDC.");
  if (getAddress(intent.payer) !== getAddress(payer))
    throw new Error("The Arc quote is bound to a different wallet.");
  if (!/^\d+$/.test(intent.amountUnits) || BigInt(intent.amountUnits) <= 0n)
    throw new Error("The Arc quote has an invalid total.");
  if (
    !Number.isFinite(Date.parse(intent.expiresAt)) ||
    Date.parse(intent.expiresAt) <= now
  )
    throw new Error("The Arc quote is expired or has an invalid expiry.");

  const decoded = router.decodeFunctionData("settle", intent.routerCallData);
  const [
    intentHash,
    quotePayer,
    total,
    expiry,
    rawRecipients,
    rawAmounts,
    signature,
  ] = decoded;
  if (String(intentHash).toLowerCase() !== id(intent.intentId).toLowerCase())
    throw new Error("The Arc router call is not bound to this WRHSE intent.");
  if (
    getAddress(quotePayer) !== getAddress(payer) ||
    BigInt(total) !== BigInt(intent.amountUnits)
  )
    throw new Error(
      "The Arc router call does not match the quote payer or total.",
    );
  if (
    BigInt(expiry) !== BigInt(Math.floor(Date.parse(intent.expiresAt) / 1000))
  )
    throw new Error(
      "The Arc router call expiry does not match the displayed expiry.",
    );

  const recipients = [...rawRecipients].map(getAddress);
  const amounts = [...rawAmounts].map((amount) => BigInt(amount));
  if (
    recipients.length !== intent.transfers.length ||
    amounts.length !== intent.transfers.length ||
    recipients.some(
      (recipient, index) =>
        recipient === ZeroAddress ||
        recipients.indexOf(recipient) !== index ||
        recipient !== getAddress(intent.transfers[index].to) ||
        amounts[index] !== BigInt(intent.transfers[index].amountUnits),
    ) ||
    amounts.reduce((sum, amount) => sum + amount, 0n) !==
      BigInt(intent.amountUnits)
  )
    throw new Error("The Arc router payouts do not match the displayed quote.");

  const displayCents = Math.round(intent.breakdown.total * 100);
  if (
    !Number.isSafeInteger(displayCents) ||
    BigInt(displayCents) * 10_000n !== BigInt(intent.amountUnits)
  )
    throw new Error(
      "The signed Arc total does not match the displayed checkout total.",
    );

  const payoutsHash = keccak256(
    AbiCoder.defaultAbiCoder().encode(
      ["address[]", "uint256[]"],
      [recipients, amounts],
    ),
  );
  const recoveredAuthorizer = verifyTypedData(
    {
      name: "WRHSE Arc Settlement",
      version: "1",
      chainId: intent.chainId,
      verifyingContract: getAddress(routerAddress),
    },
    quoteTypes,
    {
      intentHash: String(intentHash),
      payer: getAddress(quotePayer),
      token: getAddress(intent.tokenIdentifier),
      total: BigInt(total),
      expiry: BigInt(expiry),
      payoutsHash,
    },
    String(signature),
  );
  if (recoveredAuthorizer !== getAddress(authorizerAddress))
    throw new Error(
      "The Arc quote signature does not match the trusted authorizer.",
    );
}
