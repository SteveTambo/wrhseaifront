import { PUBLICATION_FEE_USDC } from "../../components/StorePublicationPaymentDialog/StorePublicationPaymentDialog";
import i18n from "../../i18n";
import "../../i18n/lazy";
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
      ? i18n.t("merchantMsg.notApproved")
      : relistsLapsed
        ? i18n.t("merchantMsg.relist", { fee: PUBLICATION_FEE_USDC })
        : startsReview
          ? yearStillPaid
            ? i18n.t("merchantMsg.switchPaid", {
                date: formatFeeDate(paidUntil),
              })
            : i18n.t("merchantMsg.switchFee", { fee: PUBLICATION_FEE_USDC })
          : paidUntil
            ? i18n.t("merchantMsg.publicPaid", {
                date: formatFeeDate(paidUntil),
              })
            : i18n.t("merchantMsg.publicReviewed")
    : i18n.t("merchantMsg.privateNoReview");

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
