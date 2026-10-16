const PIN_STEPS = [
  {
    title: "Open the store you want",
    body: "A public storefront you found on the marketplace, or a private one someone sent you a link to. Either works. A private store pins by its own link and stays as unlisted afterwards as it was before.",
  },
  {
    title: "Add it to your home screen",
    body: "On an iPhone that's the Share button, then Add to Home Screen. On Android the browser offers Install outright. There is no App Store listing to find and nothing to download. The button in the footer walks you through whichever one you're on.",
  },
  {
    title: "The icon is the store's own",
    body: "Its logo, its name, not WRHSE's. Pin three storefronts and you get three separate icons, because each store hands the browser its own app description rather than sharing the marketplace's.",
  },
  {
    title: "It opens straight into that store",
    body: "Full screen, no address bar, on the store's own shelves rather than the marketplace front page. The rest of WRHSE is still one tap away. The cart, checkout and every other store stay inside the same window.",
  },
];

// The admission flow, matching what the code does.
const DOOR_STEPS = [
  {
    title: "List the event",
    body: "Open a storefront in the Events area and add the ticket like any other listing. Mark where the sale has got to, whether early bird, advance, or sold out, and change it as the night fills up.",
  },
  {
    title: "Tickets mint themselves",
    body: "When someone pays, the tickets are created on the server, one per seat: an order for four produces four separate codes, not one pass counted four times. Nothing is issued from the buyer's browser, so a request can't ask for free admissions.",
  },
  {
    title: "The buyer gets a printable pass",
    body: "An A6 PDF, one page per seat, each with its own QR and the code printed underneath. They can screenshot it, print it, or forward a single page to whoever they're bringing.",
  },
  {
    title: "Your phone is the scanner",
    body: "Open Tickets in your dashboard and scan the QR with any camera. If the print is poor or the light is bad, type the code instead. The same check runs either way.",
  },
  {
    title: "One yes or no",
    body: "First scan admits and stamps who admitted it. A second scan of the same ticket is refused as already used, and a code you never issued comes back as unknown rather than being quietly waved through.",
  },
];

// Goods pickup: the code is created with the order, appears on the
// receipt and email, and POST /orders/collect/:code marks it collected.
// Cinema. Matches docs/CINEMA.md and the code: lib/cinema.ts (screening
// fields), lib/cinemaReservations.ts (held places), the door's screening
// selection and the cancellation panel. Keep in step.
const CINEMA_STEPS = [
  {
    title: "List each screening",
    body: "Choose Cinema in Store Setup, then add one listing per showing: the film, the auditorium, the venue address and time zone, when it starts and ends, when sales close, the admission window and the number of places. Times are read in the venue's own time zone, whatever the browser's.",
  },
  {
    title: "Places are held while someone pays",
    body: "It's general admission with a fixed capacity. When a buyer starts checkout their places are held, and the database refuses to hold or sell more than the room has, even when two buyers go for the last seat at once. Places held for a payment that never lands are given back.",
  },
  {
    title: "One screening per checkout",
    body: "A ticket order is for a single screening. Snacks and drinks are Food listings, bought in their own order with their own collection QR, so tickets are never held up waiting for popcorn.",
  },
  {
    title: "A purple and black pass for every seat",
    body: "An A5 PDF, one page per seat, each with its own QR and code and the film, time, screen and venue printed on it. Event tickets are red and black, so the door can tell the two apart.",
  },
  {
    title: "Choose the screening, then scan",
    body: "At the door, pick tonight's screening in Tickets and scan. A ticket for another screening is refused, and so is one outside the admission window. Each ticket admits once, and tickets from a refunded order stop working.",
  },
  {
    title: "If a screening is cancelled",
    body: "Before it starts and before anyone has been admitted, cancel it from the screening's edit screen. Sales and admission stop and every buyer is emailed. You refund from your own wallet and record the transaction, because WRHSE never holds anyone's money.",
  },
];

