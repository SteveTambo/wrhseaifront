import { Link } from "react-router-dom";
import Reveal from "../WhatIsWrhse/Reveal";

const CAPABILITIES = [
  {
    number: "01",
    title: "Read your store data",
    body: "With Read store data, an agent can look up your areas, categories, products, drafts, orders, tickets and buyer messages, and browse approved public WRHSE storefronts and their active products. Public browsing excludes private stores, drafts, archived listings and owner account emails. Your private merchant records remain limited to the store attached to that key; buyer profile email fields, order collection codes, ticket admission codes and scanner replay tokens are withheld.",
    tag: "catalog:read",
  },
  {
    number: "02",
    title: "Prepare products and events",
    body: "With Create and edit drafts, an agent can turn the details you provide into a product or event draft, then refine an unpublished draft when you ask. Drafts stay private while you review the title, description, price, quantity and other listing details.",
    tag: "catalog:write",
  },
  {
    number: "03",
    title: "Publish only if you allow it",
    body: "Publishing is a separate permission. Leave it off and the agent can prepare drafts but cannot make them visible in your store. If you enable it, publishing still applies WRHSE's normal listing validation and tenant ownership checks.",
    tag: "catalog:publish",
  },
];

const CONNECTION_STEPS = [
  {
    title: "Set up your merchant account",
    body: (
      <>
        Create your store and finish Payments setup. The WRHSE agent key is
        different from your IVANA payment key: it authorizes MCP access to the
        merchant features you select, not wallet transfers or payment signing.
      </>
    ),
  },
  {
    title: "Create a named integration",
    body: (
      <>
        Open <Link to="/account/store/agents">Workspace → AI Agents</Link>,
        choose a name such as “Codex product assistant,” and select the scopes
        it needs. The key is bound to your merchant store. Copy the secret when
        WRHSE shows it; it is displayed once.
      </>
    ),
  },
  {
    title: "Keep the key in your environment",
    body: (
      <>
        Store the secret as <code>WRHSE_AGENT_KEY</code> in your operating
        system's user environment variables or agent secret store. Do not put it
        in a prompt, repository, or shared configuration file. Close and reopen
        the terminal and agent after changing environment variables.
      </>
    ),
  },
  {
    title: "Connect the agent to WRHSE MCP",
    body: (
      <>
        Configure Codex, Claude Code, or another compatible client to use{" "}
        <code>https://api.wrhse.top/mcp</code> over Streamable HTTP and send the
        agent key as a Bearer credential. The{" "}
        <Link to="/account/store/docs">connection guide</Link> has copyable
        setup for Codex and Claude Code.
      </>
    ),
  },
  {
    title: "Ask for a task and review the result",
    body: (
      <>
        Start with read-only requests, such as asking the agent to find a
        product or summarize open orders. Then try creating a private product or
        event draft. Check it in Workspace → Products → Drafts and request edits
        before deciding whether to publish it yourself.
      </>
    ),
  },
];

function CapabilitySection() {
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
          One important boundary: the agent API currently supports product and
          event drafts, but not cinema screening listings. Product and event
          drafts are never published automatically unless the integration has
          the separate publishing permission.
        </p>
      </Reveal>
    </section>
  );
}

