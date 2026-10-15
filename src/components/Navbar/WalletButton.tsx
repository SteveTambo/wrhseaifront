interface WalletButtonProps {
  label: string;
  onClick: () => void;
  className?: string;
}

export default function WalletButton({
  label,
  onClick,
  className = "walletBtn",
}: WalletButtonProps) {
  return (
    <button className={className} onClick={onClick}>
      {label}
    </button>
  );
}
