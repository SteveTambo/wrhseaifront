import { Link } from "react-router-dom";
import Reveal from "../WhatIsWrhse/Reveal";

const CONNECTION_NODES = [
  { number: "01", label: "Your agent", detail: "Codex · Claude Code" },
  { number: "02", label: "WRHSE MCP", detail: "HTTPS · scoped key" },
  { number: "03", label: "Your store", detail: "Your tenant · your data" },
];

function AgentConnectionGraphic() {
  return (
    <div
      className="waiConnection"
      role="img"
      aria-label="An AI agent connects securely through the WRHSE MCP server to merchant tools and public storefront information."
    >
      <div className="waiConnectionHeader">
        <span className="waiConnectionSignal" />
        <span>WRHSE MCP CONNECTION</span>
        <span className="waiConnectionProtocol">STREAMABLE HTTP</span>
      </div>
      <div className="waiConnectionNodes">
        {CONNECTION_NODES.map((node, index) => (
          <div className="waiConnectionNodeGroup" key={node.number}>
            <div
              className={`waiConnectionNode waiConnectionNode--${index + 1}`}
            >
              <span className="waiConnectionNodeNumber">{node.number}</span>
              <strong>{node.label}</strong>
              <span>{node.detail}</span>
            </div>
            {index < CONNECTION_NODES.length - 1 && (
              <span className="waiConnectionLine" aria-hidden="true">
                <i />
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="waiConnectionFooter">
        <span>Authenticated</span>
        <span>Permission checked per action</span>
        <span>Tenant-isolated</span>
      </div>
    </div>
  );
}

export default function AgenticAiHero() {
  return (
    <section className="waiHero" aria-labelledby="wai-page-title">
      <div className="waiHeroCopy">
        <Reveal className="wiwEyebrow" delay={0}>
          <span className="waiEyebrowMark" aria-hidden="true">
            ✳
          </span>
          <span>Agentic AI Integration</span>
        </Reveal>
        <h1 className="wiwHeroTitle" id="wai-page-title">
          <Reveal as="span" className="wiwLine" delay={80}>
            Connect an agent
          </Reveal>
          <Reveal as="span" className="wiwLine wiwLine--accent" delay={180}>
            to your WRHSE store.
          </Reveal>
        </h1>
        <Reveal className="wiwHeroLead" delay={280}>
          <p>
            WRHSE lets a merchant connect an MCP-compatible AI agent, such as
            Codex or Claude Code, to their merchant tools. The agent can read
            your private store data, browse approved public storefronts, prepare
            and edit listings, and publish drafts only when you grant that
            separate permission.
          </p>
        </Reveal>
        <Reveal className="wiwHeroActions" delay={360}>
          <Link to="/account/store/agents" className="wiwBtn wiwBtn--primary">
            Set up an integration
          </Link>
          <a href="#how-it-works" className="wiwBtn wiwBtn--ghost">
            See how it works
          </a>
        </Reveal>
      </div>
      <Reveal className="waiHeroStage" delay={180}>
        <AgentConnectionGraphic />
      </Reveal>
    </section>
  );
}