const COLLECT_STEPS = [
  {
    title: "Every order gets a collection code",
    body: "Created with the order itself, on the server, the moment the payment settles. One per order, with the same 128 bits of randomness as an event ticket because it does the same job.",
  },
  {
    title: "It's on the buyer's receipt",
    body: "The receipt PDF carries it as a QR, with the code printed beside it for a cracked screen or a scanner that won't focus. It's in the confirmation email too, so closing the tab doesn't lose it.",
  },
  {
    title: "Your phone is the counter",
    body: "Open Orders in your dashboard and scan. The order comes up with the buyer's name and what they bought, so you know what you're handing over before you hand it over.",
  },
  {
    title: "The scan is what marks it collected",
    body: 'First scan hands it over and stamps the moment. A second scan of the same order says it\'s already been collected and tells you exactly when. That settles "I never got it" on the spot rather than leaving it to be argued about later.',
  },
  {
    title: "No scan, no handover",
    body: "There's no button to mark an order collected by hand. The only way an order changes hands on WRHSE is a scan of the buyer's own code. The record can't be filled in after the fact by anyone.",
  },
];

// Public stores are reviewed and listed in area directories. Private
// stores are auto-approved, unlisted, and reachable by share link. Both
// use the same checkout.
const PUBLIC_STORE_POINTS = [
  {
    title: "Listed in marketplace areas",
    body: "A public store appears in Fashion, Merchandise, Accessories, Beauty, Food, Cinema or Events alongside every other approved storefront. Buyers browsing the marketplace can find it without a direct link.",
  },
  {
    title: "Reviewed before it goes live",
    body: "Because buyers pay merchants directly with no escrow to fall back on, every public store is vetted first. It stays invisible until that review clears. That is the only real protection a buyer has before money changes hands.",
  },
  {
    title: "The same checkout, the same fees",
    body: "Going public keeps the same checkout and 1.6% transaction fee on sales, plus a 150 USDC annual public store fee, paid when you apply to be listed and each year you stay listed. The fee covers the review for public listings; the difference is discoverability.",
  },
];

const PRIVATE_STORE_POINTS = [
  {
    title: "Only people with your link can see it",
    body: "A private store is never shown in any area directory and never appears in search. It's reachable exclusively via the unique link WRHSE generates for it. Share that link and whoever has it can browse and buy.",
  },
  {
    title: "No review queue",
    body: "Private stores are approved automatically and have no annual public store fee. There's no wait. Set up the profile, flip the toggle, and the link is live. Useful for a wholesale client list, a sample sale, or a soft launch before you're ready to go public.",
  },
  {
    title: "Switching to public starts a fresh review",
    body: "Moving a private store into the public marketplace deliberately resets its status to pending and routes it through the same vetting as any other new public store. A private approval doesn't carry over.",
  },
];

const ASSISTANT_POINTS = [
  {
    title: "It answers the buying questions",
    body: "How payment works, which wallets connect, where it ships, what happens if something arrives wrong.",
  },
  {
    title: "It finds listings",
    body: "Ask for something in the catalogue, such as a garment, a print, or a ticket, and it comes back with the listings, each one a tap from its page.",
  },
  {
    title: "No account needed",
    body: "It's there before you sign in or connect anything. Every question is answered on its own, with no history kept on either side.",
  },
];

// Matches merchantAssistant: answers come from the store's own records,
// never guesses or other stores' data.
const MERCHANT_ASSISTANT_POINTS = [
  {
    title: "It checks tickets and orders",
    body: "Scan a code or paste one in and it tells you whether it's been used or collected, and when. The answer comes straight from your store's own records, not a guess.",
  },
  {
    title: "It knows your numbers",
    body: '"How many orders today" or "tickets sold for <event>" get a real count back. Revenue too, filtered by today, yesterday, this week or this month.',
  },
  {
    title: "The same chat, a different mode",
    body: "There's nothing extra to install. Sign in with a registered storefront and the assistant on every page switches to yours automatically.",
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
