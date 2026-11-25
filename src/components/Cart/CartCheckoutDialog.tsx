import type { Dispatch, SetStateAction } from "react";
import { Alert, Button, CircularProgress, Dialog } from "@mui/material";
import CartMethodStep from "./CartMethodStep";
import EvmMethodPanel from "./EvmMethodPanel";
import CartSuccessStep from "./CartSuccessStep";
import CartDetailsStep from "./CartDetailsStep";
import CartScanStep from "./CartScanStep";
import CartProcessingStep from "./CartProcessingStep";
import CinemaScreening from "../CinemaScreening/CinemaScreening";
import { totalAmount, USDC_TO_HBX_RATE } from "../../lib/orderTotals";
import type { PaymentMethod } from "../../hooks/payment/types";
import type { CompletedOrder as SolanaCompletedOrder } from "../../hooks/payment/types";
import type {
  Completed as EvmCompletedOrder,
  PaymentStage,
} from "../../hooks/useEvmPaymentFlow";
import type { EvmWallet } from "../../lib/evmWallet";
import type { PaymentChain } from "../../api/multichainApi";
import type { PendingCheckoutScan } from "../../lib/checkoutScan";
import type { ArcScanView } from "./useArcDesktopScan";
import type { ChainOption } from "./EvmMethodPanel";
import type { CinemaDetails } from "../../lib/cinema";
import { isFoodCart, type CartItem } from "../../redux/cartReducer";
import { useTranslation } from "../../i18n";

interface Customer {
  name: string;
  phone: string;
  email: string;
  province: string;
  city: string;
  address: string;
}

interface CartCheckoutPaymentFlow {
  checkoutQuote?: { total?: number } | null;
  paymentStage?: PaymentStage | null;
  stage?: string | null;
  scan?: (PendingCheckoutScan & { qrUrl: string }) | null;
  scanWaiting?: boolean;
  newScan?: () => Promise<boolean>;
  cancelScanPayment?: () => Promise<boolean>;
  resumeScan?: () => unknown;
  retrySaveOrder: () => void;
}

export interface CartCheckoutDialogProps {
  open: boolean;
  staleBuild: boolean;
  step: string;
  STEP: { METHOD: string; DETAILS: string; SCAN: string; SUCCESS: string };
  products: CartItem[];
  paymentFlow: CartCheckoutPaymentFlow;
  loading: boolean;
  error: string | null;
  eligibilityStatus: string | null;
  txSignature: string | null;
  completedOrder: (SolanaCompletedOrder | EvmCompletedOrder) | null;
  orderRecordFailed: boolean;
  recordingOrder: boolean;
  mustDownloadFirst: boolean;
  hasTickets: boolean;
  hasProducts: boolean;
  ticketPdfFailed: boolean;
  handleDownloadTickets: () => void;
  handleDownloadReceipt: () => void;
  customer: Customer;
  walletAddress: string | null;
  showPicker: boolean;
  chainOptions: ChainOption[];
  paymentChain: string;
  changeChain: (chain: string) => void;
  isEvm: boolean;
  chains: PaymentChain[];
  evmWallets: EvmWallet[];
  evmWalletAddress: string | null;
  evmConnecting?: boolean;
  connectEvm: (wallet?: EvmWallet) => unknown;
  availablePaymentMethods: PaymentMethod[];
  paymentMethod: PaymentMethod;
  setPaymentMethod: (method: PaymentMethod) => void;
  handleClose: () => void;
  handleNext: () => void;
  scanAvailable: boolean;
  paymentMode: "scan" | "wallet";
  setPaymentMode: (mode: "scan" | "wallet") => void;
  cinemaAttendance: boolean;
  setCustomer: Dispatch<SetStateAction<Customer>>;
  countryEligible: boolean | null;
  locationsFailed: boolean;
  provinces: Array<{ isoCode: string; name: string }>;
  cities: string[];
  consentAccepted: boolean;
  setConsentAccepted: (accepted: boolean) => void;
  setStep: (step: string) => void;
  handlePayment: () => void;
  setStepMethod: () => void;
  invalidFields: string[];
  arcScan?: ArcScanView | null;
  arcScanWaiting?: boolean;
  arcScanError?: string | null;
  arcAmountOnPhone?: boolean;
  recheckArcScan?: () => void;
  replaceArcScan?: () => void;
}

