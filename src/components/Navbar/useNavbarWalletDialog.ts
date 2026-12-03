import { useCallback, useState } from "react";

export default function useNavbarWalletDialog() {
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [walletDialogLoaded, setWalletDialogLoaded] = useState(false);
  const openWalletDialog = useCallback((open: boolean) => {
    if (open) setWalletDialogLoaded(true);
    setWalletModalOpen(open);
  }, []);

  return {
    walletModalOpen,
    walletDialogLoaded,
    setWalletModalOpen,
    openWalletDialog,
  };
}
