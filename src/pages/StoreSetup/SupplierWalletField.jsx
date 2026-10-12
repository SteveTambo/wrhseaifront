import React, { useState } from "react";
import { couldBeSolanaAddress, isSolanaAddress } from "../../lib/solanaAddress";

// The supplier's payout wallet on a consignment product. IVANA pays the supplier's share of
// a Solana payment straight to it, so only a Solana address works here; EVM payouts are
// mapped separately on IVANA's Wallets & mints page. Input that can't be part of a Solana
// address (an 0x address, a stray character, too long) is refused as it is typed or pasted.
/**
 * @param {{
 *   value: string,
 *   setField: (field: string) => (e: { target: { value: string } }) => void,
 *   hint: string,
 * }} props
 */
export default function SupplierWalletField({ value, setField, hint }) {
  const [rejected, setRejected] = useState("");

  /** @param {{ target: { value: string } }} e */
  const handleChange = (e) => {
    const next = e.target.value.trim();
    if (!couldBeSolanaAddress(next)) {
      setRejected(
        /^0x/i.test(next)
          ? "That's an EVM (0x) address. Only Solana wallet addresses are allowed here."
          : "Only Solana wallet addresses are allowed: letters and digits without 0, O, I or l, up to 44 characters.",
      );
      return;
    }
    setRejected("");
    setField("supplierWallet")({ target: { value: next } });
  };

  // Below 32 characters it may simply be unfinished; from there it should be a real address.
  const incomplete = value.length >= 32 && !rejected && !isSolanaAddress(value);

  return (
    <div className="item">
      <label htmlFor="supplierWallet" className="supplierWalletLabel">
        <span>
          Supplier wallet address <span className="required">*</span>
        </span>
        <span className="solanaOnlyBadge" id="supplierWalletBadge">
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <circle
              cx="8"
              cy="8"
              r="7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M8 7v4.5M8 4.6v.1"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          Only Solana wallets allowed
        </span>
      </label>
      <input
        id="supplierWallet"
        type="text"
        value={value}
        onChange={handleChange}
        aria-describedby="supplierWalletBadge supplierWalletHelp"
        aria-invalid={Boolean(rejected || incomplete)}
        autoComplete="off"
        spellCheck={false}
        required
      />
      {rejected ? (
        <span className="fieldError" id="supplierWalletHelp" role="alert">
          {rejected}
        </span>
      ) : incomplete ? (
        <span className="fieldError" id="supplierWalletHelp">
          This is not a valid Solana address.
        </span>
      ) : (
        <span className="fieldHint" id="supplierWalletHelp">
          {hint}
        </span>
      )}
    </div>
  );
}
