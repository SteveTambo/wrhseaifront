import { useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Link } from "react-router-dom";
import OpenCodeSetup from "./MerchantOpenCodeDocsGuide";
import CodexWindowsKeySetup from "./CodexWindowsKeySetup";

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
  const { t } = useTranslation();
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
          {copied
            ? t("merchant.merchantAgentDocsGuide.copied")
            : t("merchant.merchantAgentDocsGuide.copy")}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function SharedAgentSetup() {
  const { t } = useTranslation();
  return (
    <section
      className="merchantDocsAgentShared"
      aria-labelledby="agent-key-title"
    >
      <div className="merchantDocsAgentSharedIcon" aria-hidden="true">
        <span>01</span>
      </div>
      <div>
        <span className="merchantDocsAgentKicker">
          {t("merchant.merchantAgentDocsGuide.startHere")}
        </span>
        <h3 id="agent-key-title">
          {t("merchant.merchantAgentDocsGuide.createAWrhseAgentKey")}
        </h3>
        <p>
          {t("merchant.merchantAgentDocsGuide.open")}{" "}
          <Link to="/account/store/agents">
            {t("merchant.merchantAgentDocsGuide.workspaceAiAgents")}
          </Link>
          {t("merchant.merchantAgentDocsGuide.createAnIntegrationAndCopy")}{" "}
          <code>WRHSE_AGENT_KEY</code>
          {t("merchant.merchantAgentDocsGuide.userEnvironmentVariableOnYour")}
        </p>
        <div className="merchantDocsAgentEnvHelp">
          <strong>{t("merchant.merchantAgentDocsGuide.onWindows")}</strong>
          <span>
            {t("merchant.merchantAgentDocsGuide.openStartAndSearchFor")}
            <code>WRHSE_AGENT_KEY</code>{" "}
            {t("merchant.merchantAgentDocsGuide.asTheNameAndYour")}
          </span>
        </div>
        <div className="merchantDocsAgentPermissionNote">
          <strong>
            {t(
              "merchant.merchantAgentDocsGuide.freeSupportsStoreAndMarketplace",
            )}
          </strong>
          {t("merchant.merchantAgentDocsGuide.anAgentCanReadYour")}{" "}
          <code>upload_image</code>{" "}
          {t("merchant.merchantAgentDocsGuide.withRawBase64DataAnd")}
        </div>
        <p>
          {t("merchant.merchantAgentDocsGuide.subscriptionStatusIsCheckedBy")}
        </p>
        <p>
          {t("merchant.merchantAgentDocsGuide.forALocalFileUse")}
          <code>product</code>, <code>store_logo</code>
          {t("merchant.merchantAgentDocsGuide.or")}
          <code>store_banner</code>
          {t("merchant.merchantAgentDocsGuide.theExampleBelowUploadsA")}
        </p>
        <CodeSnippet
          label={t("merchant.merchantAgentDocsGuide.powershellLocalImageFile")}
          code={POWERSHELL_IMAGE_UPLOAD}
        />
      </div>
    </section>
  );
}

