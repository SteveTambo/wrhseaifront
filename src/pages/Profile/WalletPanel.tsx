import React, { useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  onRewardsClaimed?: (result: {
    hbxAmount: number;
    rewardPoints: number;
  }) => void;
}

export default function WalletPanel({
  rewardPoints = 0,
  onRewardsClaimed,
}: WalletPanelProps) {
  const { t } = useTranslation();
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
              {t("profile.wallet.title")}
            </Typography>
            <Typography className="walletSubtitle">
              {t("profile.wallet.subtitle")}
            </Typography>
            {walletAddress && (
              <span className="walletLiveBadge">
                <i /> {t("profile.wallet.connected")}
              </span>
            )}
          </Box>
          <Box className="walletBalance">
            <Typography className="walletBalanceLabel">
              {t("profile.wallet.availableNow")}
            </Typography>
            <Typography className="walletBalanceValue">
              {hbxBalanceLoading
                ? t("profile.wallet.loading")
                : walletAddress && hbxBalance !== null
                  ? formatAmount(hbxBalance)
                  : hbxBalanceError
                    ? t("profile.wallet.unavailable")
                    : t("profile.wallet.notAvailable")}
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
              {t("profile.wallet.balances")}
            </Typography>
            <span className="walletRate">{t("profile.wallet.rate")}</span>
          </Box>
          <Box className="walletRow">
            <span>{t("profile.wallet.builtIn")}</span>
            <strong>
              {walletAddress && hbxBalance !== null
                ? t("profile.wallet.hbxAmount", {
                    amount: formatAmount(hbxBalance),
                  })
                : t("profile.wallet.notConnected")}
            </strong>
          </Box>
          <Box className="walletRow">
            <span className="walletRewardLabel">
              <CardGiftcardRounded aria-hidden="true" />{" "}
              {t("profile.wallet.rewardsReady")}
            </span>
            <strong className="walletRewardAmount">
              {t("profile.wallet.points", {
                amount: formatAmount(rewardPoints),
              })}
            </strong>
          </Box>
        </Box>

        {!walletAddress ? (
          <Box className="walletConnectState">
            <AccountBalanceWalletRounded className="walletConnectIcon" />
            <Alert severity="info" className="walletInfoBadge">
              {t("profile.wallet.connectPrompt")}
            </Alert>
            <Button variant="contained" onClick={() => setDialogOpen(true)}>
              {t("profile.wallet.connect")}
            </Button>
          </Box>
        ) : (
          <Box className="walletConnectedState">
            <Box>
              <Typography className="walletConnectionLabel">
                {t("profile.wallet.sendingTo")}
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
              {t("profile.wallet.disconnect")}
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
              <CircularProgress size={18} color="inherit" />{" "}
              {t("profile.wallet.claiming")}
            </>
          ) : (
            t("profile.wallet.claim")
          )}
        </Button>
        <Typography className="claimHint">
          {t("profile.wallet.claimHint")}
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
