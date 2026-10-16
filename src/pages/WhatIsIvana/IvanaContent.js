const IVANA_POINTS = [
  {
    title: "A payment engine, not a wallet",
    body: "IVANA works out what a payment should be, builds it, and checks afterwards that it happened. It never holds a balance, a float or anybody's keys, so there is nothing sitting in it to lose.",
  },
  {
    title: "Many merchants, kept apart",
    body: "Every merchant is its own tenant, with its own wallets, its own API key and its own records. Marketplaces like WRHSE and Cradle plug in the same way, and one tenant can never read another's payments.",
  },
  {
    title: "Paid in what buyers already hold",
    body: "USDC, USDT or $HBX, approved from the buyer's own Solana wallet. Settlement takes seconds and costs a fraction of a cent in network fees. Buyers with Phantom can also pay in USDC on Base or Polygon.",
  },
  {
    title: "Every party paid in the same moment",
    body: "The merchant, the VAT, the platform fee and any consignment supplier each get their own leg of one transaction. Nobody waits on a payout run to receive their share.",
  },
];

// Matches ivanaservertenant's README "How a payment works": intent, AML
// check, build, verify, plus the reconciler. Keep in step.
const PAYMENT_STEPS = [
  {
    title: "Create an intent",
    body: "WRHSE's server sends IVANA the cart along with the merchant's tenant API key. IVANA prices it itself: items, VAT, the platform fee and any supplier payouts. It returns an intent that expires. From then on the intent ID is all the browser holds, and the key never leaves the server.",
  },
  {
    title: "Screen the wallet",
    body: "Before anything is built, the buyer's wallet is checked against the sanctioned-wallet blocklist. A match is refused, and the attempt is written to the merchant's AML log.",
  },
  {
    title: "Build the transaction",
    body: "One transfer leg per destination, paid to the wallets in the merchant's own IVANA settings rather than anything the browser sends. It comes back unsigned, with the buyer paying the network fee.",
  },
  {
    title: "Sign once",
    body: "The buyer approves the exact total in Phantom, Solflare or their Android wallet. That one signature moves every leg, and the transaction settles on Solana in seconds.",
  },
  {
    title: "Verify on chain",
    body: "IVANA re-reads the confirmed transaction and checks each leg's real balance change against the intent. Only then does WRHSE record the order. A signature can settle exactly one intent, never two.",
  },
];

// The setup path. Matches the dashboard (Wallets & mints, APIs with
// password-confirmed rotation) and AccountPayments.jsx on WRHSE.
// Matches ivanaservertenant's README "In person (Solana Pay)" and the
// checkout SDK's Solana Pay section. Keep in step.
const SCAN_STEPS = [
  {
    title: "Show the code",
    body: "Checkout shows a Solana Pay code for this exact order. Nothing is built until a wallet scans it, and a code pays its order once.",
  },
  {
    title: "Scan with a phone",
    body: "Phantom, Solflare or any wallet that supports Solana Pay reads the code and asks IVANA for the payment. The wallet shows the merchant's name before anything is signed.",
  },
  {
    title: "Approve in the wallet",
    body: "IVANA screens the scanning wallet and builds the same one-signature transaction as browser checkout, every leg included. The buyer approves it on their phone.",
  },
  {
    title: "Settled on chain",
    body: "The transaction carries a reference key derived from the order, so the screen finds it seconds after it confirms and IVANA checks every leg. If the screen has been closed, IVANA still settles it.",
  },
];

const SCAN_USES = [
  "Desktop checkout on WRHSE",
  "Market stalls",
  "Pop-up stores",
  "Event doors",
];

const SCAN_SNIPPET = `// Put this in a QR code
const url = checkout.solanaPayUrl(intentId, "USDC");

// Resolves once the buyer has paid and IVANA has verified it
const { signature } = await checkout.waitForSolanaPayment({
  intentId,
  paymentMethod: "USDC",
});`;

