import {
  merchantDocsTopic as topic,
  type MerchantDocsArea,
} from "./MerchantDocsTypes";

export const MERCHANT_DOCS_OPERATIONS: MerchantDocsArea[] = [
  {
    id: "products",
    label: "Products",
    href: "/account/store/products",
    topics: [
      topic(
        "owned",
        "Products",
        "Create and manage products",
        "Your Products view is the home for items listed by your store. Keep the listing clear, current, and ready for a buyer to act on.",
        [
          {
            title: "Add the essentials",
            body: "Choose Add product, then enter a title, price, quantity, category, and the details buyers need to understand what is included.",
          },
          {
            title: "Make the listing easy to trust",
            body: "Add clear photos and accurate descriptions. Check availability and delivery details before saving.",
          },
          {
            title: "Review the storefront",
            body: "Open the saved product to confirm its price, images, and category appear as intended. Edit it whenever the offer changes.",
          },
        ],
        "A product may be held from public display while store setup or review requirements are incomplete.",
      ),
      topic(
        "shared",
        "Shared with me",
        "Work with products shared to you",
        "This view collects products another merchant has made available to your team or store. The owner remains responsible for the original listing.",
        [
          {
            title: "Review the incoming offer",
            body: "Check the product details and the sharing merchant before adding it to your workflow.",
          },
          {
            title: "Use the shared item",
            body: "Select the product to view the available details and any assigned work. Shared access does not transfer ownership.",
          },
          {
            title: "Ask the owner about changes",
            body: "If the listing needs correction, contact the product owner so edits happen at the source.",
          },
        ],
      ),
      topic(
        "shared-by-me",
        "Products I shared",
        "Manage products you shared",
        "See items you have made available to another merchant and review who can use them.",
        [
          {
            title: "Choose a product",
            body: "Share from your product list using the share controls on the item.",
          },
          {
            title: "Select the recipient",
            body: "Choose the merchant or team member who needs access, then confirm the share.",
          },
          {
            title: "Review access later",
            body: "Return here to see shared items. Remove or adjust access when the collaboration ends.",
          },
        ],
        "Sharing gives access to the product workflow; it does not change the product owner.",
      ),
      topic(
        "archived",
        "Archived",
        "Restore or retire old products",
        "Archiving removes a product from the active product list while preserving its record for later reference.",
        [
          {
            title: "Find the item",
            body: "Open Archived and use the product title or search to locate the listing.",
          },
          {
            title: "Check before restoring",
            body: "Confirm the price, quantity, and product details are still accurate.",
          },
          {
            title: "Restore when ready",
            body: "Use the restore action to return the item to the active list. It will follow the store's current visibility and setup rules.",
          },
        ],
      ),
    ],
  },
  {
    id: "orders",
    label: "Orders",
    href: "/account/store/orders",
    topics: [
      topic(
        "active",
        "Active",
        "Fulfil current orders",
        "Active orders show purchases that still need attention. Use the status filters to focus on new, delivered, or oversold orders.",
        [
          {
            title: "Start with Placed",
            body: "Open a placed order and review its items, quantities, and delivery information.",
          },
          {
            title: "Arrange delivery",
            body: "Contact the buyer when needed and fulfil the order using the delivery terms shown in your store or listing.",
          },
          {
            title: "Mark it delivered",
            body: "Update the order after delivery so your active list reflects its status. Resolve oversold orders with the available refund or fulfilment actions.",
          },
        ],
        "WRHSE records the order and payment; the merchant arranges and completes delivery.",
      ),
      topic(
        "archived",
        "Archived",
        "Review archived orders",
        "Archived orders are kept for reference after being cleared from the active work queue.",
        [
          {
            title: "Search the history",
            body: "Use the order list and filters to find a past order.",
          },
          {
            title: "Review its final status",
            body: "Check whether it was delivered, refunded, or otherwise resolved before taking action.",
          },
          {
            title: "Restore if follow-up is needed",
            body: "Restore an archived order to the active list when you need to work on it again.",
          },
        ],
        "Archiving does not change payment or delivery status.",
      ),
    ],
  },
  {
    id: "tickets",
    label: "Tickets",
    href: "/account/store/tickets",
    topics: [
      topic(
        "active",
        "Active",
        "Validate tickets at the door",
        "Use the active ticket list to search issued tickets and verify admission. A scan checks the ticket against the event and its current use status.",
        [
          {
            title: "Choose the event",
            body: "Filter the list to the screening or event whose attendees you are admitting.",
          },
          {
            title: "Scan or enter a code",
            body: "Use a supported camera scanner or enter the ticket code. The result clearly indicates whether it is valid or already used.",
          },
          {
            title: "Admit once",
            body: "A valid scan marks the ticket as used. If a code is rejected, check the event and ticket status before letting the attendee in.",
          },
        ],
        "Tickets become unavailable for purchase when the screening's sales window or capacity rules say so; scanning itself records admission.",
      ),
      topic(
        "archived",
        "Archived",
        "Find past event tickets",
        "Archived tickets preserve ticket and admission history after they are no longer part of the active door list.",
        [
          {
            title: "Open Archived",
            body: "Switch the ticket list to Archived to find older or cleared records.",
          },
          {
            title: "Filter by use status",
            body: "Use All, Unused, or Used to narrow the results.",
          },
          {
            title: "Restore when appropriate",
            body: "Restore a ticket if it needs to return to the active list; its admission status and history are retained.",
          },
        ],
      ),
    ],
  },
];
