import {
  merchantDocsTopic as topic,
  type MerchantDocsArea,
  type MerchantDocsTopic,
} from "./MerchantDocsTypes";
import i18n from "../../i18n";
import "../../i18n/lazy";

const opsArea1Topics1 = (): MerchantDocsTopic[] => [
  topic(
    "owned",
    i18n.t("merchantDocs.merchantDocsOperationsContent.products"),
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.createAndManageProducts",
    ),
    i18n.t("merchantDocs.merchantDocsOperationsContent.yourProductsViewIsThe"),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.addTheEssentials",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.chooseAddProductThenEnter",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.makeTheListingEasyTo",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.addClearPhotosAndAccurate",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.reviewTheStorefront",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.openTheSavedProductTo",
        ),
      },
    ],
    i18n.t("merchantDocs.merchantDocsOperationsContent.aProductMayBeHeld"),
  ),
  topic(
    "shared",
    i18n.t("merchantDocs.merchantDocsOperationsContent.sharedWithMe"),
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.workWithProductsSharedTo",
    ),
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.thisViewCollectsProductsAnother",
    ),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.reviewTheIncomingOffer",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.checkTheProductDetailsAnd",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.useTheSharedItem",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.selectTheProductToView",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.askTheOwnerAboutChanges",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.ifTheListingNeedsCorrection",
        ),
      },
    ],
  ),
];

const opsArea1Topics2 = (): MerchantDocsTopic[] => [
  topic(
    "shared-by-me",
    i18n.t("merchantDocs.merchantDocsOperationsContent.productsIShared"),
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.manageProductsYouShared",
    ),
    i18n.t("merchantDocs.merchantDocsOperationsContent.seeItemsYouHaveMade"),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.chooseAProduct",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.shareFromYourProductList",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.selectTheRecipient",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.chooseTheMerchantOrTeam",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.reviewAccessLater",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.returnHereToSeeShared",
        ),
      },
    ],
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.sharingGivesAccessToThe",
    ),
  ),
  topic(
    "archived",
    i18n.t("merchantDocs.merchantDocsOperationsContent.archived"),
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.restoreOrRetireOldProducts",
    ),
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.archivingRemovesAProductFrom",
    ),
    [
      {
        title: i18n.t("merchantDocs.merchantDocsOperationsContent.findTheItem"),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.openArchivedAndUseThe",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.checkBeforeRestoring",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.confirmThePriceQuantityAnd",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.restoreWhenReady",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.useTheRestoreActionTo",
        ),
      },
    ],
  ),
];

const opsArea1 = (): MerchantDocsArea => ({
  id: "products",
  label: i18n.t("merchantDocs.merchantDocsOperationsContent.products"),
  href: "/account/store/products",
  topics: [...opsArea1Topics1(), ...opsArea1Topics2()],
});

const opsArea2Topics1 = (): MerchantDocsTopic[] => [
  topic(
    "active",
    i18n.t("merchantDocs.merchantDocsOperationsContent.active"),
    i18n.t("merchantDocs.merchantDocsOperationsContent.fulfilCurrentOrders"),
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.activeOrdersShowPurchasesThat",
    ),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.startWithPlaced",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.openAPlacedOrderAnd",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.arrangeDelivery",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.contactTheBuyerWhenNeeded",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.markItDelivered",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.updateTheOrderAfterDelivery",
        ),
      },
    ],
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.wrhseRecordsTheOrderAnd",
    ),
  ),
  topic(
    "archived",
    i18n.t("merchantDocs.merchantDocsOperationsContent.archived"),
    i18n.t("merchantDocs.merchantDocsOperationsContent.reviewArchivedOrders"),
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.archivedOrdersAreKeptFor",
    ),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.searchTheHistory",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.useTheOrderListAnd",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.reviewItsFinalStatus",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.checkWhetherItWasDelivered",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.restoreIfFollowUpIs",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.restoreAnArchivedOrderTo",
        ),
      },
    ],
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.archivingDoesNotChangePayment",
    ),
  ),
];

const opsArea2 = (): MerchantDocsArea => ({
  id: "orders",
  label: i18n.t("merchantDocs.merchantDocsOperationsContent.orders"),
  href: "/account/store/orders",
  topics: [...opsArea2Topics1()],
});

const opsArea3Topics1 = (): MerchantDocsTopic[] => [
  topic(
    "active",
    i18n.t("merchantDocs.merchantDocsOperationsContent.active"),
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.validateTicketsAtTheDoor",
    ),
    i18n.t("merchantDocs.merchantDocsOperationsContent.useTheActiveTicketList"),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.chooseTheEvent",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.filterTheListToThe",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.scanOrEnterACode",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.useASupportedCameraScanner",
        ),
      },
      {
        title: i18n.t("merchantDocs.merchantDocsOperationsContent.admitOnce"),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.aValidScanMarksThe",
        ),
      },
    ],
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.ticketsBecomeUnavailableForPurchase",
    ),
  ),
  topic(
    "archived",
    i18n.t("merchantDocs.merchantDocsOperationsContent.archived"),
    i18n.t("merchantDocs.merchantDocsOperationsContent.findPastEventTickets"),
    i18n.t(
      "merchantDocs.merchantDocsOperationsContent.archivedTicketsPreserveTicketAnd",
    ),
    [
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.openArchived",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.switchTheTicketListTo",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.filterByUseStatus",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.useAllUnusedOrUsed",
        ),
      },
      {
        title: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.restoreWhenAppropriate",
        ),
        body: i18n.t(
          "merchantDocs.merchantDocsOperationsContent.restoreATicketIfIt",
        ),
      },
    ],
  ),
];

const opsArea3 = (): MerchantDocsArea => ({
  id: "tickets",
  label: i18n.t("merchantDocs.merchantDocsOperationsContent.tickets"),
  href: "/account/store/tickets",
  topics: [...opsArea3Topics1()],
});

// A function, not a constant: the messages are read when it runs, so a language
// chosen after this module loads still reaches the docs.
export const merchantDocsOperations = (): MerchantDocsArea[] => [
  opsArea1(),
  opsArea2(),
  opsArea3(),
];
