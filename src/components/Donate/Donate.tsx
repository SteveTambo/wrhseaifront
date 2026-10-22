import { useEffect, useState } from "react";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import useBackButton from "../../hooks/useBackButton";
import { useSelector } from "react-redux";
import { selectWalletAddress } from "../../redux/walletSlice";
import useDonationPayment from "../../hooks/payment/useDonationPayment";
import CartScanStep from "../Cart/CartScanStep";
import { DonationAmountStep, DonationDetailsStep } from "./DonationSteps";
import { DonationSuccessStep } from "./DonationSuccessStep";
import DonationDialog from "./DonationDialog";
import useDonationDetails from "./useDonationDetails";
import { useTranslation } from "../../i18n";
import "./DonateTrigger.scss";
import "./Donate.scss";

const STEP = {
  AMOUNT: "AMOUNT",
  DETAILS: "DETAILS",
  SUCCESS: "SUCCESS",
  SCAN: "SCAN",
} as const;

export type DonationStep = (typeof STEP)[keyof typeof STEP];
export type PaymentMode = "wallet" | "scan";

interface DonationStore {
  id: string | number;
  name: string;
}

// Store donation checkout. Separate from Cart (no items, delivery or
// tickets) but uses the same dialog and payment flow. The API resolves the
// tenant from storeId for { type: "donation" } payloads.
// autoOpen: DonateLauncher loads this component on the first tap of Donate,
// so it has to open the dialog as it mounts.
interface DonateProps {
  store: DonationStore;
  autoOpen?: boolean;
}

const Donate = ({ store, autoOpen = false }: DonateProps) => {
  const { t } = useTranslation();
  const walletAddress = useSelector(selectWalletAddress);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(
    autoOpen && !walletAddress ? "scan" : "wallet",
  );
  const [open, setOpen] = useState(autoOpen);
  const [step, setStep] = useState<DonationStep>(STEP.AMOUNT);
  const [amount, setAmount] = useState("10");
  const {
    consentAccepted,
    setConsentAccepted,
    customer,
    setCustomer,
    detectedCountry,
    countryEligible,
    locationsFailed,
    provinces,
    cities,
    validateForm,
    resetDetails,
  } = useDonationDetails({ step, detailsStep: STEP.DETAILS, open });

  const parsedAmount = Number(amount);
  const amountValid = Number.isFinite(parsedAmount) && parsedAmount > 0;

  const handleOpen = () => {
    setPaymentMode(walletAddress ? "wallet" : "scan");
    setOpen(true);
  };

  const handleClose = () => {
    // Escape, backdrop and Android back all land here. Closing mid-payment
    // reset the flow while the wallet was still signing, and closing while
    // the paid donation is being recorded dropped its retry.
    if (finalizing || (loading && step !== STEP.SCAN)) return;
    cancelScan?.();
    setOpen(false);
    setStep(STEP.AMOUNT);
    setAmount("10");
    resetPayment();
    resetDetails();
  };

  const {
    loading,
    error,
    txSignature,
    paidAmount,
    pendingRecord,
    finalizing,
    pay,
    recordDonation,
    reset: resetPayment,
    scan,
    scanWaiting,
    scanPay,
    newScan,
    cancelScanPayment,
    cancelScan,
    resumeScan,
  } = useDonationPayment({
    store,
    open,
    amount: parsedAmount,
    customer,
    detectedCountry,
    validateForm: () =>
      !amountValid ? t("donate.errors.invalidAmount") : validateForm(),
  });

  useEffect(() => {
    if (!open) return;
    if (txSignature) setStep(STEP.SUCCESS);
    else if (scan) setStep(STEP.SCAN);
    // A code that is gone and not replaced (its replacement could not be
    // prepared) must not leave the dialog on a step with nothing to show: back
    // to the details, where the error is.
    else if (step === STEP.SCAN && !loading) setStep(STEP.DETAILS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, txSignature, scan, loading]);

  // Without this, Android back navigated the store page away mid-payment.
  useBackButton(open, handleClose);

  const handlePayment = async () => {
    if (paymentMode === "scan") await scanPay();
    else if (await pay(walletAddress ?? undefined)) setStep(STEP.SUCCESS);
  };

  return (
    <>
      <button type="button" className="donateTrigger" onClick={handleOpen}>
        <FavoriteBorderIcon fontSize="inherit" /> {t("donate.button")}
      </button>

      <DonationDialog
        open={open}
        onClose={step === STEP.SUCCESS ? undefined : handleClose}
      >
        {step === STEP.AMOUNT && (
          <DonationAmountStep
            storeName={store?.name}
            error={error}
            paymentMode={paymentMode}
            setPaymentMode={setPaymentMode}
            loading={loading}
            amount={amount}
            setAmount={setAmount}
            parsedAmount={parsedAmount}
            amountValid={amountValid}
            setStep={setStep}
            onClose={handleClose}
          />
        )}
        {step === STEP.DETAILS && (
          <DonationDetailsStep
            error={error}
            parsedAmount={parsedAmount}
            countryEligible={countryEligible}
            locationsFailed={locationsFailed}
            provinces={provinces}
            cities={cities}
            customer={customer}
            setCustomer={setCustomer}
            loading={loading}
            consentAccepted={consentAccepted}
            setConsentAccepted={setConsentAccepted}
            setStep={setStep}
            paymentMode={paymentMode}
            walletAddress={walletAddress}
            pendingRecord={pendingRecord}
            handlePayment={handlePayment}
            recordDonation={recordDonation}
          />
        )}
        {step === STEP.SCAN && scan && (
          <CartScanStep
            scan={scan}
            waiting={scanWaiting}
            loading={loading}
            error={error}
            onClose={handleClose}
            onNewCode={newScan}
            onRecheck={resumeScan}
            onCancelPayment={cancelScanPayment}
            confirmationText={t("donate.keepTabOpen")}
          />
        )}
        {step === STEP.SUCCESS && (
          <DonationSuccessStep
            finalizing={finalizing}
            paidAmount={paidAmount}
            parsedAmount={parsedAmount}
            storeName={store?.name}
            pendingRecord={pendingRecord}
            error={error}
            recordDonation={recordDonation}
            txSignature={txSignature}
            onClose={handleClose}
          />
        )}{" "}
      </DonationDialog>
    </>
  );
};

export default Donate;
