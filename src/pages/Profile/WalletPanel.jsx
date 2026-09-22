import React, { useState } from "react";
import { Alert, Box, Button, Typography } from "@mui/material";
import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import CardGiftcardRounded from "@mui/icons-material/CardGiftcardRounded";
import WalletDialog from "../../components/Navbar/WalletDialog";
import useWalletConnection from "../../hooks/useWalletConnection";
import { showToast } from "../../lib/toastStore";
import { claimRewards } from "../../api/accountApi";

const formatAmount = (value) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(
    value || 0,
  );

export default function WalletPanel({ rewardPoints = 0, onRewardsClaimed }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const {
    walletAddress,
    hbxBalance,
    connectWallet,
    disconnectWallet,
    refreshHbxBalance,
  } = useWalletConnection();

  return (
    <Box className="walletPanel teamPanel">
      <Box className="walletCard">
        <Box className="walletHero">
          <Box className="hbxCoin" aria-hidden="true">
            H
          </Box>
          <Box>
            <Typography className="walletTitle">HBX Wallet</Typography>
            <Typography className="walletSubtitle">
              Habix ecosystem rewards
            </Typography>
          </Box>
          <Box className="walletBalance">
            <Typography className="walletBalanceValue">
              {walletAddress && hbxBalance !== null
                ? formatAmount(hbxBalance)
                : "—"}
            </Typography>
            <Typography className="walletBalanceTicker">HBX</Typography>
          </Box>
        </Box>

        <Box className="walletBreakdown">
          <Typography className="walletSectionTitle">
            Balance Breakdown
          </Typography>
          <Box className="walletRow">
            <span>Built-in Wallet</span>
            <strong>
              {walletAddress && hbxBalance !== null
                ? `${formatAmount(hbxBalance)} HBX`
                : "Not connected"}
            </strong>
          </Box>
          <Box className="walletRow">
            <span>Rewards Balance</span>
            <strong>{formatAmount(rewardPoints)} points</strong>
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
            <Typography className="walletAddressText" title={walletAddress}>
              {walletAddress.slice(0, 6)}…{walletAddress.slice(-6)}
            </Typography>
            <Button variant="outlined" onClick={disconnectWallet}>
              Disconnect
            </Button>
          </Box>
        )}

        <Button
          className="claimRewardsButton"
          variant="contained"
          startIcon={<CardGiftcardRounded />}
          disabled={!walletAddress || rewardPoints <= 0 || claiming}
          onClick={async () => {
            if (!walletAddress || claiming) return;
            setClaiming(true);
            try {
              const result = await claimRewards(walletAddress);
              // The token-account query ran when the wallet connected. Fetch
              // it again after IVANA settles the transfer so this screen does
              // not keep showing the pre-claim HBX balance.
              await refreshHbxBalance(walletAddress);
              showToast(
                `${formatAmount(result.hbxAmount)} HBX claimed successfully.`,
                "success",
              );
              onRewardsClaimed?.(result);
            } catch (err) {
              showToast(
                err?.response?.data?.message ||
                  err?.response?.data?.error ||
                  err?.message ||
                  "Could not claim rewards.",
                "error",
              );
            } finally {
              setClaiming(false);
            }
          }}
        >
          {claiming ? "Claiming…" : "Claim rewards"}
        </Button>
        <Typography className="claimHint">
          Convert your available reward points to HBX and send them directly to
          your connected wallet.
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
