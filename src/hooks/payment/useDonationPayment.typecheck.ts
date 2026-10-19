import useDonationPayment from "./useDonationPayment";

type Flow = ReturnType<typeof useDonationPayment>;
type Equal<Left, Right> =
  (<T>() => T extends Left ? 1 : 2) extends <T>() => T extends Right ? 1 : 2
    ? true
    : false;
type Assert<Condition extends true> = Condition;

type ReturnKeysStayFrozen = Assert<
  Equal<
    keyof Flow,
    | "loading"
    | "error"
    | "txSignature"
    | "paidAmount"
    | "pendingRecord"
    | "finalizing"
    | "pay"
    | "recordDonation"
    | "reset"
    | "scan"
    | "scanWaiting"
    | "scanPay"
    | "newScan"
    | "cancelScanPayment"
    | "cancelScan"
    | "resumeScan"
  >
>;
type WalletPayResultStaysFrozen = Assert<
  Equal<ReturnType<Flow["pay"]>, Promise<boolean>>
>;
type RecordRetryResultStaysFrozen = Assert<
  Equal<ReturnType<Flow["recordDonation"]>, Promise<boolean>>
>;

export type DonationPaymentContract =
  | ReturnKeysStayFrozen
  | WalletPayResultStaysFrozen
  | RecordRetryResultStaysFrozen;
