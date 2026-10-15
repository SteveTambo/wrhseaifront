/** @param {{label: string, onClick: () => void, className?: string}} props */
export default function WalletButton({
  label,
  onClick,
  className = "walletBtn",
}) {
  return (
    <button className={className} onClick={onClick}>
      {label}
    </button>
  );
}