function CodexSetup() {
  const { t } = useTranslation();
  return (
    <>
      <section
        className="merchantDocsAgentInstructions"
        aria-labelledby="codex-setup-title"
      >
        <CodexWindowsKeySetup />
        <div className="merchantDocsAgentSectionHeading">
          <span>02</span>
          <div>
            <span className="merchantDocsAgentKicker">
              {t("merchant.merchantAgentDocsGuide.codexCliOrDesktop")}
            </span>
            <h3 id="codex-setup-title">
              {t("merchant.merchantAgentDocsGuide.registerTheWrhseMcpServer")}
            </h3>
          </div>
        </div>
        <p>{t("merchant.merchantAgentDocsGuide.inPowershellRunTheCommand")}</p>
        <CodeSnippet
          label={t("merchant.merchantAgentDocsGuide.powershell")}
          code={CODEX_COMMAND}
        />
        <details className="merchantDocsAgentAlternative">
          <summary>
            {t("merchant.merchantAgentDocsGuide.if")} <code>codex</code>{" "}
            {t("merchant.merchantAgentDocsGuide.isNotRecognized")}
          </summary>
          <p>
            {t("merchant.merchantAgentDocsGuide.addTheServerDirectlyIn")}{" "}
            <code>%USERPROFILE%\.codex\config.toml</code>
            {t("merchant.merchantAgentDocsGuide.createTheFileIfIt")}
          </p>
          <CodeSnippet label="config.toml" code={CODEX_CONFIG} />
        </details>
        <p className="merchantDocsAgentRestart">
          {t("merchant.merchantAgentDocsGuide.fullyCloseAndReopenCodex")}
        </p>
        <a
          className="merchantDocsAgentReference"
          href="https://developers.openai.com/codex/mcp/"
          target="_blank"
          rel="noreferrer"
        >
          {t("merchant.merchantAgentDocsGuide.codexMcpDocumentation")}{" "}
        </a>
      </section>
      <div className="merchantDocsAgentVerify">
        <span className="merchantDocsAgentVerifyMark" aria-hidden="true">
          ✓
        </span>
        <div>
          <strong>
            {t("merchant.merchantAgentDocsGuide.checkTheConnection")}
          </strong>
          <p>
            <code>codex mcp list</code>{" "}
            {t("merchant.merchantAgentDocsGuide.shouldShow")} <code>wrhse</code>{" "}
            {t("merchant.merchantAgentDocsGuide.asEnabledThenAskCodex")}{" "}
            <em>
              {t("merchant.merchantAgentDocsGuide.listMyWrhseStoreAreas")}
            </em>
          </p>
        </div>
      </div>
      <section
        className="merchantDocsAgentInstructions"
        aria-labelledby="codex-buyer-checkout-title"
      >
        <div className="merchantDocsAgentSectionHeading">
          <span>03</span>
          <div>
            <span className="merchantDocsAgentKicker">
              {t("merchant.merchantAgentDocsGuide.buyerCheckoutForCodex")}
            </span>
            <h3 id="codex-buyer-checkout-title">
              {t("merchant.merchantAgentDocsGuide.setUpTheBuyerCheckoutMcp")}
            </h3>
          </div>
        </div>
        <p>{t("merchant.merchantAgentDocsGuide.buyerCheckoutIntro")}</p>
        <ol>
          <li>{t("merchant.merchantAgentDocsGuide.buyerCheckoutStepOne")}</li>
          <li>{t("merchant.merchantAgentDocsGuide.buyerCheckoutStepTwo")}</li>
          <li>{t("merchant.merchantAgentDocsGuide.buyerCheckoutStepThree")}</li>
        </ol>
        <CodeSnippet
          label={t("merchant.merchantAgentDocsGuide.powershell")}
          code="npx --yes wrhse-buyer-mcp@0.1.13 setup codex"
        />
        <p className="merchantDocsAgentRestart">
          {t("merchant.merchantAgentDocsGuide.buyerCheckoutRestartCodex")}
        </p>
        <aside className="merchantDocsAgentSafety" role="note">
          <strong>
            {t("merchant.merchantAgentDocsGuide.buyerCheckoutSafetyTitle")}
          </strong>{" "}
          {t("merchant.merchantAgentDocsGuide.buyerCheckoutSafetyCopy")}
        </aside>
      </section>
    </>
  );
}

function ClaudeCodeSetup() {
  const { t } = useTranslation();
  return (
    <>
      <section
        className="merchantDocsAgentInstructions"
        aria-labelledby="claude-setup-title"
      >
        <div className="merchantDocsAgentSectionHeading">
          <span>02</span>
          <div>
            <span className="merchantDocsAgentKicker">
              {t("merchant.merchantAgentDocsGuide.claudeCode")}
            </span>
            <h3 id="claude-setup-title">
              {t("merchant.merchantAgentDocsGuide.addAProjectMcpConfiguration")}
            </h3>
          </div>
        </div>
        <p>
          {t("merchant.merchantAgentDocsGuide.inYourProjectRootCreate")}{" "}
          <code>.mcp.json</code>{" "}
          {t("merchant.merchantAgentDocsGuide.fileWithTheConfigurationBelow")}
        </p>
        <CodeSnippet label=".mcp.json" code={CLAUDE_CONFIG} />
        <p className="merchantDocsAgentRestart">
          {t("merchant.merchantAgentDocsGuide.startClaudeCodeFromA")}{" "}
          <code>WRHSE_AGENT_KEY</code>
          {t("merchant.merchantAgentDocsGuide.whenClaudeCodeAsksTo")}
        </p>
        <a
          className="merchantDocsAgentReference"
          href="https://code.claude.com/docs/en/mcp"
          target="_blank"
          rel="noreferrer"
        >
          {t("merchant.merchantAgentDocsGuide.claudeCodeMcpDocumentation")}{" "}
        </a>
      </section>
      <div className="merchantDocsAgentVerify">
        <span className="merchantDocsAgentVerifyMark" aria-hidden="true">
          ✓
        </span>
        <div>
          <strong>
            {t("merchant.merchantAgentDocsGuide.checkTheConnection")}
          </strong>
          <p>
            {t("merchant.merchantAgentDocsGuide.run")}{" "}
            <code>claude mcp list</code>
            {t("merchant.merchantAgentDocsGuide.orUse")} <code>/mcp</code>{" "}
            {t("merchant.merchantAgentDocsGuide.insideClaudeCodeThenAsk")}{" "}
            <em>
              {t("merchant.merchantAgentDocsGuide.listMyWrhseStoreAreas")}
            </em>
          </p>
        </div>
      </div>
    </>
  );
}

