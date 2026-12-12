interface WalletButtonProps {
  label: string;
  onClick: () => void;
  walletName?: string | null;
  className?: string;
}

export default function WalletButton({
  label,
  onClick,
  walletName,
  className = "walletBtn",
}: WalletButtonProps) {
  return (
    <button className={className} onClick={onClick} type="button">
      <span className="walletBtnLabel">{label}</span>
      {walletName && <span className="walletBtnBadge">{walletName}</span>}
    </button>
  );
}
