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
    title: "Prepare and publish drafts",
    body: "Free agents can create and update private product drafts, then publish validated drafts when you grant the separate Publish drafts permission. Store and public marketplace reads never include buyer information; order and ticket reads use their own permission.",
    tag: "catalog:draft · catalog:publish",
  },
  {
    number: "03",
    title: "Publish products directly with Pro",
    body: "Pro adds immediate product publishing, edits to live products, category management, store profile updates, buyer messaging, and tools to archive or restore delivered orders and redeemed tickets. Merchants can renew Pro with USDC every 30 days; access expires back to Free if it is not renewed.",
    tag: "catalog:direct_publish · catalog:write",
  },
  {
    number: "04",
    title: "Update your store and message buyers",
    body: "Pro can edit supported store profile fields, read private buyer conversations, and send replies as your store. Profile changes follow WRHSE's existing validation rules, and buyer email addresses are not exposed to agents.",
    tag: "store:write · messages:read · messages:write",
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
            to publish products directly, edit live listings, update your store,
            or handle buyer messages.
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
          It does not renew automatically. Draft publishing is available on
          Free; every paid operation is checked against the active subscription.
        </p>
      </Reveal>
    </section>
  );
}
