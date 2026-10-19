import {
  merchantDocsTopic as topic,
  type MerchantDocsArea,
} from "./MerchantDocsTypes";
import i18n from "../../i18n";
import "../../i18n/lazy";

export const MERCHANT_DOCS_ACCOUNT: MerchantDocsArea[] = [
  {
    id: "categories",
    label: i18n.t("merchantDocs.merchantDocsAccountContent.categories"),
    href: "/account/store/categories",
    topics: [
      topic(
        "overview",
        i18n.t("merchantDocs.merchantDocsAccountContent.overview"),
        i18n.t("merchantDocs.merchantDocsAccountContent.organizeTheStorefront"),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.categoriesGiveBuyersASimple",
        ),
        [
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.createACategory",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.addAClearCategoryName",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.addSubcategoriesWhenUseful",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.useSubcategoriesToMakeA",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.keepAssignmentsCurrent",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.reviewCategoryImagesAndArea",
            ),
          },
        ],
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.aCategoryWithProductsAssigned",
        ),
      ),
    ],
  },
  {
    id: "store-profile",
    label: i18n.t("merchantDocs.merchantDocsAccountContent.storeProfile"),
    href: "/account/store/profile",
    topics: [
      topic(
        "details",
        i18n.t("merchantDocs.merchantDocsAccountContent.storeDetails"),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.setUpYourPublicIdentity",
        ),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.storeDetailsControlHowBuyers",
        ),
        [
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.addStoreIdentity",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.setTheStoreNameDescription",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.explainYourOffer",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.describeWhatYouSellAnd",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.chooseVisibilityAndSave",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.reviewWhetherTheStoreShould",
            ),
          },
        ],
        i18n.t("merchantDocs.merchantDocsAccountContent.theStoreLinkAndQr"),
      ),
      topic(
        "areas",
        i18n.t("merchantDocs.merchantDocsAccountContent.areas"),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.chooseWhereTheStoreAppears",
        ),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.areasConnectYourStoreAnd",
        ),
        [
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.selectStoreAreas",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.chooseEachMarketplaceAreaThat",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.reviewCategoryAssignments",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.makeSureEveryCategoryIs",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.saveAreasAndLocation",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.saveTheAreaChangesSeparately",
            ),
          },
        ],
        i18n.t("merchantDocs.merchantDocsAccountContent.anAreaCannotBeRemoved"),
      ),
    ],
  },
  {
    id: "team",
    label: i18n.t("merchantDocs.merchantDocsAccountContent.myTeam"),
    href: "/account/profile?tab=team",
    topics: [
      topic(
        "overview",
        i18n.t("merchantDocs.merchantDocsAccountContent.overview"),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.giveTeammatesTheRightWorkspace",
        ),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.teamAccessLetsStaffHandle",
        ),
        [
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.inviteATeammate",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.openMyTeamInYour",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.assignTheWork",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.giveTheTeammateTheRelevant",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.reviewAccessRegularly",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.checkActiveMembersAndAssignments",
            ),
          },
        ],
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.teamMembersShouldUseTheir",
        ),
      ),
    ],
  },
  {
    id: "analytics",
    label: i18n.t("merchantDocs.merchantDocsAccountContent.analytics"),
    href: "/account/store/analytics",
    topics: [
      topic(
        "overview",
        i18n.t("merchantDocs.merchantDocsAccountContent.overview"),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.understandStorePerformance",
        ),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.analyticsSummarizesRecordedStoreActivity",
        ),
        [
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.setADateRange",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.chooseThePeriodYouWant",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.chooseTheSalesScope",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.switchBetweenTheAvailableStore",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.exportWhenNeeded",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.useExportCsvToContinue",
            ),
          },
        ],
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.analyticsReflectsRecordedDataNewly",
        ),
      ),
    ],
  },
  {
    id: "messages",
    label: i18n.t("merchantDocs.merchantDocsAccountContent.messages"),
    href: "/account/store/messages",
    topics: [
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
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.replyInContext",
            ),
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
    ],
  },
  {
    id: "account",
    label: i18n.t("merchantDocs.merchantDocsAccountContent.account"),
    href: "/account/profile?tab=account",
    topics: [
      topic(
        "overview",
        i18n.t("merchantDocs.merchantDocsAccountContent.overview"),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.manageYourAccountDetails",
        ),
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
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.changeADetail",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.updateTheRelevantFieldAnd",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.protectAccess",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.useAUniquePasswordAnd",
            ),
          },
        ],
      ),
    ],
  },
  {
    id: "wallet",
    label: i18n.t("merchantDocs.merchantDocsAccountContent.wallet"),
    href: "/account/profile?tab=wallet",
    topics: [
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
    ],
  },
  {
    id: "advertising",
    label: i18n.t("merchantDocs.merchantDocsAccountContent.advertising"),
    href: "/account/profile?tab=advertising",
    topics: [
      topic(
        "add",
        i18n.t("merchantDocs.merchantDocsAccountContent.addSubmission"),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.submitACarouselPromotion",
        ),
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
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.cropAndSubmit",
            ),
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
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.trackSubmittedCampaigns",
        ),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.submittedShowsCampaignsThatHave",
        ),
        [
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.openSubmitted",
            ),
            body: i18n.t(
              "merchantDocs.merchantDocsAccountContent.checkTheListForThe",
            ),
          },
          {
            title: i18n.t(
              "merchantDocs.merchantDocsAccountContent.waitForReview",
            ),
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
      topic(
        "accepted",
        i18n.t("merchantDocs.merchantDocsAccountContent.accepted"),
        i18n.t(
          "merchantDocs.merchantDocsAccountContent.reviewAcceptedCampaigns",
        ),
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
    ],
  },
];

export const MERCHANT_DOCS_AGENTS: MerchantDocsArea = {
  id: "agents",
  label: i18n.t("merchantDocs.merchantDocsAccountContent.agents"),
  href: "/account/store/agents",
  topics: [
    topic(
      "codex",
      i18n.t("merchantDocs.merchantDocsAccountContent.codex"),
      i18n.t("merchantDocs.merchantDocsAccountContent.connectCodexToWrhse"),
      i18n.t("merchantDocs.merchantDocsAccountContent.connectCodexCliOrThe"),
      [],
    ),
    topic(
      "claude-code",
      i18n.t("merchantDocs.merchantDocsAccountContent.claudeCode"),
      i18n.t(
        "merchantDocs.merchantDocsAccountContent.connectClaudeCodeToWrhse",
      ),
      i18n.t("merchantDocs.merchantDocsAccountContent.connectClaudeCodeToYour"),
      [],
    ),
    topic(
      "github-copilot",
      i18n.t("merchantDocs.merchantDocsAccountContent.githubCopilot"),
      i18n.t(
        "merchantDocs.merchantDocsAccountContent.connectGithubCopilotToWrhse",
      ),
      i18n.t(
        "merchantDocs.merchantDocsAccountContent.connectGithubCopilotChatIn",
      ),
      [],
    ),
    topic(
      "opencode",
      i18n.t("merchantDocs.merchantDocsAccountContent.opencode"),
      i18n.t("merchantDocs.merchantDocsAccountContent.connectOpencodeToWrhse"),
      i18n.t(
        "merchantDocs.merchantDocsAccountContent.installOpencodeAndConnectIts",
      ),
      [],
    ),
  ],
};
