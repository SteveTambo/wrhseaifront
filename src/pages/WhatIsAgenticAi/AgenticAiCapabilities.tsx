import Reveal from "../WhatIsWrhse/Reveal";

const CAPABILITIES = [
  {
    number: "01",
    title: "Read your store data",
    body: "With Read store data, an agent can look up your store's areas, categories, listings, drafts and profile, and browse approved public WRHSE storefronts, their profiles, categories and active products using list_public_stores, get_public_storefront and list_public_products. Public browsing excludes private stores, drafts, archived listings and owner account emails. Orders and tickets are available on both plans through a separate per-key permission; that permission includes buyer and fulfillment details but never exposes collection or ticket secrets.",
    tag: "catalog:read",
  },
  {
    number: "02",
    title: "Prepare private drafts",
    body: "Free agents can create and update private product and event drafts. Publishing drafts requires Pro and its separate Publish drafts permission.",
    tag: "catalog:draft",
  },
  {
    number: "03",
    title: "Publish and manage products with Pro",
    body: "Pro can publish product and event drafts when you grant Publish drafts, publish new products immediately, edit live products, manage categories, and archive or restore listings. Pro also adds store profile updates and tools to archive or restore delivered orders and redeemed tickets.",
    tag: "catalog:publish · catalog:direct_publish · catalog:write",
  },
  {
    number: "04",
    title: "Update your store and message buyers",
    body: "Free and Pro agents can read private buyer conversations when granted that permission. Pro agents can also edit supported store profile fields and send replies as your store. Buyer email addresses are not exposed to agents.",
    tag: "store:write · messages:read (Free and Pro) · messages:write (Pro)",
  },
];

export default function AgenticAiCapabilities() {
  return (
    <section className="wiwSection waiSection--capabilities" id="capabilities">
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">You choose what it can do</Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          Read, prepare, <span>then grow.</span>
        </Reveal>
        <Reveal className="wiwLead" delay={160}>
          <p>
            Every integration starts on Free. Choose Pro when you want an agent
            to publish drafts or products directly, edit live listings, update
            your store, or reply to buyers.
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
          Pro costs 5 USDC for 30 days and activates after payment is verified.
          It does not renew automatically. Draft publishing requires Pro; every
          paid operation is checked against the active subscription.
        </p>
      </Reveal>
    </section>
  );
}
