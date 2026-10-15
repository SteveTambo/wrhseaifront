import { Link } from "react-router-dom";
import type { SvgIconComponent } from "@mui/icons-material";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import HourglassTopOutlinedIcon from "@mui/icons-material/HourglassTopOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import HighlightOffOutlinedIcon from "@mui/icons-material/HighlightOffOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";

// Dispatched after a profile save so StoreSetupLayout's status updates.
export const STORE_SAVED_EVENT = "wrhse:store-saved";

type StoreReview = {
  status?: string | null;
  isPublic?: boolean;
  reviewedAt?: string | null;
  reviewNote?: string | null;
};

type ReviewState = "pending" | "approved" | "rejected" | "blocked" | "private";
type TrackerStatus = "done" | "current" | "failed" | "upcoming";

type ReviewTrackerStep = {
  key: string;
  label: string;
  icon: SvgIconComponent;
  status: TrackerStatus;
  date?: string | null;
};

// A store's review state (mirrors wrhseapi's lib/storeReview.js). Public
// stores are reviewed before listing, private ones are approved on save,
// and a rejection blocks setup until recovery or a new admin decision.
export function reviewStateOf(
  store: StoreReview | null | undefined,
): ReviewState | null {
  if (!store?.status) return null;
  if (store.status === "REJECTED") return "rejected";
  if (store.status === "BLOCKED") return "blocked";
  if (store.status === "PENDING") return "pending";
  return store.isPublic === false ? "private" : "approved";
}

const formatDate = (value: string | null | undefined) =>
  value
    ? new Date(value).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

const STATES: Record<
  ReviewState,
  {
    icon: SvgIconComponent;
    title: string;
    body: (store: StoreReview) => string;
    compactTitle: string;
    compactBody: (store: StoreReview) => string;
  }
> = {
  pending: {
    icon: HourglassTopOutlinedIcon,
    title: "Under review",
    body: () =>
      "Every public store is checked before it's listed. Keep setting up. Add your products and categories now. It stays out of the marketplace, but people with your private link can still visit.",
    compactTitle: "Your store is under review",
    compactBody: () =>
      "It stays out of the marketplace until approved; your private link still works.",
  },
  approved: {
    icon: VerifiedOutlinedIcon,
    title: "Live on the marketplace",
    body: (store) => {
      const on = formatDate(store.reviewedAt);
      return `${on ? `Approved ${on}. ` : ""}Buyers can find your store in the marketplace areas you picked.`;
    },
    compactTitle: "Your store is live",
    compactBody: () => "Buyers can find it in the marketplace.",
  },
  rejected: {
    icon: HighlightOffOutlinedIcon,
    title: "Not approved",
    body: () =>
      "Your store isn't visible to buyers. Sort out what the review team describes below, then contact support to be reviewed again. Saving changes doesn't reopen a review on its own.",
    compactTitle: "Your store isn't listed",
    compactBody: (store) =>
      store.reviewNote ||
      "Buyers can't see it. Contact support if you think this is a mistake.",
  },
  blocked: {
    icon: BlockOutlinedIcon,
    title: "Store blocked",
    body: () =>
      "This store has been blocked by the WRHSE team. Kindly contact support.",
    compactTitle: "Your store is blocked",
    compactBody: () => "Kindly contact support.",
  },
  private: {
    icon: LockOutlinedIcon,
    title: "Private store",
    body: () =>
      "It isn't listed in the marketplace, so there's nothing to review. Anyone with your private link can visit and buy. Switch to public to apply for a listing.",
    compactTitle: "Your store is private",
    compactBody: () => "Only people with your link can see it.",
  },
};

// The review's three stops. Private stores never go through review, so they
// get no tracker at all rather than one stuck at the start.
function trackerSteps(
  state: ReviewState,
  store: StoreReview,
): ReviewTrackerStep[] {
  const reviewed = formatDate(store.reviewedAt);
  return [
    {
      key: "applied",
      label: "Applied",
      icon: SendOutlinedIcon,
      status: "done",
    },
    {
      key: "review",
      label: "Under review",
      icon: HourglassTopOutlinedIcon,
      status: state === "pending" ? "current" : "done",
    },
    state === "rejected"
      ? {
          key: "outcome",
          label: "Not approved",
          icon: HighlightOffOutlinedIcon,
          status: "failed",
          date: reviewed,
        }
      : {
          key: "outcome",
          label: "Live",
          icon: VerifiedOutlinedIcon,
          status: state === "approved" ? "done" : "upcoming",
          date: state === "approved" ? reviewed : null,
        },
  ];
}

// Storefront icon in a tinted disc with the state's badge.
function StatusGraphic({
  state,
  size,
}: {
  state: ReviewState;
  size: "small" | "large";
}) {
  const Badge = STATES[state].icon;
  return (
    <span
      className={`storeReviewGraphic storeReviewGraphic--${size}`}
      aria-hidden="true"
    >
      <StorefrontOutlinedIcon className="storeReviewGraphicStore" />
      <span className="storeReviewGraphicBadge">
        <Badge />
      </span>
    </span>
  );
}

// The store's review status. `compact` is the one-line version shown above
// Store Setup's tabs; the full card, with the tracker and any reason from
// the review team, sits on the Store Profile page.
export default function StoreReviewStatus({
  store,
  compact = false,
}: {
  store: StoreReview | null | undefined;
  compact?: boolean;
}) {
  const state = reviewStateOf(store);
  if (!store || !state) return null;
  const copy = STATES[state];

  if (compact) {
    return (
      <div
        className={`storeReview storeReview--${state} storeReview--compact`}
        role="status"
      >
        <StatusGraphic state={state} size="small" />
        <div className="storeReviewText">
          <strong>{copy.compactTitle}</strong>
          <span>{copy.compactBody(store)}</span>
        </div>
        <Link className="storeReviewLink" to="/account/store/profile">
          Details
        </Link>
      </div>
    );
  }

  const steps = ["private", "blocked"].includes(state)
    ? null
    : trackerSteps(state, store);

  return (
    <section
      className={`storeReview storeReview--${state}`}
      aria-label="Store review status"
    >
      <div className="storeReviewHead">
        <StatusGraphic state={state} size="large" />
        <div className="storeReviewText">
          <span className="storeReviewEyebrow">Store review</span>
          <strong>{copy.title}</strong>
          <span>{copy.body(store)}</span>
        </div>
      </div>

      {steps && (
        <ol className="storeReviewTracker">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <li
                key={step.key}
                className={`storeReviewStep storeReviewStep--${step.status}`}
                aria-current={step.status === "current" ? "step" : undefined}
              >
                <span className="storeReviewStepIcon">
                  <Icon fontSize="inherit" />
                </span>
                <span className="storeReviewStepLabel">{step.label}</span>
                {step.date && (
                  <span className="storeReviewStepDate">{step.date}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {state === "rejected" && (
        <div className="storeReviewNote">
          <strong>Reason from the review team</strong>
          <p>{store.reviewNote || "No reason was given."}</p>
          <Link to="/contact">Contact support</Link>
        </div>
      )}
    </section>
  );
}
