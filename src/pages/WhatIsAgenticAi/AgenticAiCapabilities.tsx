import Reveal from "../WhatIsWrhse/Reveal";

const CAPABILITIES = [
  {
    number: "01",
    title: "Read your store data",
    body: "With Read store data, an agent can look up your store's areas, categories, listings, drafts and profile, and browse approved public WRHSE storefronts, their profiles, categories and active products using list_public_stores, get_public_storefront and list_public_products. Public browsing excludes private stores, drafts, archived listings and owner account emails. It carries no buyer information: that sits behind its own permissions, and private merchant records stay limited to the store attached to that key.",
    tag: "catalog:read",
  },
  {
    number: "02",
    title: "Create and edit listings",
    body: "With Create and edit listings, an agent can create product and event drafts, update unpublished drafts, edit published product descriptions, images, prices, stock, payment methods and category assignments, and archive or restore products. Published titles and event details stay locked, as does cinema screening capacity.",
    tag: "catalog:write",
  },
  {
    number: "03",
    title: "Publish only if you allow it",
    body: "Publishing is a separate permission. Leave it off and the agent can prepare drafts but cannot make them visible in your store. If enabled, an agent can publish validated product and event drafts; cinema screening listings are not supported by the agent API.",
    tag: "catalog:publish",
  },
  {
    number: "04",
    title: "Manage categories",
    body: "With Manage categories, an agent can create and edit categories and sub-categories, set their images and links, and delete a category. WRHSE archives its active products as part of category removal; upcoming events or screenings must finish first.",
    tag: "catalog:manage",
  },
  {
    number: "05",
    title: "Update your store and answer buyers",
    body: "Edit store profile lets an agent update supported store profile fields and images. It does not let an agent change public listing status or handle store publication payments, or message buyers.",
    tag: "store:write",
  },
  {
    number: "06",
    title: "Buyer data is its own choice",
    body: "Orders and tickets include each buyer's name, contact and delivery details, so reading them needs Read orders and tickets. Private buyer conversations need Read buyer messages, and sending a message as your store needs Reply to buyers. Collection codes, ticket admission codes and buyer email addresses are never returned. Leave all three off for an agent that only works on your catalog.",
    tag: "orders:read",
  },
];

export default function AgenticAiCapabilities() {
  return (
    <section className="wiwSection waiSection--capabilities" id="capabilities">
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">You choose what it can do</Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          Read, prepare, <span>then decide.</span>
        </Reveal>
        <Reveal className="wiwLead" delay={160}>
          <p>
            Each integration has its own permissions. Start with the minimum
            access needed and add publishing only if your workflow calls for it.
          </p>
        </Reveal>
      </div>
      <div className="wiwFeatureGrid waiCapabilityGrid">
        {CAPABILITIES.map((capability, index) => (
          <Reveal
            className="wiwCard waiCapabilityCard"
            key={capability.tag}
            delay={index * 90}
          >
            <span className="waiCardNumber">{capability.number}</span>
            <h3>{capability.title}</h3>
            <p>{capability.body}</p>
            <code className="waiScopeTag">{capability.tag}</code>
          </Reveal>
        ))}
      </div>
      <Reveal className="wiwNote waiCapabilityNote" delay={320}>
        <p>
          One important boundary: the agent API supports product and event
          drafts plus supported edits to published product listings, but it does
          not manage cinema screening listings. Drafts stay private unless the
          integration has the separate publishing permission.
        </p>
      </Reveal>
    </section>
  );
}
