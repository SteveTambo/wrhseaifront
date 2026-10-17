import { useEffect, useRef, useState } from "react";
import { asApiError } from "../../lib/apiErrorMessage";
import { showToast } from "../../lib/toastStore";
import {
  checkRewardClaimRequirements,
  claimRewards,
} from "../../api/accountApi";
import { requestWalletBalanceRefresh } from "../../lib/walletBalanceEvents";
import { createHbxTokenAccount } from "../../lib/rewardsAta";

interface RewardClaimResult {
  hbxAmount: number;
}

interface UseRewardClaimOptions {
  walletAddress: string | null;
  rewardPoints: number;
  onRewardsClaimed?: (result: RewardClaimResult) => void;
}

const formatAmount = (value: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(
    value || 0,
  );

export default function useRewardClaim({
  walletAddress,
  rewardPoints,
  onRewardsClaimed,
}: UseRewardClaimOptions) {
  const [claiming, setClaiming] = useState(false);
  const [claimStep, setClaimStep] = useState(0);
  const [lastClaim, setLastClaim] = useState<number | null>(null);
  const [emptyClaimPulse, setEmptyClaimPulse] = useState(false);
  const emptyClaimPulseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const walletAddressRef = useRef(walletAddress);
  walletAddressRef.current = walletAddress;

  useEffect(() => {
    setLastClaim(null);
    setClaimStep(0);
    setEmptyClaimPulse(false);
  }, [walletAddress]);

  useEffect(
    () => () => {
      if (emptyClaimPulseTimer.current) {
        clearTimeout(emptyClaimPulseTimer.current);
      }
    },
    [],
  );

  const handleClaim = async () => {
    if (claiming) return;
    if (!walletAddress) {
      showToast("Connect a wallet before claiming rewards.", "info");
      return;
    }
    if (rewardPoints <= 0) {
      if (emptyClaimPulseTimer.current) {
        clearTimeout(emptyClaimPulseTimer.current);
      }
      setEmptyClaimPulse(true);
      emptyClaimPulseTimer.current = setTimeout(
        () => setEmptyClaimPulse(false),
        500,
      );
      showToast("You have no rewards available to claim yet.", "info");
      return;
    }

    setClaiming(true);
    setLastClaim(null);
    setClaimStep(1);
    try {
      const claimWallet = walletAddress;
      const requirements = await checkRewardClaimRequirements(walletAddress);
      if (walletAddressRef.current !== claimWallet) {
        throw new Error(
          "Wallet changed. Reconnect the intended wallet before claiming.",
        );
      }
      if (!requirements.ataExists) {
        setClaimStep(2);
        showToast(
          requirements.ataMessage ||
            "Approve creation of your HBX token account in your wallet.",
          "info",
          7000,
        );
        await createHbxTokenAccount(walletAddress, requirements.mintAddress);
      }
      if (walletAddressRef.current !== claimWallet) {
        throw new Error(
          "Wallet changed. Reconnect the intended wallet before claiming.",
        );
      }
      setClaimStep(3);
      const result = await claimRewards(walletAddress);
      setClaimStep(4);
      setLastClaim(result.hbxAmount);
      showToast(
        `${formatAmount(result.hbxAmount)} HBX claimed successfully.`,
        "success",
      );
      requestWalletBalanceRefresh();
      onRewardsClaimed?.(result);
    } catch (error) {
      setClaimStep(0);
      const { response, message } = asApiError(error);
      const serverError = response?.data?.error;
      showToast(
        response?.data?.message ||
          (typeof serverError === "string" ? serverError : undefined) ||
          message ||
          "Could not claim rewards.",
        "error",
      );
    } finally {
      setClaiming(false);
    }
  };

  return { claiming, claimStep, lastClaim, emptyClaimPulse, handleClaim };
}
