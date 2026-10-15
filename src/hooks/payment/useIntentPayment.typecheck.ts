import useIntentPayment from "./useIntentPayment";

type Flow = ReturnType<typeof useIntentPayment>;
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
    | "payIntent"
    | "recovered"
    | "staleIntent"
    | "checkBeforePaying"
  >
>;
type PaymentResultStaysFrozen = Assert<
  Equal<
    ReturnType<Flow["payIntent"]>,
    Promise<{ success: true; signature: string } | false>
  >
>;
type RecoveryShapeStaysFrozen = Assert<
  Equal<Flow["recovered"], { intentId: string; txSignature: string } | null>
>;

export type IntentPaymentContract =
  ReturnKeysStayFrozen | PaymentResultStaysFrozen | RecoveryShapeStaysFrozen;
