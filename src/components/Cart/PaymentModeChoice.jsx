import React from "react";

/** @param {{ value: string, onChange: (value: string) => void, name: string, disabled?: boolean }} props */
export default function PaymentModeChoice({
  value,
  onChange,
  name,
  disabled = false,
}) {
  return (
    <fieldset className="checkoutPaymentMode" disabled={disabled}>
      <legend>Pay using</legend>
      <div className="checkoutPaymentModeOptions">
        {[
          ["wallet", "Connected wallet"],
          ["scan", "Scan to pay"],
        ].map(([mode, label]) => (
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
