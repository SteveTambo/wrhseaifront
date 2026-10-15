import { Alert, Button, CircularProgress, Dialog } from "@mui/material";
import CartMethodStep from "./CartMethodStep";
import EvmMethodPanel from "./EvmMethodPanel";
import CartSuccessStep from "./CartSuccessStep";
import CartDetailsStep from "./CartDetailsStep";
import CartScanStep from "./CartScanStep";
import CartProcessingStep from "./CartProcessingStep";
import CinemaScreening from "../CinemaScreening/CinemaScreening";
import { totalAmount, USDC_TO_HBX_RATE } from "../../lib/orderTotals";

/** @typedef {import("../../redux/cartReducer").CartItem} CheckoutProduct */
/** @typedef {import("../../hooks/payment/types").CompletedOrder|import("../../hooks/useEvmPaymentFlow").Completed} CompletedOrder */
/** @typedef {{ retrySaveOrder: () => void, checkoutQuote?: { total?: number }|null, paymentStage?: string|null, stage?: string|null, scan?: (import("../../lib/checkoutScan").PendingCheckoutScan & { qrUrl: string })|null, scanWaiting?: boolean, resumeScan?: () => void, newScan?: () => Promise<boolean> }} Flow */
/** @param {{ open: boolean, staleBuild: boolean, step: string, STEP: Record<string,string>, products: CheckoutProduct[], paymentFlow: Flow, loading: boolean, error: string|null, eligibilityStatus: string|null, txSignature: string|null, completedOrder: CompletedOrder|null, orderRecordFailed: boolean, recordingOrder: boolean, mustDownloadFirst: boolean, hasTickets: boolean, hasProducts: boolean, ticketPdfFailed: boolean, handleDownloadTickets: () => void, handleDownloadReceipt: () => void, customer: any, walletAddress: string|null, showPicker: boolean, chainOptions: any[], paymentChain: string, changeChain: (chain:string)=>void, isEvm: boolean, chains: any[], evmWallets: any[], evmWalletAddress: string|null, connectEvm: (...args:any[])=>void, availablePaymentMethods: string[], paymentMethod: string, setPaymentMethod: (method:"USDC"|"HBX")=>void, handleClose: () => void, handleNext: () => void, scanAvailable: boolean, paymentMode: string, setPaymentMode: (mode:"scan"|"wallet")=>void, cinemaAttendance: boolean, setCustomer: any, countryEligible: boolean|null, locationsFailed: boolean, provinces: any[], cities: string[], consentAccepted: boolean, setConsentAccepted: (accepted:boolean)=>void, setStep: (step:string)=>void, handlePayment: () => void, setStepMethod: () => void, invalidFields: string[] }} props */
/** @param {{ props: any }} props */
function MethodStepContent({ props }) {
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
  const evmChain = /** @type {any[]} */ (chains).find(
    (chain) => chain.chain === paymentChain,
  );
  return (
    <CartMethodStep
      walletAddress={walletAddress}
      products={products}
      checkoutQuote={paymentFlow.checkoutQuote}
      topSlot={
        /** @type {any} */ (
          showPicker ? (
            <EvmMethodPanel
              options={chainOptions}
              paymentChain={paymentChain}
              onChangeChain={changeChain}
              isEvm={isEvm}
              evmChain={evmChain}
              wallets={evmWallets}
              walletAddress={evmWalletAddress}
              onConnect={connectEvm}
            />
          ) : null
        )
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

/** @param {{ staleBuild: boolean, isSuccess: boolean }} props */
function StaleBuildAlert({ staleBuild, isSuccess }) {
  if (!staleBuild || isSuccess) return null;
  return (
    <Alert
      severity="warning"
      action={
        <Button
          color="inherit"
          size="small"
          onClick={() => window.location.reload()}
        >
          Reload
        </Button>
      }
    >
      WRHSE was updated. Reload before paying so your receipt and tickets can be
      saved. Your cart is kept.
    </Alert>
  );
}

/** @param {any} props */
export default function CartCheckoutDialog(props) {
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
    paymentMode,
    setPaymentMode,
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
    setStep,
    handlePayment,
    invalidFields,
  } = props;
  const totalProducts =
    /** @type {import("../../lib/orderTotals").CartProduct[]} */ (products);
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
          stage={/** @type {any} */ (paymentFlow.paymentStage)}
          network={
            isEvm
              ? /** @type {any[]} */ (chains).find(
                  (chain) => chain.chain === paymentChain,
                )?.name
              : undefined
          }
          detail={isEvm ? paymentFlow.stage : null}
          total={quoteTotal}
          paymentMethod={/** @type {"USDC"|"HBX"} */ (paymentMethod)}
          hbxTotal={USDC_TO_HBX_RATE > 0 ? quoteTotal * USDC_TO_HBX_RATE : null}
        />
      )}
      {step === STEP.DETAILS && !paymentFlow.paymentStage && (
        <CartDetailsStep
          attendanceOnly={cinemaAttendance}
          summary={
            cinemaAttendance ? (
              <div className="cinemaCheckoutSummary">
                <CinemaScreening
                  cinema={/** @type {any} */ (products[0].cinema)}
                />
              </div>
            ) : null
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
          scanMode={paymentMode === "scan"}
          invalidFields={invalidFields}
        />
      )}
      {step === STEP.SCAN && !paymentFlow.scan && (
        <div className="paymentFinalising" role="status" aria-live="polite">
          <CircularProgress size={20} thickness={5} />
          <span>Reopening your QR payment…</span>
        </div>
      )}
      {step === STEP.SCAN && paymentFlow.scan && (
        <CartScanStep
          scan={paymentFlow.scan}
          waiting={!!paymentFlow.scanWaiting}
          loading={loading}
          error={error}
          onClose={handleClose}
          onRecheck={() => paymentFlow.resumeScan?.()}
          autoReleaseMs={20_000}
          onNewCode={async () => {
            if (await paymentFlow.newScan?.()) {
              setPaymentMode("scan");
              setConsentAccepted(false);
              setStep(STEP.METHOD);
            }
          }}
        />
      )}
    </Dialog>
  );
}
