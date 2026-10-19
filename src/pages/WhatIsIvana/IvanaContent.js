import i18n from "../../i18n";
import "../../i18n/lazy";
const IVANA_POINTS = [
  {
    title: i18n.t("pagesText.ivanaContent.aPaymentEngineNotA"),
    body: i18n.t("pagesText.ivanaContent.ivanaWorksOutWhatA"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.manyMerchantsKeptApart"),
    body: i18n.t("pagesText.ivanaContent.everyMerchantIsItsOwn"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.paidInWhatBuyersAlready"),
    body: i18n.t("pagesText.ivanaContent.usdcUsdtOrHbxApproved"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.everyPartyPaidInThe"),
    body: i18n.t("pagesText.ivanaContent.theMerchantTheVatThe"),
  },
];

// Matches ivanaservertenant's README "How a payment works": intent, AML
// check, build, verify, plus the reconciler. Keep in step.
const PAYMENT_STEPS = [
  {
    title: i18n.t("pagesText.ivanaContent.createAnIntent"),
    body: i18n.t("pagesText.ivanaContent.wrhseSServerSendsIvana"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.screenTheWallet"),
    body: i18n.t("pagesText.ivanaContent.beforeAnythingIsBuiltThe"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.buildTheTransaction"),
    body: i18n.t("pagesText.ivanaContent.oneTransferLegPerDestination"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.signOnce"),
    body: i18n.t("pagesText.ivanaContent.theBuyerApprovesTheExact"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.verifyOnChain"),
    body: i18n.t("pagesText.ivanaContent.ivanaReReadsTheConfirmed"),
  },
];

// The setup path. Matches the dashboard (Wallets & mints, APIs with
// password-confirmed rotation) and AccountPayments.jsx on WRHSE.
// Matches ivanaservertenant's README "In person (Solana Pay)" and the
// checkout SDK's Solana Pay section. Keep in step.
const SCAN_STEPS = [
  {
    title: i18n.t("pagesText.ivanaContent.showTheCode"),
    body: i18n.t("pagesText.ivanaContent.checkoutShowsASolanaPay"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.scanWithAPhone"),
    body: i18n.t("pagesText.ivanaContent.phantomSolflareOrAnyWallet"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.approveInTheWallet"),
    body: i18n.t("pagesText.ivanaContent.ivanaScreensTheScanningWallet"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.settledOnChain"),
    body: i18n.t("pagesText.ivanaContent.theTransactionCarriesAReference"),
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
    title: i18n.t("pagesText.ivanaContent.registerYourBusinessOnIvana"),
    body: i18n.t("pagesText.ivanaContent.signUpAtIvanabetaHabixgroup"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.setYourTreasuryWallet"),
    body: i18n.t("pagesText.ivanaContent.underWalletsMintsAddThe"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.issueYourTenantApiKey"),
    body: i18n.t("pagesText.ivanaContent.onTheApisPageIssue"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.pasteItIntoWrhse"),
    body: i18n.t("pagesText.ivanaContent.signedInToWrhseOpen"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.rotateWheneverYouNeedTo"),
    body: i18n.t("pagesText.ivanaContent.rotatingOnIvanaAsksFor"),
  },
];

const SAFEGUARDS = [
  {
    title: i18n.t("pagesText.ivanaContent.keysStoredAsHashes"),
    body: i18n.t("pagesText.ivanaContent.apiKeysAreKeptOnly"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.screenedBeforeItSBuilt"),
    body: i18n.t("pagesText.ivanaContent.everyPayingWalletPassesThe"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.oneSignatureOneOrder"),
    body: i18n.t("pagesText.ivanaContent.theDatabaseRefusesToLet"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.paidButTabClosed"),
    body: i18n.t("pagesText.ivanaContent.ifAPaymentConfirmsOn"),
  },
];

// Matches ivanaservertenant's evm/README and the storefront's EVM checkout
// (Phantom-only picker, USDC only). Keep in step.
const CHAIN_STEPS = [
  {
    title: i18n.t("pagesText.ivanaContent.connectPhantom"),
    body: i18n.t("pagesText.ivanaContent.phantomHoldsASolanaAccount"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.pickANetwork"),
    body: i18n.t("pagesText.ivanaContent.solanaIsSelectedByDefault"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.approveEachShare"),
    body: i18n.t("pagesText.ivanaContent.eachShareIsAStandard"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.checkedTransferByTransfer"),
    body: i18n.t("pagesText.ivanaContent.ivanaReadsTheTokenS"),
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
    title: i18n.t("pagesText.ivanaContent.home"),
    body: i18n.t("pagesText.ivanaContent.revenueTransactionsVatAndUnique"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.orders"),
    body: i18n.t("pagesText.ivanaContent.everyPaymentWithItsVat"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.vatAndSupplierPayouts"),
    body: i18n.t("pagesText.ivanaContent.theSettlementLegsOfEach"),
  },
  {
    title: i18n.t("pagesText.ivanaContent.logsAndAssistant"),
    body: i18n.t("pagesText.ivanaContent.sanctionedWalletFlagsAndApi"),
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