function MethodStepContent({ props }: { props: CartCheckoutDialogProps }) {
  const {
    walletAddress,
    products,
    paymentFlow,
    showPicker,
    chainOptions,
    paymentChain,
    changeChain,
    isEvm,
    chains,
    evmWallets,
    evmWalletAddress,
    evmConnecting,
    connectEvm,
    availablePaymentMethods,
    paymentMethod,
    setPaymentMethod,
    error,
    handleClose,
    handleNext,
    scanAvailable,
    paymentMode,
    setPaymentMode,
  } = props;
  const evmChain = chains.find((chain) => chain.chain === paymentChain);
  return (
    <CartMethodStep
      walletAddress={walletAddress}
      products={products}
      checkoutQuote={paymentFlow.checkoutQuote}
      topSlot={
        showPicker ? (
          <EvmMethodPanel
            options={chainOptions}
            paymentChain={paymentChain}
            onChangeChain={changeChain}
            isEvm={isEvm}
            evmChain={evmChain}
            wallets={evmWallets}
            walletAddress={evmWalletAddress}
            connecting={evmConnecting}
            onConnect={connectEvm}
          />
        ) : null
      }
      availablePaymentMethods={availablePaymentMethods}
      paymentMethod={paymentMethod}
      setPaymentMethod={setPaymentMethod}
      error={error}
      handleClose={handleClose}
      handleNext={handleNext}
      scanAvailable={scanAvailable}
      paymentMode={paymentMode}
      setPaymentMode={setPaymentMode}
    />
  );
}

function StaleBuildAlert({
  staleBuild,
  isSuccess,
}: {
  staleBuild: boolean;
  isSuccess: boolean;
}) {
  const { t } = useTranslation();
  if (!staleBuild || isSuccess) return null;
  return (
    <Alert
      severity="warning"
      className="staleBuildAlert"
      action={
        <Button
          color="inherit"
          size="small"
          onClick={() => window.location.reload()}
        >
          {t("cart.reload")}
        </Button>
      }
    >
      {t("cart.updateBanner")}
    </Alert>
  );
}

function FoodOrderSummary({ products }: { products: CartItem[] }) {
  const { t } = useTranslation();
  return (
    <div
      className="foodCheckoutSummary"
      aria-label={t("cart.foodOrderSummary")}
    >
      <strong>{t("cart.foodOrder")}</strong>
      {products.map((product) => (
        <p key={product.id}>
          {product.quantity > 1 ? `${product.quantity} × ` : ""}
          {product.title}
        </p>
      ))}
    </div>
  );
}

function CheckoutSummary({
  products,
  cinemaAttendance,
}: {
  products: CartItem[];
  cinemaAttendance: boolean;
}) {
  if (cinemaAttendance) {
    return (
      <div className="cinemaCheckoutSummary">
        <CinemaScreening
          cinema={products[0].cinema as CinemaDetails | null | undefined}
        />
      </div>
    );
  }
  return isFoodCart(products) ? <FoodOrderSummary products={products} /> : null;
}

function ScanStepContent({ props }: { props: CartCheckoutDialogProps }) {
  const { t } = useTranslation();
  const {
    step,
    STEP,
    paymentFlow,
    arcScan,
    arcScanWaiting,
    arcScanError,
    arcAmountOnPhone,
    recheckArcScan,
    replaceArcScan,
    loading,
    error,
    handleClose,
    setStep,
    setPaymentMode,
    setConsentAccepted,
  } = props;
  const leaveScan = async (release?: () => Promise<boolean>) => {
    if (!(await release?.())) return;
    setPaymentMode("scan");
    setConsentAccepted(false);
    setStep(STEP.METHOD);
  };
  if (step !== STEP.SCAN) return null;
  if (!paymentFlow.scan && !arcScan)
    return (
      <div className="paymentFinalising" role="status" aria-live="polite">
        <CircularProgress size={20} thickness={5} />
        <span>{t("checkout.reopenQr")}</span>
      </div>
    );
  return (
    <CartScanStep
      scan={(paymentFlow.scan || arcScan)!}
      waiting={arcScan ? !!arcScanWaiting : !!paymentFlow.scanWaiting}
      loading={loading}
      error={arcScan ? (arcScanError ?? null) : error}
      onClose={handleClose}
      onRecheck={() =>
        arcScan ? recheckArcScan?.() : paymentFlow.resumeScan?.()
      }
      autoReleaseMs={arcScan ? 0 : 20_000}
      onCancelPayment={
        arcScan ? undefined : () => leaveScan(paymentFlow.cancelScanPayment)
      }
      onNewCode={() =>
        arcScan ? replaceArcScan?.() : leaveScan(paymentFlow.newScan)
      }
      instructionWallet={arcScan ? t("checkout.scan.arcWallet") : undefined}
      instructionScan={arcScan ? t("checkout.scan.arcInstruction") : undefined}
      amountOnPhone={arcAmountOnPhone}
      confirmationText={
        arcScan ? t("checkout.scan.arcConfirmation") : undefined
      }
    />
  );
}