function GitHubCopilotSetup() {
  const { t } = useTranslation();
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
              {t("merchant.merchantAgentDocsGuide.githubCopilotInVsCode")}
            </span>
            <h3 id="copilot-setup-title">
              {t("merchant.merchantAgentDocsGuide.connectThroughMcp")}
            </h3>
          </div>
        </div>
        <p>
          {t(
            "merchant.merchantAgentDocsGuide.githubCopilotReadsThisConnection",
          )}{" "}
          <code>%USERPROFILE%\.copilot\mcp-config.json</code>{" "}
          {t("merchant.merchantAgentDocsGuide.andPasteTheConfigurationBelow")}{" "}
          <code>.vscode/mcp.json</code>{" "}
          {t("merchant.merchantAgentDocsGuide.setupWithAnInteractiveKey")}
        </p>
        <CodeSnippet label="mcp-config.json" code={COPILOT_CONFIG} />
        <div className="merchantDocsAgentEnvHelp">
          <strong>
            {t("merchant.merchantAgentDocsGuide.setTheKeyBeforeStarting")}
          </strong>
          <span>
            {t("merchant.merchantAgentDocsGuide.ensure")}{" "}
            <code>WRHSE_AGENT_KEY</code>{" "}
            {t("merchant.merchantAgentDocsGuide.isSetInWindowsEnvironment")}
          </span>
        </div>
        <p className="merchantDocsAgentRestart">
          {t("merchant.merchantAgentDocsGuide.startANewCopilotChat")}{" "}
          <strong>{t("merchant.merchantAgentDocsGuide.agent")}</strong>{" "}
          {t("merchant.merchantAgentDocsGuide.modeIfYouUseCopilot")}
        </p>
        <a
          className="merchantDocsAgentReference"
          href="https://docs.github.com/en/copilot/how-tos/copilot-in-the-ide/customize-copilot/extend-copilot-with-tools-and-context/extend-copilot-chat-with-mcp"
          target="_blank"
          rel="noreferrer"
        >
          {t(
            "merchant.merchantAgentDocsGuide.githubCopilotMcpDocumentation",
          )}{" "}
        </a>
      </section>
      <div className="merchantDocsAgentVerify">
        <span className="merchantDocsAgentVerifyMark" aria-hidden="true">
          ✓
        </span>
        <div>
          <strong>
            {t("merchant.merchantAgentDocsGuide.checkTheConnection")}
          </strong>
          <p>
            {t("merchant.merchantAgentDocsGuide.inANewCopilotChat")}{" "}
            <em>
              {t("merchant.merchantAgentDocsGuide.listMyWrhseStoreAreas")}
            </em>
            {t("merchant.merchantAgentDocsGuide.allowTheWrhseToolCall")}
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
  const { t } = useTranslation();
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
        <strong>{t("merchant.merchantAgentDocsGuide.keepYourKeySafe")}</strong>{" "}
        {t("merchant.merchantAgentDocsGuide.neverPasteItIntoAn")}{" "}
        <Link to="/account/store/agents">
          {t("merchant.merchantAgentDocsGuide.workspaceAiAgents")}
        </Link>{" "}
        {t("merchant.merchantAgentDocsGuide.andCreateAReplacement")}
      </aside>
    </div>
  );
}
