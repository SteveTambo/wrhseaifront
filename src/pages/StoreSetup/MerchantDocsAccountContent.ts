import {
  merchantDocsTopic as topic,
  type MerchantDocsArea,
} from "./MerchantDocsTypes";

export const MERCHANT_DOCS_ACCOUNT: MerchantDocsArea[] = [
  {
    id: "categories",
    label: "Categories",
    href: "/account/store/categories",
    topics: [
      topic(
        "overview",
        "Overview",
        "Organize the storefront",
        "Categories give buyers a simple way to browse related products. Store areas determine where a category belongs in the marketplace.",
        [
          {
            title: "Create a category",
            body: "Add a clear category name and choose the store area it belongs to.",
          },
          {
            title: "Add subcategories when useful",
            body: "Use subcategories to make a large collection easier to browse, without creating duplicate or near-identical labels.",
          },
          {
            title: "Keep assignments current",
            body: "Review category images and area assignments as your store changes. Move or remove categories only after checking their product assignments.",
          },
        ],
        "A category with products assigned to it may need those products reassigned before the category can be removed.",
      ),
    ],
  },
  {
    id: "store-profile",
    label: "Store Profile",
    href: "/account/store/profile",
    topics: [
      topic(
        "details",
        "Store details",
        "Set up your public identity",
        "Store details control how buyers recognize your business and understand its offer.",
        [
          {
            title: "Add store identity",
            body: "Set the store name, description, logo, and banner. Use images you have permission to display.",
          },
          {
            title: "Explain your offer",
            body: "Describe what you sell and give buyers clear expectations about delivery and communication.",
          },
          {
            title: "Choose visibility and save",
            body: "Review whether the store should be private or public, then save. Public listing may require review or a publication step.",
          },
        ],
        "The store link and QR code reflect the store's saved visibility state.",
      ),
      topic(
        "areas",
        "Areas",
        "Choose where the store appears",
        "Areas connect your store and its categories to places buyers browse. Location details help communicate where your business operates.",
        [
          {
            title: "Select store areas",
            body: "Choose each marketplace area that fits the store. A store can belong to more than one area.",
          },
          {
            title: "Review category assignments",
            body: "Make sure every category is assigned to an area that the store still uses.",
          },
          {
            title: "Save areas and location",
            body: "Save the area changes separately from other profile edits. Enter country, region, and city together, or leave all three blank.",
          },
        ],
        "An area cannot be removed while it still has categorised products; reassign those products first.",
      ),
    ],
  },
  {
    id: "team",
    label: "My Team",
    href: "/account/profile?tab=team",
    topics: [
      topic(
        "overview",
        "Overview",
        "Give teammates the right workspace access",
        "Team access lets staff handle assigned products, orders, or ticket scanning without sharing the owner's account.",
        [
          {
            title: "Invite a teammate",
            body: "Open My Team in your profile and invite the person who will help manage the store.",
          },
          {
            title: "Assign the work",
            body: "Give the teammate the relevant products or operational responsibilities, such as order handling or ticket scanning.",
          },
          {
            title: "Review access regularly",
            body: "Check active members and assignments when roles change. Remove access when someone no longer needs it.",
          },
        ],
        "Team members should use their own account; never share passwords or wallet credentials.",
      ),
    ],
  },
  {
    id: "analytics",
    label: "Analytics",
    href: "/account/store/analytics",
    topics: [
      topic(
        "overview",
        "Overview",
        "Understand store performance",
        "Analytics summarizes recorded store activity so you can spot patterns and check how products are performing.",
        [
          {
            title: "Set a date range",
            body: "Choose the period you want to review. Use the same range when comparing sales scopes.",
          },
          {
            title: "Choose the sales scope",
            body: "Switch between the available store or product views to understand where activity came from.",
          },
          {
            title: "Export when needed",
            body: "Use Export CSV to continue analysis in a spreadsheet. Treat the report as a snapshot of the selected filters.",
          },
        ],
        "Analytics reflects recorded data; newly completed activity may take time to appear.",
      ),
    ],
  },
  {
    id: "messages",
    label: "Messages",
    href: "/account/store/messages",
    topics: [
      topic(
        "overview",
        "Overview",
        "Talk with buyers and merchants",
        "The workspace inbox brings merchant conversations together so you can follow up on questions and collaborations.",
        [
          {
            title: "Find a conversation",
            body: "Search or browse the conversation list, then open the thread you need.",
          },
          {
            title: "Reply in context",
            body: "Read the recent messages before responding so the other person has the relevant details.",
          },
          {
            title: "Start a new message",
            body: "Use New message to contact a merchant when the conversation is not already in your inbox.",
          },
        ],
        "Never send payment credentials, recovery phrases, or passwords in a message.",
      ),
    ],
  },
  {
    id: "account",
    label: "Account",
    href: "/account/profile?tab=account",
    topics: [
      topic(
        "overview",
        "Overview",
        "Manage your account details",
        "Your account profile holds the identity and sign-in details associated with your merchant workspace.",
        [
          {
            title: "Review your profile",
            body: "Open the Account tab and confirm your username and contact details are current.",
          },
          {
            title: "Change a detail",
            body: "Update the relevant field and follow any verification steps shown by the app.",
          },
          {
            title: "Protect access",
            body: "Use a unique password and keep account recovery details private.",
          },
        ],
      ),
    ],
  },
  {
    id: "wallet",
    label: "Wallet",
    href: "/account/profile?tab=wallet",
    topics: [
      topic(
        "overview",
        "Overview",
        "Manage wallet connections and rewards",
        "The Wallet area lets you review the wallet-related features available to your account, including HBX rewards.",
        [
          {
            title: "Open Wallet",
            body: "Choose Wallet in your profile to view the current wallet and rewards options.",
          },
          {
            title: "Review each action",
            body: "Read the displayed amount, network, and destination before you approve a wallet request.",
          },
          {
            title: "Keep keys private",
            body: "Never share a seed phrase or private key with WRHSE, IVANA, a teammate, or a buyer.",
          },
        ],
        "Wallet transactions are signed by your wallet. Confirm the network and transaction details in the wallet prompt.",
      ),
    ],
  },
  {
    id: "advertising",
    label: "Advertising",
    href: "/account/profile?tab=advertising",
    topics: [
      topic(
        "add",
        "Add submission",
        "Submit a carousel promotion",
        "Advertising lets merchants submit campaign photos for consideration in the homepage carousel.",
        [
          {
            title: "Prepare a suitable image",
            body: "Choose a sharp promotional photo that follows the requirements shown on the form.",
          },
          {
            title: "Crop and submit",
            body: "Position the image in the crop frame, review the preview, then acknowledge the requirements.",
          },
          {
            title: "Pay and finish submission",
            body: "Review the current fee and payment details before paying. If the app offers Finish submission after a payment, use that to complete the existing submission instead of paying again.",
          },
        ],
        "The current fee, monthly limits, and image requirements are supplied by the advertising configuration and can change.",
      ),
      topic(
        "submitted",
        "Submitted",
        "Track submitted campaigns",
        "Submitted shows campaigns that have been paid for and are waiting for review.",
        [
          {
            title: "Open Submitted",
            body: "Check the list for the campaign and its current review status.",
          },
          {
            title: "Wait for review",
            body: "A submitted campaign is not live until it is accepted and selected for a carousel slot.",
          },
          {
            title: "Follow up if needed",
            body: "Use the displayed status and any message in the submission details to decide what to do next.",
          },
        ],
      ),
      topic(
        "accepted",
        "Accepted",
        "Review accepted campaigns",
        "Accepted contains campaigns approved by the review team. Approval and currently running in the carousel are different states.",
        [
          {
            title: "Check the selected image",
            body: "A submission can contain multiple photos; the accepted list indicates which image was selected.",
          },
          {
            title: "Check its run dates",
            body: "Review whether it is scheduled, currently running, or has completed its slot.",
          },
          {
            title: "Plan the next campaign",
            body: "Use the current configuration and submission history to determine when another entry is available.",
          },
        ],
      ),
      topic(
        "rejected",
        "Rejected",
        "Understand rejected campaigns",
        "Rejected shows campaigns that did not meet the review requirements.",
        [
          {
            title: "Read the review result",
            body: "Check the rejection information for the issue to address.",
          },
          {
            title: "Prepare a compliant image",
            body: "Correct the image or content before making another submission.",
          },
          {
            title: "Check current eligibility",
            body: "Review the active fee and monthly submission rules before starting again.",
          },
        ],
      ),
    ],
  },
];

export const MERCHANT_DOCS_AGENTS: MerchantDocsArea = {
  id: "agents",
  label: "Agents",
  href: "/account/store/agents",
  topics: [
    topic(
      "codex",
      "Codex",
      "Connect Codex to WRHSE",
      "Connect Codex CLI or the Codex desktop app to your merchant catalog with a WRHSE agent key.",
      [],
    ),
    topic(
      "claude-code",
      "Claude Code",
      "Connect Claude Code to WRHSE",
      "Connect Claude Code to your merchant catalog using its remote HTTP MCP support.",
      [],
    ),
    topic(
      "github-copilot",
      "GitHub Copilot",
      "Connect GitHub Copilot to WRHSE",
      "Connect GitHub Copilot Chat in VS Code to your WRHSE merchant tools with a scoped agent key.",
      [],
    ),
    topic(
      "opencode",
      "OpenCode",
      "Connect OpenCode to WRHSE",
      "Install OpenCode and connect its coding agent to WRHSE with a scoped merchant agent key.",
      [],
    ),
  ],
};
