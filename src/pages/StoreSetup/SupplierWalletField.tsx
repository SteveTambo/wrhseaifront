import type { ChangeEvent } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { couldBeSolanaAddress, isSolanaAddress } from "../../lib/solanaAddress";

type SupplierWalletFieldProps = {
  value: string;
  setField: (
    field: "supplierWallet",
  ) => (event: { target: { value: string } }) => void;
  hint: string;
};

// The supplier's payout wallet on a consignment product. IVANA pays the supplier's share of
// a Solana payment straight to it, so only a Solana address works here; EVM payouts are
// mapped separately on IVANA's Wallets & mints page. Input that can't be part of a Solana
// address (an 0x address, a stray character, too long) is shown with the reason and cannot be saved.
export default function SupplierWalletField({
  value,
  setField,
  hint,
}: SupplierWalletFieldProps) {
  const { t } = useTranslation();
  const handleChange = (e: ChangeEvent<HTMLInputElement>) =>
    setField("supplierWallet")({ target: { value: e.target.value.trim() } });

  // What the merchant typed stays visible; a non-Solana address is explained here, and
  // the form refuses to save it (ProductForm's submit check).
  let problem = "";
  if (!couldBeSolanaAddress(value)) {
    problem = /^0x/i.test(value)
      ? "That's an EVM (0x) address. Only Solana wallet addresses are allowed here."
      : "Not a Solana address. Solana addresses use letters and digits without 0, O, I or l, up to 44 characters.";
  } else if (value.length >= 32 && !isSolanaAddress(value)) {
    // Below 32 characters it may simply be unfinished.
    problem = "This is not a valid Solana address.";
  }

  return (
    <div className="item">
      <label htmlFor="supplierWallet" className="supplierWalletLabel">
        <span>
          {t("merchant.supplierWalletField.supplierWalletAddress")}{" "}
          <span className="required">*</span>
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
          {t("merchant.supplierWalletField.onlySolanaWalletsAllowed")}
        </span>
      </label>
      <input
        id="supplierWallet"
        className="supplierWalletInput"
        type="text"
        value={value}
        onChange={handleChange}
        aria-describedby="supplierWalletBadge supplierWalletHelp"
        aria-invalid={Boolean(problem)}
        autoComplete="off"
        spellCheck={false}
        required
      />
      {problem ? (
        <span className="fieldError" id="supplierWalletHelp" role="alert">
          {problem}
        </span>
      ) : (
        <span className="fieldHint" id="supplierWalletHelp">
          {hint}
        </span>
      )}
    </div>
  );
}
