import { useState } from "react";

const OPENCODE_CONFIG = `{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "wrhse": {
      "type": "remote",
      "url": "https://api.wrhse.top/mcp",
      "oauth": false,
      "headers": {
        "Authorization": "Bearer {env:WRHSE_AGENT_KEY}"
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

export default function OpenCodeSetup() {
  return (
    <>
      <section
        className="merchantDocsAgentInstructions"
        aria-labelledby="opencode-setup-title"
      >
        <div className="merchantDocsAgentSectionHeading">
          <span>02</span>
          <div>
            <span className="merchantDocsAgentKicker">OPENCODE</span>
            <h3 id="opencode-setup-title">
              Install OpenCode and connect WRHSE
            </h3>
          </div>
        </div>
        <p>
          Install OpenCode using the official download page. On Windows, you can
          install its command-line version with npm:
        </p>
        <CodeSnippet
          label="PowerShell · install"
          code="npm install -g opencode-ai"
        />
        <p>
          Open your global config file at{" "}
          <code>%USERPROFILE%\.config\opencode\opencode.json</code>. Create the
          folders and file if they do not exist, then add the WRHSE MCP
          configuration below. This works across projects and keeps the key out
          of the config file.
        </p>
        <CodeSnippet label="opencode.json" code={OPENCODE_CONFIG} />
        <div className="merchantDocsAgentEnvHelp">
          <strong>Set the key before launching OpenCode</strong>
          <span>
            Ensure <code>WRHSE_AGENT_KEY</code> is set in your Windows User
            environment variables, then close and reopen your terminal or
            OpenCode app. The WRHSE key connects your merchant tools; OpenCode
            also needs a separately configured AI model provider to answer
            prompts. If you run OpenCode inside WSL, set the key in your WSL
            environment too; Windows User variables may not be available there.
          </span>
        </div>
        <p className="merchantDocsAgentRestart">
          Open a project in OpenCode and confirm that WRHSE tools are available.
          For the best Windows compatibility, OpenCode recommends running from
          WSL.
        </p>
        <a
          className="merchantDocsAgentReference"
          href="https://opencode.ai/download"
          target="_blank"
          rel="noreferrer"
        >
          OpenCode download <span aria-hidden="true">↗</span>
        </a>
        <a
          className="merchantDocsAgentReference"
          href="https://opencode.ai/docs/mcp-servers/"
          target="_blank"
          rel="noreferrer"
        >
          OpenCode MCP documentation <span aria-hidden="true">↗</span>
        </a>
      </section>
      <div className="merchantDocsAgentVerify">
        <span className="merchantDocsAgentVerifyMark" aria-hidden="true">
          ✓
        </span>
        <div>
          <strong>Check the connection</strong>
          <p>
            Start OpenCode and ask: <em>“List my WRHSE store areas.”</em> If
            tools do not appear, verify the global config path and that
            <code>WRHSE_AGENT_KEY</code> was set before restarting OpenCode.
          </p>
        </div>
      </div>
    </>
  );
}
