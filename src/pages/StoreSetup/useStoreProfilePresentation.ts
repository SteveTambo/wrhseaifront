import { PUBLICATION_FEE_USDC } from "../../components/StorePublicationPaymentDialog/StorePublicationPaymentDialog";
import { reviewStateOf } from "./StoreReviewStatus";
import { formatFeeDate, RENEWAL_WINDOW_MS } from "./storeProfileHelpers";
import type { StoreProfile } from "../../api/storeProfileApi";
import type { StoreProfileDraft } from "./useStoreProfileDraft";

interface StoreProfilePresentationOptions {
  form: StoreProfileDraft;
  store: StoreProfile | null;
  tenantSlug?: string;
  shareToken: string | null;
  publicSiteUrl: string;
}

export default function useStoreProfilePresentation({
  form,
  store,
  tenantSlug,
  shareToken,
  publicSiteUrl,
}: StoreProfilePresentationOptions) {
  const reviewState = reviewStateOf(store);
  const paidUntil = store?.publicationFeePaidUntil || null;
  const yearStillPaid = Boolean(
    paidUntil && new Date(paidUntil).getTime() > Date.now(),
  );
  const needsPublicationFee =
    form.isPublic &&
    (reviewState === "rejected" ||
      (store?.isPublic === false && !yearStillPaid));
  const lapsedListing =
    Boolean(store?.publicationLapsedAt) && reviewState === "private";
  const renewalDue = Boolean(
    paidUntil &&
    store?.isPublic !== false &&
    (reviewState === "approved" || reviewState === "pending") &&
    new Date(paidUntil).getTime() - Date.now() <= RENEWAL_WINDOW_MS,
  );
  const awaitingReview = reviewState === "pending";
  const showPrivateAccess =
    Boolean(shareToken) && (!form.isPublic || awaitingReview);
  const storeSlug = store?.tenantSlug || tenantSlug;
  const showPublicAccess =
    Boolean(storeSlug) &&
    store?.isPublic === true &&
    form.isPublic &&
    !awaitingReview;
  const storeLink = showPrivateAccess
    ? {
        kind: "private" as const,
        url: `${publicSiteUrl}/store/private/${shareToken}`,
      }
    : showPublicAccess
      ? {
          kind: "public" as const,
          url: `${publicSiteUrl}/store/${encodeURIComponent(storeSlug!)}`,
        }
      : null;
  const relistsLapsed = form.isPublic && lapsedListing;
  const startsReview =
    form.isPublic &&
    store?.isPublic === false &&
    reviewState !== "rejected" &&
    !lapsedListing;
  const reapplyingAfterRejection = form.isPublic && reviewState === "rejected";
  const visibilityHint = form.isPublic
    ? reapplyingAfterRejection
      ? "Your store was not approved. Saving changes will submit a new paid review application."
      : relistsLapsed
        ? `Saving takes the ${PUBLICATION_FEE_USDC} USDC annual fee and puts your store back on the marketplace. It doesn't need a new review.`
        : startsReview
          ? yearStillPaid
            ? `Switching to public sends your store for review. Your listing is already paid until ${formatFeeDate(paidUntil)}, so there's no fee. It stays unlisted until it's approved.`
            : `Switching to public sends your store for review and takes the ${PUBLICATION_FEE_USDC} USDC annual fee. It stays unlisted until it's approved.`
          : paidUntil
            ? `Public stores are reviewed before they're listed in the marketplace. Your listing is paid until ${formatFeeDate(paidUntil)}.`
            : "Public stores are reviewed before they're listed in the marketplace."
    : "Private stores aren't listed anywhere, so they don't need review.";

  return {
    reviewState,
    paidUntil,
    yearStillPaid,
    needsPublicationFee,
    lapsedListing,
    renewalDue,
    awaitingReview,
    storeLink,
    qrIsPublic: storeLink?.kind === "public",
    relistsLapsed,
    visibilityHint,
    formatFeeDate,
  };
}
