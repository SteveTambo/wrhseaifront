import StarIcon from "@mui/icons-material/Star";
import { useTranslation } from "../../i18n";
import StarBorderIcon from "@mui/icons-material/StarBorder";

interface Props {
  value: number;
  interactive?: boolean;
  onChange?: (rating: number) => void;
}

export default function ProductReviewStars({
  value,
  interactive = false,
  onChange,
}: Props) {
  const { t } = useTranslation();
  return (
    <div
      className={`productReviewStars${interactive ? " isInteractive" : ""}`}
      role={interactive ? "radiogroup" : "img"}
      aria-label={
        interactive
          ? t("reviews.chooseRating")
          : t("reviews.outOfFive", { value })
      }
    >
      {[1, 2, 3, 4, 5].map((star) =>
        interactive ? (
          <button
            type="button"
            key={star}
            role="radio"
            aria-checked={value === star}
            aria-label={t("reviews.star", { count: star })}
            onClick={() => onChange?.(star)}
          >
            {star <= value ? <StarIcon /> : <StarBorderIcon />}
          </button>
        ) : star <= Math.round(value) ? (
          <StarIcon key={star} />
        ) : (
          <StarBorderIcon key={star} />
        ),
      )}
    </div>
  );
}
