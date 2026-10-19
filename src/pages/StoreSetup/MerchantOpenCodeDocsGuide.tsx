import { useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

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
            ? t("merchant.merchantOpenCodeDocsGuide.copied")
            : t("merchant.merchantOpenCodeDocsGuide.copy")}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function OpenCodeSetup() {
  const { t } = useTranslation();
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
              {t(
                "merchant.merchantOpenCodeDocsGuide.installOpencodeAndConnectWrhse",
              )}
            </h3>
          </div>
        </div>
        <p>
          {t(
            "merchant.merchantOpenCodeDocsGuide.installOpencodeUsingTheOfficial",
          )}
        </p>
        <CodeSnippet
          label={t("merchant.merchantOpenCodeDocsGuide.powershellInstall")}
          code="npm install -g opencode-ai"
        />
        <p>
          {t("merchant.merchantOpenCodeDocsGuide.openYourGlobalConfigFile")}{" "}
          <code>%USERPROFILE%\.config\opencode\opencode.json</code>
          {t("merchant.merchantOpenCodeDocsGuide.createTheFoldersAndFile")}
        </p>
        <CodeSnippet label="opencode.json" code={OPENCODE_CONFIG} />
        <div className="merchantDocsAgentEnvHelp">
          <strong>
            {t("merchant.merchantOpenCodeDocsGuide.setTheKeyBeforeLaunching")}
          </strong>
          <span>
            {t("merchant.merchantOpenCodeDocsGuide.ensure")}{" "}
            <code>WRHSE_AGENT_KEY</code>{" "}
            {t("merchant.merchantOpenCodeDocsGuide.isSetInYourWindows")}
          </span>
        </div>
        <p className="merchantDocsAgentRestart">
          {t("merchant.merchantOpenCodeDocsGuide.openAProjectInOpencode")}
        </p>
        <a
          className="merchantDocsAgentReference"
          href="https://opencode.ai/download"
          target="_blank"
          rel="noreferrer"
        >
          {t("merchant.merchantOpenCodeDocsGuide.opencodeDownload")}{" "}
          <span aria-hidden="true">↗</span>
        </a>
        <a
          className="merchantDocsAgentReference"
          href="https://opencode.ai/docs/mcp-servers/"
          target="_blank"
          rel="noreferrer"
        >
          {t("merchant.merchantOpenCodeDocsGuide.opencodeMcpDocumentation")}{" "}
          <span aria-hidden="true">↗</span>
        </a>
      </section>
      <div className="merchantDocsAgentVerify">
        <span className="merchantDocsAgentVerifyMark" aria-hidden="true">
          ✓
        </span>
        <div>
          <strong>
            {t("merchant.merchantOpenCodeDocsGuide.checkTheConnection")}
          </strong>
          <p>
            {t("merchant.merchantOpenCodeDocsGuide.startOpencodeAndAsk")}{" "}
            <em>
              {t("merchant.merchantOpenCodeDocsGuide.listMyWrhseStoreAreas")}
            </em>{" "}
            {t("merchant.merchantOpenCodeDocsGuide.ifToolsDoNotAppear")}
            <code>WRHSE_AGENT_KEY</code>{" "}
            {t(
              "merchant.merchantOpenCodeDocsGuide.wasSetBeforeRestartingOpencode",
            )}
          </p>
        </div>
      </div>
    </>
  );
}