export default function CartCheckoutDialog(props: CartCheckoutDialogProps) {
  const {
    open,
    staleBuild,
    step,
    STEP,
    products,
    paymentFlow,
    loading,
    error,
    eligibilityStatus,
    txSignature,
    completedOrder,
    orderRecordFailed,
    recordingOrder,
    mustDownloadFirst,
    hasTickets,
    hasProducts,
    ticketPdfFailed,
    handleDownloadTickets,
    handleDownloadReceipt,
    customer,
    paymentMethod,
    handleClose,
    isEvm,
    chains,
    paymentChain,
    cinemaAttendance,
    setCustomer,
    countryEligible,
    locationsFailed,
    provinces,
    cities,
    consentAccepted,
    setConsentAccepted,
    handlePayment,
    invalidFields,
  } = props;
  const totalProducts =
    /** @type {import("../../lib/orderTotals").CartProduct[]} */ products;
  const quoteTotal =
    paymentFlow.checkoutQuote?.total ?? totalAmount(totalProducts);
  return (
    <Dialog
      open={open}
      onClose={handleClose}
      PaperProps={{ className: "paymentDialogPaper" }}
    >
      <StaleBuildAlert
        staleBuild={staleBuild}
        isSuccess={step === STEP.SUCCESS}
      />
      {step === STEP.SUCCESS && (
        <CartSuccessStep
          recordingOrder={recordingOrder}
          mustDownloadFirst={mustDownloadFirst}
          handleClose={handleClose}
          customer={completedOrder?.customer || customer}
          txSignature={txSignature}
          orderRecordFailed={orderRecordFailed}
          retrySaveOrder={paymentFlow.retrySaveOrder}
          completedOrder={completedOrder}
          hasTickets={hasTickets}
          ticketPdfFailed={ticketPdfFailed}
          hasProducts={hasProducts}
          handleDownloadTickets={handleDownloadTickets}
          handleDownloadReceipt={handleDownloadReceipt}
        />
      )}
      {step === STEP.METHOD && <MethodStepContent props={props} />}
      {step === STEP.DETAILS && paymentFlow.paymentStage && (
        <CartProcessingStep
          stage={/** @type {any} */ paymentFlow.paymentStage}
          network={
            isEvm
              ? chains.find((chain) => chain.chain === paymentChain)?.name
              : undefined
          }
          detail={isEvm ? paymentFlow.stage : null}
          total={quoteTotal}
          paymentMethod={paymentMethod}
          hbxTotal={USDC_TO_HBX_RATE > 0 ? quoteTotal * USDC_TO_HBX_RATE : null}
        />
      )}
      {step === STEP.DETAILS && !paymentFlow.paymentStage && (
        <CartDetailsStep
          attendanceOnly={cinemaAttendance}
          quickOrder={!cinemaAttendance && isFoodCart(products)}
          summary={
            <CheckoutSummary
              products={products}
              cinemaAttendance={cinemaAttendance}
            />
          }
          customer={customer}
          setCustomer={setCustomer}
          countryEligible={countryEligible}
          locationsFailed={locationsFailed}
          loading={loading}
          provinces={provinces}
          cities={cities}
          consentAccepted={consentAccepted}
          setConsentAccepted={setConsentAccepted}
          handleClose={handleClose}
          handleBack={props.setStepMethod}
          handlePayment={handlePayment}
          error={error}
          paymentStage={paymentFlow.stage}
          eligibilityStatus={eligibilityStatus}
          scanMode={props.paymentMode === "scan"}
          invalidFields={invalidFields}
        />
      )}
      <ScanStepContent props={props} />
    </Dialog>
  );
}
