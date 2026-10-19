import { Box, CircularProgress } from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import CheckRounded from "@mui/icons-material/CheckRounded";

interface RewardClaimProgressProps {
  claiming: boolean;
  claimStep: number;
  lastClaim: number | null;
}

const formatAmount = (value: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(
    value || 0,
  );

export default function RewardClaimProgress({
  claiming,
  claimStep,
  lastClaim,
}: RewardClaimProgressProps) {
  const { t } = useTranslation();
  if (!claiming && !lastClaim) return null;

  return (
    <Box
      className={`claimProgress ${lastClaim ? "claimProgressComplete" : ""}`}
      aria-live="polite"
    >
      <Box className="claimProgressHeader">
        {lastClaim ? <CheckRounded /> : <CircularProgress size={16} />}
        <span>
          {lastClaim
            ? t("profile.wallet.onItsWay", { amount: formatAmount(lastClaim) })
            : claimStep === 1
              ? t("profile.wallet.stepSol")
              : claimStep === 2
                ? t("profile.wallet.stepAccount")
                : claimStep === 3
                  ? t("profile.wallet.stepSend")
                  : t("profile.wallet.stepRefresh")}
        </span>
      </Box>
      <Box className="claimSteps">
        {[
          t("profile.wallet.shortSol"),
          t("profile.wallet.shortAccount"),
          t("profile.wallet.shortSettle"),
          t("profile.wallet.shortRefresh"),
        ].map((label, index) => (
          <Box
            className={`claimStep ${claimStep > index ? "isComplete" : ""} ${claimStep === index + 1 && claiming ? "isActive" : ""}`}
            key={label}
          >
            <span>{claimStep > index ? <CheckRounded /> : index + 1}</span>
            <small>{label}</small>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