function RequestFlowSection() {
  return (
    <section className="wiwSection waiSection--flow" id="how-it-works">
      <div className="wiwSolanaGrid waiFlowGrid">
        <div className="wiwSectionHead wiwSectionHead--left">
          <Reveal className="wiwKicker">What happens behind the scenes</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Your request goes <span>through WRHSE.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Your AI application sends a structured MCP request to WRHSE over
              HTTPS. WRHSE checks the key, resolves the merchant's tenant,
              checks the requested permission, validates the input, and returns
              only the result that key is allowed to access.
            </p>
          </Reveal>
          <Reveal className="wiwLead" delay={220}>
            <p>
              The model handles the conversation and helps assemble the task;
              WRHSE remains responsible for authorization, validation and
              writing store records. The agent does not receive a database
              connection or unrestricted access to your account.
            </p>
          </Reveal>
        </div>
        <Reveal className="waiRequestPanel" delay={140}>
          <div className="waiRequestPanelTop">
            <span>EXAMPLE REQUEST</span>
            <span className="waiRequestDot" aria-label="Connected" />
          </div>
          <p className="waiRequestPrompt">
            “Create a draft for a black cotton hoodie, 40 USDC, 25 in stock.”
          </p>
          <div className="waiRequestDivider" />
          <ol className="waiRequestSteps">
            <li>
              <span>1</span>
              <div>
                <strong>Authenticate</strong>
                <small>Check key and merchant scope</small>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <strong>Validate</strong>
                <small>Apply WRHSE listing rules</small>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <strong>Save private draft</strong>
                <small>Return its draft details to the agent</small>
              </div>
            </li>
          </ol>
          <div className="waiRequestResult">
            <span aria-hidden="true">✓</span>
            <strong>Saved to your Drafts tab</strong>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function ConnectionStepsSection() {
  return (
    <section className="wiwSection waiSection--steps" id="connect">
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">Connect in a few steps</Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          From merchant setup <span>to a reviewed draft.</span>
        </Reveal>
        <Reveal className="wiwLead" delay={160}>
          <p>
            Use the same WRHSE MCP endpoint with Codex, Claude Code, or another
            client that supports authenticated Streamable HTTP servers.
          </p>
        </Reveal>
      </div>
      <ol className="wiwDoorSteps waiConnectionSteps">
        {CONNECTION_STEPS.map((step, index) => (
          <Reveal
            as="li"
            className="wiwDoorStep"
            delay={index * 70}
            key={step.title}
          >
            <span className="wiwDoorNum" aria-hidden="true">
              {index + 1}
            </span>
            <div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </div>
          </Reveal>
        ))}
      </ol>
      <Reveal className="wiwNote waiKeyNote" delay={420}>
        <p>
          If you change or rotate the key, update the agent's stored secret and
          restart its MCP connection. Revoking the integration immediately stops
          its access.
        </p>
      </Reveal>
    </section>
  );
}

function SafetySection() {
  return (
    <section className="wiwSection waiSection--safety" id="security">
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">Built around merchant control</Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          Your key. <span>Your store. Your call.</span>
        </Reveal>
      </div>
      <div className="wiwFeatureGrid waiSafetyGrid">
        <Reveal className="wiwCard" delay={0}>
          <h3>Store-scoped access</h3>
          <p>
            Every request is bound to the tenant attached to the integration. An
            agent cannot use the key to read another merchant's orders, tickets,
            or catalog.
          </p>
        </Reveal>
        <Reveal className="wiwCard" delay={90}>
          <h3>Secrets are not reusable in the dashboard</h3>
          <p>
            WRHSE shows the key only at creation and stores a digest. You can
            see its name, permissions and recent use, then rotate or revoke it
            from AI Agents in your workspace.
          </p>
        </Reveal>
        <Reveal className="wiwCard" delay={180}>
          <h3>Publishing is opt-in</h3>
          <p>
            Draft creation does not make a listing public. Keep catalog:publish
            off while you test, review drafts in WRHSE, and grant publishing
            only to integrations you trust with that action.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

function ProductPhotoSkillSection() {
  return (
    <section
      className="wiwSection waiSection--product-photo"
      id="product-photo-skill"
    >
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">Creative tools for your catalog</Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          Give product photos <span>the WRHSE look.</span>
        </Reveal>
        <Reveal className="wiwLead" delay={160}>
          <p>
            The WRHSE Product Photo Styler is currently a Codex-only skill. It
            guides Codex to clean up a photo, remove a distracting background,
            or create an illustrated product card using WRHSE artwork as visual
            references.
          </p>
        </Reveal>
      </div>

      <div className="wiwFeatureGrid waiProductPhotoGrid">
        <Reveal className="wiwCard waiCapabilityCard" delay={0}>
          <span className="waiCardNumber">01 · INSTALL</span>
          <h3>Add the skill to Codex</h3>
          <p>
            Run this in a terminal. It installs the skill and its reference
            cards into your Codex skills folder; no WRHSE agent key is needed
            for image creation.
          </p>
          <pre className="waiSkillCommand">
            <code>npx --yes wrhse-product-photo-styler@latest --codex</code>
          </pre>
          <p className="waiSkillUpdate">
            If it is already installed, add <code>--force</code> to update it.
            Start a new Codex session after installation.
          </p>
          <div className="waiSkillLinks">
            <a
              href="https://www.npmjs.com/package/wrhse-product-photo-styler"
              target="_blank"
              rel="noreferrer"
            >
              npm package
            </a>
            <a
              href="https://github.com/SteveTambo/wrhseimageskill"
              target="_blank"
              rel="noreferrer"
            >
              Source and releases
            </a>
          </div>
        </Reveal>

        <Reveal className="wiwCard waiCapabilityCard" delay={90}>
          <span className="waiCardNumber">02 · CREATE</span>
          <h3>Give it a product photo</h3>
          <p>
            In a new Codex session, attach a clear photo of one product and
            invoke <code>$wrhse-product-photo-styler</code>. Ask for cleanup
            only if you want to keep the original photographic look.
          </p>
          <p className="waiSkillPrompt">
            “Use the WRHSE product photo styler on this photo.”
          </p>
          <p>
            The agent needs an image generation or editing tool that accepts
            input images. The bundled WRHSE cards guide its colors, framing,
            outlines and shadows.
          </p>
        </Reveal>

        <Reveal className="wiwCard waiCapabilityCard" delay={180}>
          <span className="waiCardNumber">03 · REVIEW</span>
          <h3>Check it before uploading</h3>
          <p>
            Compare the preview with the real item. The skill tells the agent to
            preserve its shape, colors, count, labels, packaging and visible
            condition, and to call out details it cannot reproduce confidently.
          </p>
          <p>
            The skill creates a preview; it does not change your WRHSE listing.
            Upload only the version you approve in your store editor.
          </p>
        </Reveal>
      </div>

      <Reveal className="wiwNote waiPhotoSkillNote" delay={280}>
        <p>
          This skill currently works only in Codex because it depends on Codex’s
          image-generation tool. Connecting Claude Code, GitHub Copilot,
          Antigravity, or another client to WRHSE MCP does not give it access to
          this photo skill. Image previews are separate from WRHSE MCP and do
          not require catalog permissions. For Codex setup details, see the{" "}
          <a
            href="https://github.com/SteveTambo/wrhseimageskill#readme"
            target="_blank"
            rel="noreferrer"
          >
            installation guide
          </a>
          .
        </p>
      </Reveal>
    </section>
  );
}

export default function AgenticAiSections() {
  return (
    <>
      <CapabilitySection />
      <RequestFlowSection />
      <ConnectionStepsSection />
      <ProductPhotoSkillSection />
      <SafetySection />
    </>
  );
}
