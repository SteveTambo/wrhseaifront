import React, { useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Typography,
} from "@mui/material";
import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import CardGiftcardRounded from "@mui/icons-material/CardGiftcardRounded";
import WalletDialog from "../../components/Navbar/WalletDialog";
import useWalletConnection from "../../hooks/useWalletConnection";
import useRewardClaim from "./useRewardClaim";
import RewardClaimProgress from "./RewardClaimProgress";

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
  const {
    walletAddress,
    hbxBalance,
    hbxBalanceLoading,
    hbxBalanceError,
    connectWallet,
    disconnectWallet,
  } = useWalletConnection();
  const { claiming, claimStep, lastClaim, emptyClaimPulse, handleClaim } =
    useRewardClaim({ walletAddress, rewardPoints, onRewardsClaimed });

  return (
    <Box className="walletPanel teamPanel">
      <Box className="walletCard">
        <Box className="walletHero">
          <Box className="hbxCoinWrap" aria-hidden="true">
            <Box className="hbxCoin">H</Box>
            <span className="walletPulse" />
          </Box>
          <Box className="walletIdentity">
            <Typography className="walletTitle profileUndergroundHeading">
              HBX Wallet
            </Typography>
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
                    : "N/A"}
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

        <RewardClaimProgress
          claiming={claiming}
          claimStep={claimStep}
          lastClaim={lastClaim}
        />

        <Button
          className={`claimRewardsButton${emptyClaimPulse ? " claimRewardsButtonPulse" : ""}`}
          variant="contained"
          startIcon={<CardGiftcardRounded />}
          disabled={claiming}
          aria-disabled={!walletAddress || rewardPoints <= 0}
          onClick={handleClaim}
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