const KEY_STEPS = [
  {
    title: "Register your business on IVANA",
    body: "Sign up at ivanabeta.habixgroup.top with your business name and email, then confirm the address from the email IVANA sends. That creates your tenant.",
  },
  {
    title: "Set your treasury wallet",
    body: "Under Wallets & mints, add the Solana wallet your sales should settle to. Every wallet on that page has to be distinct. If you sell consignment items, set the supplier payout rate there too. Payments can't settle without a treasury wallet, so do this first. To accept USDC on Base and Polygon as well, add one EVM receiving address there too.",
  },
  {
    title: "Issue your tenant API key",
    body: "On the APIs page, issue the key and copy it straight away. It's shown exactly once: IVANA keeps only a hash of it, so even IVANA can't show it to you again. Put it in a password manager.",
  },
  {
    title: "Paste it into WRHSE",
    body: "Signed in to WRHSE, open Payments setup from the account menu and paste the key. WRHSE asks IVANA which tenant it belongs to, then stores it encrypted against your account. From then on it shows only a masked preview.",
  },
  {
    title: "Rotate whenever you need to",
    body: "Rotating on IVANA asks for your dashboard password. The old key stops working the moment the new one is issued, so paste the new key into WRHSE's Payments setup straight away.",
  },
];

const SAFEGUARDS = [
  {
    title: "Keys stored as hashes",
    body: "API keys are kept only as HMACs, and tenant secrets are encrypted at rest with AES-256-GCM. A copy of the database doesn't hand anyone a working key.",
  },
  {
    title: "Screened before it's built",
    body: "Every paying wallet passes the sanctioned-wallet blocklist before a transaction exists. Each blocked attempt is logged with the wallet, the reason, the source and the step where it was stopped.",
  },
  {
    title: "One signature, one order",
    body: "The database refuses to let one on-chain payment settle two intents. Replaying a transaction can't buy anything twice.",
  },
  {
    title: "Paid but tab closed?",
    body: "If a payment confirms on chain but the buyer leaves before it's verified, IVANA's reconciler finds and settles it, so a paid order isn't lost.",
  },
];

// Matches ivanaservertenant's evm/README and the storefront's EVM checkout
// (Phantom-only picker, USDC only). Keep in step.
const CHAIN_STEPS = [
  {
    title: "Connect Phantom",
    body: "Phantom holds a Solana account and an EVM account under one wallet. With Phantom connected, checkout offers Base and Polygon beside Solana. Solflare and the Android wallet stay on Solana.",
  },
  {
    title: "Pick a network",
    body: "Solana is selected by default. Choosing Base or Polygon connects Phantom's EVM account and switches it to that network. Those networks take USDC only, so $HBX is not offered there.",
  },
  {
    title: "Approve each share",
    body: "Each share is a standard USDC transfer from the buyer's wallet: the store, any supplier, the VAT and the platform fee. No custom contract is involved. Where the wallet can bundle the transfers, it asks once; otherwise it asks once per share.",
  },
  {
    title: "Checked transfer by transfer",
    body: "IVANA reads the token's own records and counts each transfer once, for one order only. If a payment stops part-way or arrives after the quote expired, no order is made and the merchant sees it as a refund to make.",
  },
];

const CHAIN_CHIPS = [
  "USDC only",
  "Base",
  "Polygon",
  "Phantom",
  "One 0x address",
];

const DASHBOARD_POINTS = [
  {
    title: "Home",
    body: "Revenue, transactions, VAT and unique buyers, with seven-day trends and your latest AML flags.",
  },
  {
    title: "Orders",
    body: "Every payment with its VAT, platform fee and supplier payouts, the network it was paid on, and a link to its transaction on that network's explorer.",
  },
  {
    title: "VAT and supplier payouts",
    body: "The settlement legs of each order, filterable by status, ready for your accountant.",
  },
  {
    title: "Logs and assistant",
    body: "Sanctioned-wallet flags and API request logs for your account, plus an assistant that answers setup questions.",
  },
];

export {
  IVANA_POINTS,
  PAYMENT_STEPS,
  SCAN_STEPS,
  SCAN_USES,
  SCAN_SNIPPET,
  KEY_STEPS,
  SAFEGUARDS,
  CHAIN_STEPS,
  CHAIN_CHIPS,
  DASHBOARD_POINTS,
};
