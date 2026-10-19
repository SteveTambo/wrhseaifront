import { useState } from "react";
import { Link } from "react-router-dom";
import OpenCodeSetup from "./MerchantOpenCodeDocsGuide";

type AgentPlatform = "codex" | "claude-code" | "github-copilot" | "opencode";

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

const POWERSHELL_IMAGE_UPLOAD = `$response = Invoke-RestMethod -Uri 'https://api.wrhse.top/api/merchant-agent/images?purpose=product' -Method Post -Headers @{ Authorization = "Bearer $env:WRHSE_AGENT_KEY"; 'X-File-Name' = 'photo.jpg' } -ContentType 'image/jpeg' -InFile 'C:/path/to/photo.jpg'
$response.imageUrl`;

const COPILOT_CONFIG = `{
  "mcpServers": {
    "wrhse": {
      "type": "http",
      "url": "https://api.wrhse.top/mcp",
      "headers": {
        "Authorization": "Bearer \${WRHSE_AGENT_KEY}"
      },
      "tools": ["*"]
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
          <strong>
            Free supports store and marketplace reads, private draft management,
            and optional order, ticket, and buyer conversation reads.
          </strong>
          An agent can read your store and public listings, and can read your
          orders and tickets when you grant the separate buyer-data permission.
          It can read buyer conversations when you grant that permission, and
          create and update private product and event drafts. Publishing drafts
          requires Pro and the Publish drafts permission. Pro costs 5 USDC for
          30 days and adds draft and direct product publishing, live listing
          edits, category management, archiving delivered orders and redeemed
          tickets, supported store profile edits, and buyer replies. Pro is
          manually renewed; if it expires, keys immediately return to Free
          access. Image fields accept a URL, or the agent can call{" "}
          <code>upload_image</code> with raw base64 data and its MIME type (up
          to 5 MB). Product draft images use Create and edit drafts; live
          product images and store logos or banners require Pro. Uploads return
          a WRHSE image URL. The agent must be able to read the file, or you
          must attach it in the agent's chat; a local path by itself is not file
          content.
        </div>
        <p>
          Subscription status is checked by WRHSE for every agent request, so
          changing or rotating a key cannot bypass plan permissions.
        </p>
        <p>
          For a local file, use the binary upload endpoint from the agent's
          terminal. This sends the file directly instead of placing base64 data
          in the model conversation. Choose the purpose that matches the field:
          <code>product</code>, <code>store_logo</code>, or
          <code>store_banner</code>. The example below uploads a product photo
          and prints its URL.
        </p>
        <CodeSnippet
          label="PowerShell · local image file"
          code={POWERSHELL_IMAGE_UPLOAD}
        />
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

function GitHubCopilotSetup() {
  return (
    <>
      <section
        className="merchantDocsAgentInstructions"
        aria-labelledby="copilot-setup-title"
      >
        <div className="merchantDocsAgentSectionHeading">
          <span>02</span>
          <div>
            <span className="merchantDocsAgentKicker">
              GITHUB COPILOT IN VS CODE
            </span>
            <h3 id="copilot-setup-title">Connect through MCP</h3>
          </div>
        </div>
        <p>
          GitHub Copilot reads this connection from your user-level MCP config,
          so it works across projects. Create{" "}
          <code>%USERPROFILE%\.copilot\mcp-config.json</code> and paste the
          configuration below. Use this instead of the project{" "}
          <code>.vscode/mcp.json</code> setup with an interactive key prompt: VS
          Code may show that server as running while its tools remain
          unavailable in Copilot Chat.
        </p>
        <CodeSnippet label="mcp-config.json" code={COPILOT_CONFIG} />
        <div className="merchantDocsAgentEnvHelp">
          <strong>Set the key before starting VS Code</strong>
          <span>
            Ensure <code>WRHSE_AGENT_KEY</code> is set in Windows environment
            variables (User or System), using the WRHSE key as its value. Then
            fully close every VS Code window and reopen VS Code so Copilot can
            inherit the variable. Keep the key out of the JSON file and your
            project.
          </span>
        </div>
        <p className="merchantDocsAgentRestart">
          Start a new Copilot Chat session in <strong>Agent</strong> mode. If
          you use Copilot Business or Enterprise, your organization
          administrator may need to enable MCP servers in Copilot policy.
        </p>
        <a
          className="merchantDocsAgentReference"
          href="https://docs.github.com/en/copilot/how-tos/copilot-in-the-ide/customize-copilot/extend-copilot-with-tools-and-context/extend-copilot-chat-with-mcp"
          target="_blank"
          rel="noreferrer"
        >
          GitHub Copilot MCP documentation <span aria-hidden="true">↗</span>
        </a>
      </section>
      <div className="merchantDocsAgentVerify">
        <span className="merchantDocsAgentVerifyMark" aria-hidden="true">
          ✓
        </span>
        <div>
          <strong>Check the connection</strong>
          <p>
            In a new Copilot Chat Agent session, ask:{" "}
            <em>“List my WRHSE store areas.”</em>
            Allow the WRHSE tool call when Copilot requests it. If WRHSE tools
            do not appear, verify the environment variable, config file path,
            and JSON syntax, then restart VS Code completely.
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
      {platform === "codex" ? (
        <CodexSetup />
      ) : platform === "claude-code" ? (
        <ClaudeCodeSetup />
      ) : platform === "opencode" ? (
        <OpenCodeSetup />
      ) : (
        <GitHubCopilotSetup />
      )}
      <aside className="merchantDocsAgentSafety" role="note">
        <strong>Keep your key safe.</strong> Never paste it into an AI prompt or
        commit it to a repository. If it is exposed, revoke it from{" "}
        <Link to="/account/store/agents">Workspace → AI Agents</Link> and create
        a replacement.
      </aside>
    </div>
  );
}
