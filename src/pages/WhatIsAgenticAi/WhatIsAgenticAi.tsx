import { Link } from "react-router-dom";
import Reveal from "../WhatIsWrhse/Reveal";
import AgenticAiHero from "./AgenticAiHero";
import AgenticAiSections from "./AgenticAiSections";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import "../WhatIsWrhse/WhatIsWrhse.scss";
import "./WhatIsAgenticAi.scss";

// Shares What is WRHSE's typography, spacing, reveals and reduced-motion
// behavior. Capability claims match the merchant MCP endpoint and key scopes.
export default function WhatIsAgenticAi() {
  useDocumentMeta({
    title: "Agentic AI Integration",
    description:
      "Connect Codex, Claude Code, GitHub Copilot, OpenCode, and other MCP-compatible agents to WRHSE. Read merchant data and public storefronts, manage listings, and control publishing permissions.",
    path: "/agentic-ai-integration",
  });

  return (
    <main className="whatIsWrhse whatIsAgenticAi">
      <AgenticAiHero />
      <AgenticAiSections />
      <section className="wiwSection wiwCta waiCta">
        <Reveal className="wiwKicker">Your tools, your choice</Reveal>
        <Reveal as="h2" className="wiwTitle wiwTitle--cta" delay={80}>
          Make store admin <span>less repetitive.</span>
        </Reveal>
        <Reveal className="wiwLead waiCtaLead" delay={160}>
          <p>
            Create a scoped integration, connect it to an MCP-compatible agent,
            and keep control of every permission.
          </p>
        </Reveal>
        <Reveal className="wiwCtaActions" delay={240}>
          <Link className="wiwBtn wiwBtn--primary" to="/account/store/agents">
            Open AI agent setup
          </Link>
          <Link className="wiwBtn wiwBtn--ghost" to="/account/store/docs">
            Read the connection guide
          </Link>
        </Reveal>
      </section>
    </main>
  );
}
