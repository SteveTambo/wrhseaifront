import { useTranslation } from "../../i18n";

interface PaymentModeChoiceProps {
  value: "wallet" | "scan";
  onChange: (value: "wallet" | "scan") => void;
  name: string;
  disabled?: boolean;
}

export default function PaymentModeChoice({
  value,
  onChange,
  name,
  disabled = false,
}: PaymentModeChoiceProps) {
  const { t } = useTranslation();
  const modes = [
    ["wallet", t("cart.paymentModes.connectedWallet")],
    ["scan", t("cart.paymentModes.scanToPay")],
  ] as const;
  return (
    <fieldset className="checkoutPaymentMode" disabled={disabled}>
      <legend>{t("cart.paymentModes.legend")}</legend>
      <div className="checkoutPaymentModeOptions">
        {modes.map(([mode, label]) => (
          <label key={mode} className={value === mode ? "is-selected" : ""}>
            <input
              type="radio"
              name={name}
              value={mode}
              checked={value === mode}
              onChange={() => onChange(mode)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
