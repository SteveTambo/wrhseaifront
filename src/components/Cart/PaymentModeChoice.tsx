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
  const modes = [
    ["wallet", "Connected wallet"],
    ["scan", "Scan to pay"],
  ] as const;
  return (
    <fieldset className="checkoutPaymentMode" disabled={disabled}>
      <legend>Pay using</legend>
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
