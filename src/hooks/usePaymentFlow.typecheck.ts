import usePaymentFlow from "./usePaymentFlow";

/*
 * Payment behavior characterization stays in usePaymentFlow.test.jsx:
 * preconditions/intent access (missing checkout token, changed wallet, expired
 * intent), cart and quote changes (deleted product, changed cart, repricing),
 * wallet submission (stage, rejection, blockhash, timeout, duplicate submit),
 * and settlement/order recovery (receipt totals, ticket date, failed save,
 * pending-payment recovery). Scan branches live in the scan checkout suite.
 */
type Flow = ReturnType<typeof usePaymentFlow>;
type Equal<Left, Right> =
  (<T>() => T extends Left ? 1 : 2) extends <T>() => T extends Right ? 1 : 2
    ? true
    : false;
type Assert<Condition extends true> = Condition;

type ExpectedKeys =
  | "loading"
  | "paymentStage"
  | "error"
  | "eligibilityStatus"
  | "checkoutQuote"
  | "txSignature"
  | "completedOrder"
  | "orderRecordFailed"
  | "recordingOrder"
  | "pay"
  | "scan"
  | "scanWaiting"
  | "scanPay"
  | "cancelScan"
  | "resumeScan"
  | "hasPendingScan"
  | "newScan"
  | "cancelScanPayment"
  | "retrySaveOrder"
  | "reset"
  | "showError";

type ReturnKeysStayFrozen = Assert<Equal<keyof Flow, ExpectedKeys>>;
type PaymentStageStaysFrozen = Assert<
  Equal<
    Flow["paymentStage"],
    "preparing" | "wallet" | "confirming" | "verifying" | null
  >
>;
type EligibilityStatusStaysFrozen = Assert<
  Equal<
    Flow["eligibilityStatus"],
    "checking" | "approved" | "not_eligible" | "error" | null
  >
>;
type PayStillResolvesWithoutAValue = Assert<
  Equal<ReturnType<Flow["pay"]>, Promise<void>>
>;

export type PaymentFlowContract =
  | ReturnKeysStayFrozen
  | PaymentStageStaysFrozen
  | EligibilityStatusStaysFrozen
  | PayStillResolvesWithoutAValue;
