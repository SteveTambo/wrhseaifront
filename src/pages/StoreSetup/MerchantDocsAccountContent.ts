import {
  merchantDocsTopic as topic,
  type MerchantDocsArea,
  type MerchantDocsTopic,
} from "./MerchantDocsTypes";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { merchantDocsAccountMore } from "./MerchantDocsAccountMoreContent";

const acctArea1Topics1 = (): MerchantDocsTopic[] => [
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
];

const acctArea1 = (): MerchantDocsArea => ({
  id: "categories",
  label: i18n.t("merchantDocs.merchantDocsAccountContent.categories"),
  href: "/account/store/categories",
  topics: [...acctArea1Topics1()],
});

const acctArea2Topics1 = (): MerchantDocsTopic[] => [
  topic(
    "details",
    i18n.t("merchantDocs.merchantDocsAccountContent.storeDetails"),
    i18n.t("merchantDocs.merchantDocsAccountContent.setUpYourPublicIdentity"),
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
    i18n.t("merchantDocs.merchantDocsAccountContent.areasConnectYourStoreAnd"),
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
];

const acctArea2 = (): MerchantDocsArea => ({
  id: "store-profile",
  label: i18n.t("merchantDocs.merchantDocsAccountContent.storeProfile"),
  href: "/account/store/profile",
  topics: [...acctArea2Topics1()],
});

const acctArea3Topics1 = (): MerchantDocsTopic[] => [
  topic(
    "overview",
    i18n.t("merchantDocs.merchantDocsAccountContent.overview"),
    i18n.t(
      "merchantDocs.merchantDocsAccountContent.giveTeammatesTheRightWorkspace",
    ),
    i18n.t("merchantDocs.merchantDocsAccountContent.teamAccessLetsStaffHandle"),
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
        title: i18n.t("merchantDocs.merchantDocsAccountContent.assignTheWork"),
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
    i18n.t("merchantDocs.merchantDocsAccountContent.teamMembersShouldUseTheir"),
  ),
];

const acctArea3 = (): MerchantDocsArea => ({
  id: "team",
  label: i18n.t("merchantDocs.merchantDocsAccountContent.myTeam"),
  href: "/account/profile?tab=team",
  topics: [...acctArea3Topics1()],
});

const acctArea4Topics1 = (): MerchantDocsTopic[] => [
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
        title: i18n.t("merchantDocs.merchantDocsAccountContent.setADateRange"),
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
];

const acctArea4 = (): MerchantDocsArea => ({
  id: "analytics",
  label: i18n.t("merchantDocs.merchantDocsAccountContent.analytics"),
  href: "/account/store/analytics",
  topics: [...acctArea4Topics1()],
});

export const merchantDocsAccount = (): MerchantDocsArea[] => [
  acctArea1(),
  acctArea2(),
  acctArea3(),
  acctArea4(),
  ...merchantDocsAccountMore(),
];

export const merchantDocsAgents = (): MerchantDocsArea => ({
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
});
