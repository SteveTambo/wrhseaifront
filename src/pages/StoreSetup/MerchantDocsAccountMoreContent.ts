import {
  merchantDocsTopic as topic,
  type MerchantDocsArea,
  type MerchantDocsTopic,
} from "./MerchantDocsTypes";
import i18n from "../../i18n";
import "../../i18n/lazy";

const moreArea1Topics1 = (): MerchantDocsTopic[] => [
  topic(
    "overview",
    i18n.t("merchantDocs.merchantDocsAccountContent.overview"),
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.talkWithBuyersAndMerchants",
    ),
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.theWorkspaceInboxBringsMerchant",
    ),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.findAConversation",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.searchOrBrowseTheConversation",
        ),
      },
      {
        title: i18n.t("merchantDocs.merchantDocsAccountContent.replyInContext"),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.readTheRecentMessagesBefore",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.startANewMessage",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.useNewMessageToContact",
        ),
      },
    ],
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.neverSendPaymentCredentialsRecovery",
    ),
  ),
];

const moreArea1 = (): MerchantDocsArea => ({
  id: "messages",
  label: i18n.t("merchantDocs.merchantDocsAccountContent.messages"),
  href: "/account/store/messages",
  topics: [...moreArea1Topics1()],
});

const moreArea2Topics1 = (): MerchantDocsTopic[] => [
  topic(
    "overview",
    i18n.t("merchantDocs.merchantDocsAccountContent.overview"),
    i18n.t("merchantDocs.merchantDocsAccountContent.manageYourAccountDetails"),
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.yourAccountProfileHoldsThe",
    ),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.reviewYourProfile",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.openTheAccountTabAnd",
        ),
      },
      {
        title: i18n.t("merchantDocs.merchantDocsAccountContent.changeADetail"),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.updateTheRelevantFieldAnd",
        ),
      },
      {
        title: i18n.t("merchantDocs.merchantDocsAccountContent.protectAccess"),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.useAUniquePasswordAnd",
        ),
      },
    ],
  ),
];

const moreArea2 = (): MerchantDocsArea => ({
  id: "account",
  label: i18n.t("merchantDocs.merchantDocsAccountContent.account"),
  href: "/account/profile?tab=account",
  topics: [...moreArea2Topics1()],
});

const moreArea3Topics1 = (): MerchantDocsTopic[] => [
  topic(
    "overview",
    i18n.t("merchantDocs.merchantDocsAccountContent.overview"),
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.manageWalletConnectionsAndRewards",
    ),
    i18n.t("merchantDocs.merchantDocsAccountContent.theWalletAreaLetsYou"),
    [
      {
        title: i18n.t("merchantDocs.merchantDocsAccountContent.openWallet"),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.chooseWalletInYourProfile",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.reviewEachAction",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.readTheDisplayedAmountNetwork",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.keepKeysPrivate",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.neverShareASeedPhrase",
        ),
      },
    ],
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.walletTransactionsAreSignedBy",
    ),
  ),
];

const moreArea3 = (): MerchantDocsArea => ({
  id: "wallet",
  label: i18n.t("merchantDocs.merchantDocsAccountContent.wallet"),
  href: "/account/profile?tab=wallet",
  topics: [...moreArea3Topics1()],
});

const moreArea4Topics1 = (): MerchantDocsTopic[] => [
  topic(
    "add",
    i18n.t("merchantDocs.merchantDocsAccountContent.addSubmission"),
    i18n.t("merchantDocs.merchantDocsAccountContent.submitACarouselPromotion"),
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.advertisingLetsMerchantsSubmitCampaign",
    ),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.prepareASuitableImage",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.chooseASharpPromotionalPhoto",
        ),
      },
      {
        title: i18n.t("merchantDocs.merchantDocsAccountContent.cropAndSubmit"),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.positionTheImageInThe",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.payAndFinishSubmission",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.reviewTheCurrentFeeAnd",
        ),
      },
    ],
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.theCurrentFeeMonthlyLimits",
    ),
  ),
  topic(
    "submitted",
    i18n.t("merchantDocs.merchantDocsAccountContent.submitted"),
    i18n.t("merchantDocs.merchantDocsAccountContent.trackSubmittedCampaigns"),
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.submittedShowsCampaignsThatHave",
    ),
    [
      {
        title: i18n.t("merchantDocs.merchantDocsAccountContent.openSubmitted"),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.checkTheListForThe",
        ),
      },
      {
        title: i18n.t("merchantDocs.merchantDocsAccountContent.waitForReview"),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.aSubmittedCampaignIsNot",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.followUpIfNeeded",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.useTheDisplayedStatusAnd",
        ),
      },
    ],
  ),
];

const moreArea4Topics2 = (): MerchantDocsTopic[] => [
  topic(
    "accepted",
    i18n.t("merchantDocs.merchantDocsAccountContent.accepted"),
    i18n.t("merchantDocs.merchantDocsAccountContent.reviewAcceptedCampaigns"),
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.acceptedContainsCampaignsApprovedBy",
    ),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.checkTheSelectedImage",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.aSubmissionCanContainMultiple",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.checkItsRunDates",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.reviewWhetherItIsScheduled",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.planTheNextCampaign",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.useTheCurrentConfigurationAnd",
        ),
      },
    ],
  ),
  topic(
    "rejected",
    i18n.t("merchantDocs.merchantDocsAccountContent.rejected"),
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.understandRejectedCampaigns",
    ),
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.rejectedShowsCampaignsThatDid",
    ),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.readTheReviewResult",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.checkTheRejectionInformationFor",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.prepareACompliantImage",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.correctTheImageOrContent",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsAccountContent.checkCurrentEligibility",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsAccountContent.reviewTheActiveFeeAnd",
        ),
      },
    ],
  ),
];

const moreArea4 = (): MerchantDocsArea => ({
  id: "advertising",
  label: i18n.t("merchantDocs.merchantDocsAccountContent.advertising"),
  href: "/account/profile?tab=advertising",
  topics: [...moreArea4Topics1(), ...moreArea4Topics2()],
});

export const merchantDocsAccountMore = (): MerchantDocsArea[] => [
  moreArea1(),
  moreArea2(),
  moreArea3(),
  moreArea4(),
];
