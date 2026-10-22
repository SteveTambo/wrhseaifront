import i18n from "../../i18n";
import "../../i18n/lazy";
const PIN_STEPS = [
  {
    title: i18n.t("pagesText.whatIsWrhseContent.openTheStoreYouWant"),
    body: i18n.t("pagesText.whatIsWrhseContent.aPublicStorefrontYouFound"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.addItToYourHome"),
    body: i18n.t("pagesText.whatIsWrhseContent.onAnIphoneThatS"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.theIconIsTheStore"),
    body: i18n.t("pagesText.whatIsWrhseContent.itsLogoItsNameNot"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.itOpensStraightIntoThat"),
    body: i18n.t("pagesText.whatIsWrhseContent.fullScreenNoAddressBar"),
  },
];

// The admission flow, matching what the code does.
const DOOR_STEPS = [
  {
    title: i18n.t("pagesText.whatIsWrhseContent.listTheEvent"),
    body: i18n.t("pagesText.whatIsWrhseContent.openAStorefrontInThe"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.ticketsMintThemselves"),
    body: i18n.t("pagesText.whatIsWrhseContent.whenSomeonePaysTheTickets"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.theBuyerGetsAPrintable"),
    body: i18n.t("pagesText.whatIsWrhseContent.anA6PdfOnePage"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.yourPhoneIsTheScanner"),
    body: i18n.t("pagesText.whatIsWrhseContent.openTicketsInYourDashboard"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.oneYesOrNo"),
    body: i18n.t("pagesText.whatIsWrhseContent.firstScanAdmitsAndStamps"),
  },
];

// Goods pickup: the code is created with the order, appears on the
// receipt and email, and POST /orders/collect/:code marks it collected.
// Cinema. Matches docs/CINEMA.md and the code: lib/cinema.ts (screening
// fields), lib/cinemaReservations.ts (held places), the door's screening
// selection and the cancellation panel. Keep in step.
const CINEMA_STEPS = [
  {
    title: i18n.t("pagesText.whatIsWrhseContent.listEachScreening"),
    body: i18n.t("pagesText.whatIsWrhseContent.chooseCinemaInStoreSetup"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.placesAreHeldWhileSomeone"),
    body: i18n.t("pagesText.whatIsWrhseContent.itSGeneralAdmissionWith"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.oneScreeningPerCheckout"),
    body: i18n.t("pagesText.whatIsWrhseContent.aTicketOrderIsFor"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.aPurpleAndBlackPass"),
    body: i18n.t("pagesText.whatIsWrhseContent.anA5PdfOnePage"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.chooseTheScreeningThenScan"),
    body: i18n.t("pagesText.whatIsWrhseContent.atTheDoorPickTonight"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.ifAScreeningIsCancelled"),
    body: i18n.t("pagesText.whatIsWrhseContent.beforeItStartsAndBefore"),
  },
];

const COLLECT_STEPS = [
  {
    title: i18n.t("pagesText.whatIsWrhseContent.everyOrderGetsACollection"),
    body: i18n.t("pagesText.whatIsWrhseContent.createdWithTheOrderItself"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.itSOnTheBuyer"),
    body: i18n.t("pagesText.whatIsWrhseContent.theReceiptPdfCarriesIt"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.yourPhoneIsTheCounter"),
    body: i18n.t("pagesText.whatIsWrhseContent.openOrdersInYourDashboard"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.theScanIsWhatMarks"),
    body: i18n.t("pagesText.whatIsWrhseContent.firstScanHandsItOver"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.noScanNoHandover"),
    body: i18n.t("pagesText.whatIsWrhseContent.thereSNoButtonTo"),
  },
];

// Public stores are reviewed and listed in area directories. Private
// stores are auto-approved, unlisted, and reachable by share link. Both
// use the same checkout.
const PUBLIC_STORE_POINTS = [
  {
    title: i18n.t("pagesText.whatIsWrhseContent.listedInMarketplaceAreas"),
    body: i18n.t("pagesText.whatIsWrhseContent.aPublicStoreAppearsIn"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.reviewedBeforeItGoesLive"),
    body: i18n.t(
      "pagesText.whatIsWrhseContent.becauseBuyersPayMerchantsDirectly",
    ),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.theSameCheckoutTheSame"),
    body: i18n.t("pagesText.whatIsWrhseContent.goingPublicKeepsTheSame"),
  },
];

const PRIVATE_STORE_POINTS = [
  {
    title: i18n.t("pagesText.whatIsWrhseContent.onlyPeopleWithYourLink"),
    body: i18n.t("pagesText.whatIsWrhseContent.aPrivateStoreIsNever"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.noReviewQueue"),
    body: i18n.t(
      "pagesText.whatIsWrhseContent.privateStoresAreApprovedAutomatically",
    ),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.switchingToPublicStartsA"),
    body: i18n.t("pagesText.whatIsWrhseContent.movingAPrivateStoreInto"),
  },
];

const ASSISTANT_POINTS = [
  {
    title: i18n.t("pagesText.whatIsWrhseContent.itAnswersTheBuyingQuestions"),
    body: i18n.t("pagesText.whatIsWrhseContent.howPaymentWorksWhichWallets"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.itFindsListings"),
    body: i18n.t("pagesText.whatIsWrhseContent.askForSomethingInThe"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.noAccountNeeded"),
    body: i18n.t("pagesText.whatIsWrhseContent.itSThereBeforeYou"),
  },
];

// Matches merchantAssistant: answers come from the store's own records,
// never guesses or other stores' data.
const MERCHANT_ASSISTANT_POINTS = [
  {
    title: i18n.t("pagesText.whatIsWrhseContent.itChecksTicketsAndOrders"),
    body: i18n.t("pagesText.whatIsWrhseContent.scanACodeOrPaste"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.itKnowsYourNumbers"),
    body: i18n.t("pagesText.whatIsWrhseContent.howManyOrdersTodayOr"),
  },
  {
    title: i18n.t("pagesText.whatIsWrhseContent.theSameChatADifferent"),
    body: i18n.t("pagesText.whatIsWrhseContent.thereSNothingExtraTo"),
  },
];

export {
  PIN_STEPS,
  DOOR_STEPS,
  CINEMA_STEPS,
  COLLECT_STEPS,
  PUBLIC_STORE_POINTS,
  PRIVATE_STORE_POINTS,
  ASSISTANT_POINTS,
  MERCHANT_ASSISTANT_POINTS,
};
