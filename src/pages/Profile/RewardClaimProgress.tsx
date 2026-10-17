import { Box, CircularProgress } from "@mui/material";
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
              <span>{claimStep > index ? <CheckRounded /> : index + 1}</span>
              <small>{label}</small>
            </Box>
          ),
        )}
      </Box>
    </Box>
  );
}
