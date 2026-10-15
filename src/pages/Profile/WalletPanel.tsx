import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Typography,
} from "@mui/material";
import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import CardGiftcardRounded from "@mui/icons-material/CardGiftcardRounded";
import CheckRounded from "@mui/icons-material/CheckRounded";
import WalletDialog from "../../components/Navbar/WalletDialog";
import useWalletConnection from "../../hooks/useWalletConnection";
import { asApiError } from "../../lib/apiErrorMessage";
import { showToast } from "../../lib/toastStore";
import {
  checkRewardClaimRequirements,
  claimRewards,
} from "../../api/accountApi";
import { requestWalletBalanceRefresh } from "../../lib/walletBalanceEvents";
import { createHbxTokenAccount } from "../../lib/rewardsAta";

const formatAmount = (value?: number | null) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(
    value || 0,
  );

interface WalletPanelProps {
  rewardPoints?: number;
  onRewardsClaimed?: (result: { hbxAmount: number }) => void;
}

export default function WalletPanel({
  rewardPoints = 0,
  onRewardsClaimed,
}: WalletPanelProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimStep, setClaimStep] = useState(0);
  const [lastClaim, setLastClaim] = useState<number | null>(null);
  const [emptyClaimPulse, setEmptyClaimPulse] = useState(false);
  const emptyClaimPulseTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const {
    walletAddress,
    hbxBalance,
    hbxBalanceLoading,
    hbxBalanceError,
    connectWallet,
    disconnectWallet,
  } = useWalletConnection();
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

  return (
    <Box className="walletPanel teamPanel">
      <Box className="walletCard">
        <Box className="walletHero">
          <Box className="hbxCoinWrap" aria-hidden="true">
            <Box className="hbxCoin">H</Box>
            <span className="walletPulse" />
          </Box>
          <Box className="walletIdentity">
            <Typography className="walletTitle">HBX Wallet</Typography>
            <Typography className="walletSubtitle">
              Habix ecosystem rewards
            </Typography>
            {walletAddress && (
              <span className="walletLiveBadge">
                <i /> Connected
              </span>
            )}
          </Box>
          <Box className="walletBalance">
            <Typography className="walletBalanceLabel">
              Available now
            </Typography>
            <Typography className="walletBalanceValue">
              {hbxBalanceLoading
                ? "Loading…"
                : walletAddress && hbxBalance !== null
                  ? formatAmount(hbxBalance)
                  : hbxBalanceError
                    ? "Unavailable"
                    : "—"}
            </Typography>
            <Typography className="walletBalanceTicker">HBX</Typography>
            {hbxBalanceError && (
              <Typography className="walletBalanceError" role="status">
                {hbxBalanceError}
              </Typography>
            )}
          </Box>
        </Box>

        <Box className="walletBreakdown">
          <Box className="walletBreakdownHead">
            <Typography className="walletSectionTitle">
              Your balances
            </Typography>
            <span className="walletRate">1 point = 1 HBX</span>
          </Box>
          <Box className="walletRow">
            <span>Built-in Wallet</span>
            <strong>
              {walletAddress && hbxBalance !== null
                ? `${formatAmount(hbxBalance)} HBX`
                : "Not connected"}
            </strong>
          </Box>
          <Box className="walletRow">
            <span className="walletRewardLabel">
              <CardGiftcardRounded aria-hidden="true" /> Rewards ready
            </span>
            <strong className="walletRewardAmount">
              {formatAmount(rewardPoints)} points
            </strong>
          </Box>
        </Box>

        {!walletAddress ? (
          <Box className="walletConnectState">
            <AccountBalanceWalletRounded className="walletConnectIcon" />
            <Alert severity="info" className="walletInfoBadge">
              Please connect your wallet to see your HBX balance.
            </Alert>
            <Button variant="contained" onClick={() => setDialogOpen(true)}>
              Connect wallet
            </Button>
          </Box>
        ) : (
          <Box className="walletConnectedState">
            <Box>
              <Typography className="walletConnectionLabel">
                Sending to
              </Typography>
              <Typography className="walletAddressText" title={walletAddress}>
                {walletAddress.slice(0, 6)}…{walletAddress.slice(-6)}
              </Typography>
            </Box>
            <Button
              variant="outlined"
              onClick={disconnectWallet}
              disabled={claiming}
            >
              Disconnect
            </Button>
          </Box>
        )}

        {(claiming || lastClaim) && (
          <Box
            className={`claimProgress ${lastClaim ? "claimProgressComplete" : ""}`}
            aria-live="polite"
          >
            <Box className="claimProgressHeader">
              {lastClaim ? <CheckRounded /> : <CircularProgress size={16} />}
              <span>
                {lastClaim
                  ? `${formatAmount(lastClaim)} HBX is on its way`
                  : claimStep === 1
                    ? "Checking SOL balance"
                    : claimStep === 2
                      ? "Creating your HBX token account"
                      : claimStep === 3
                        ? "Sending your rewards"
                        : "Refreshing your balance"}
              </span>
            </Box>
            <Box className="claimSteps">
              {["Checking SOL", "HBX account", "Settling", "Refreshing"].map(
                (label, index) => (
                  <Box
                    className={`claimStep ${claimStep > index ? "isComplete" : ""} ${claimStep === index + 1 && claiming ? "isActive" : ""}`}
                    key={label}
                  >
                    <span>
                      {claimStep > index ? <CheckRounded /> : index + 1}
                    </span>
                    <small>{label}</small>
                  </Box>
                ),
              )}
            </Box>
          </Box>
        )}

        <Button
          className={`claimRewardsButton${emptyClaimPulse ? " claimRewardsButtonPulse" : ""}`}
          variant="contained"
          startIcon={<CardGiftcardRounded />}
          disabled={claiming}
          aria-disabled={!walletAddress || rewardPoints <= 0}
          onClick={async () => {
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
              const requirements =
                await checkRewardClaimRequirements(walletAddress);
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
                await createHbxTokenAccount(
                  walletAddress,
                  requirements.mintAddress,
                );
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
              // Keep balance polling out of the claim's critical path.
              requestWalletBalanceRefresh();
              onRewardsClaimed?.(result);
            } catch (err) {
              setClaimStep(0);
              const { response, message } = asApiError(err);
              showToast(
                response?.data?.message ||
                  (response?.data?.error as string | undefined) ||
                  message ||
                  "Could not claim rewards.",
                "error",
              );
            } finally {
              setClaiming(false);
            }
          }}
        >
          {claiming ? (
            <>
              <CircularProgress size={18} color="inherit" /> Claiming rewards…
            </>
          ) : (
            "Claim rewards"
          )}
        </Button>
        <Typography className="claimHint">
          Rewards are sent to your connected wallet. Your HBX balance refreshes
          automatically once settlement is confirmed.
        </Typography>
      </Box>
      <WalletDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        connectWallet={connectWallet}
      />
    </Box>
  );
}
