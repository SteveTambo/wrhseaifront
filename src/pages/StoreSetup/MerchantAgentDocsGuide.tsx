import { useState } from "react";
import { Link } from "react-router-dom";

type AgentPlatform = "codex" | "claude-code";

const CODEX_COMMAND = `codex mcp add wrhse --url "https://api.wrhse.top/mcp" --bearer-token-env-var WRHSE_AGENT_KEY\ncodex mcp list`;

const CODEX_CONFIG = `[mcp_servers.wrhse]\nurl = "https://api.wrhse.top/mcp"\nbearer_token_env_var = "WRHSE_AGENT_KEY"`;

const CLAUDE_CONFIG = `{
  "mcpServers": {
    "wrhse": {
      "type": "http",
      "url": "https://api.wrhse.top/mcp",
      "headers": {
        "Authorization": "Bearer \${WRHSE_AGENT_KEY}"
      }
    }
  }
}`;

function CodeSnippet({ label, code }: { label: string; code: string }) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="merchantDocsAgentCode">
      <div className="merchantDocsAgentCodeBar">
        <span>{label}</span>
        <button type="button" onClick={copyCode}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function SharedAgentSetup() {
  return (
    <section
      className="merchantDocsAgentShared"
      aria-labelledby="agent-key-title"
    >
      <div className="merchantDocsAgentSharedIcon" aria-hidden="true">
        <span>01</span>
      </div>
      <div>
        <span className="merchantDocsAgentKicker">START HERE</span>
        <h3 id="agent-key-title">Create a WRHSE agent key</h3>
        <p>
          Open <Link to="/account/store/agents">Workspace → AI Agents</Link>,
          create an integration, and copy its key when it is shown. The key is
          shown once. Keep it private and store it as the{" "}
          <code>WRHSE_AGENT_KEY</code>
          user environment variable on your computer.
        </p>
        <div className="merchantDocsAgentEnvHelp">
          <strong>On Windows</strong>
          <span>
            Open Start and search for “Edit environment variables for your
            account.” Under User variables, choose New and enter
            <code>WRHSE_AGENT_KEY</code> as the name and your copied key as the
            value. Save, then close and reopen your terminal and agent app.
          </span>
        </div>
        <div className="merchantDocsAgentPermissionNote">
          <strong>Choose only the access you need.</strong> Read store data
          includes areas, categories, products, drafts, orders, and tickets.
          Create and edit drafts lets an agent prepare products or events for
          review. Publishing is a separate permission; leave it off while
          testing.
        </div>
      </div>
    </section>
  );
}

function CodexSetup() {
  return (
    <>
      <section
        className="merchantDocsAgentInstructions"
        aria-labelledby="codex-setup-title"
      >
        <div className="merchantDocsAgentSectionHeading">
          <span>02</span>
          <div>
            <span className="merchantDocsAgentKicker">
              CODEX CLI OR DESKTOP
            </span>
            <h3 id="codex-setup-title">Register the WRHSE MCP server</h3>
          </div>
        </div>
        <p>
          In PowerShell, run the command below after setting the environment
          variable. Codex CLI and the desktop app share the same MCP
          configuration.
        </p>
        <CodeSnippet label="PowerShell" code={CODEX_COMMAND} />
        <details className="merchantDocsAgentAlternative">
          <summary>
            If <code>codex</code> is not recognized
          </summary>
          <p>
            Add the server directly in{" "}
            <code>%USERPROFILE%\.codex\config.toml</code>. Create the file if it
            does not exist. Use this method instead of the command above, not in
            addition to it.
          </p>
          <CodeSnippet label="config.toml" code={CODEX_CONFIG} />
        </details>
        <p className="merchantDocsAgentRestart">
          Fully close and reopen Codex after setting the key so it can read the
          updated environment.
        </p>
        <a
          className="merchantDocsAgentReference"
          href="https://developers.openai.com/codex/mcp/"
          target="_blank"
          rel="noreferrer"
        >
          Codex MCP documentation <span aria-hidden="true">↗</span>
        </a>
      </section>
      <div className="merchantDocsAgentVerify">
        <span className="merchantDocsAgentVerifyMark" aria-hidden="true">
          ✓
        </span>
        <div>
          <strong>Check the connection</strong>
          <p>
            <code>codex mcp list</code> should show <code>wrhse</code> as
            enabled. Then ask Codex: <em>“List my WRHSE store areas.”</em>
          </p>
        </div>
      </div>
    </>
  );
}

function ClaudeCodeSetup() {
  return (
    <>
      <section
        className="merchantDocsAgentInstructions"
        aria-labelledby="claude-setup-title"
      >
        <div className="merchantDocsAgentSectionHeading">
          <span>02</span>
          <div>
            <span className="merchantDocsAgentKicker">CLAUDE CODE</span>
            <h3 id="claude-setup-title">Add a project MCP configuration</h3>
          </div>
        </div>
        <p>
          In your project root, create a <code>.mcp.json</code> file with the
          configuration below. It references the environment variable, so the
          WRHSE key itself is never written into the file.
        </p>
        <CodeSnippet label=".mcp.json" code={CLAUDE_CONFIG} />
        <p className="merchantDocsAgentRestart">
          Start Claude Code from a terminal that can see{" "}
          <code>WRHSE_AGENT_KEY</code>. When Claude Code asks to trust the
          project MCP server, review and approve the WRHSE connection.
        </p>
        <a
          className="merchantDocsAgentReference"
          href="https://code.claude.com/docs/en/mcp"
          target="_blank"
          rel="noreferrer"
        >
          Claude Code MCP documentation <span aria-hidden="true">↗</span>
        </a>
      </section>
      <div className="merchantDocsAgentVerify">
        <span className="merchantDocsAgentVerifyMark" aria-hidden="true">
          ✓
        </span>
        <div>
          <strong>Check the connection</strong>
          <p>
            Run <code>claude mcp list</code>, or use <code>/mcp</code> inside
            Claude Code. Then ask: <em>“List my WRHSE store areas.”</em>
          </p>
        </div>
      </div>
    </>
  );
}

export default function MerchantAgentDocsGuide({
  platform,
}: {
  platform: AgentPlatform;
}) {
  return (
    <div className="merchantDocsAgentGuide">
      <SharedAgentSetup />
      {platform === "codex" ? <CodexSetup /> : <ClaudeCodeSetup />}
      <aside className="merchantDocsAgentSafety" role="note">
        <strong>Keep your key safe.</strong> Never paste it into an AI prompt or
        commit it to a repository. If it is exposed, revoke it from{" "}
        <Link to="/account/store/agents">Workspace → AI Agents</Link> and create
        a replacement.
      </aside>
    </div>
  );
}
