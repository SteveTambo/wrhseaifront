import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

function CodexWindowsKeySetup() {
  const { t } = useTranslation();
  return (
    <aside
      className="merchantDocsAgentWindowsKey"
      aria-labelledby="codex-key-title"
    >
      <div className="merchantDocsAgentWindowsKeyCopy">
        <span className="merchantDocsAgentKicker">
          {t("merchant.merchantAgentDocsGuide.beforeYouBegin")}
        </span>
        <h4 id="codex-key-title">
          {t("merchant.merchantAgentDocsGuide.addTheKeyToWindowsFirst")}
        </h4>
        <p>
          {t("merchant.merchantAgentDocsGuide.openWindowsSearchFor")}{" "}
          <strong>
            {t("merchant.merchantAgentDocsGuide.editEnvironmentVariables")}
          </strong>
          {t("merchant.merchantAgentDocsGuide.thenUnderUserVariablesChooseNew")}{" "}
          <code>WRHSE_AGENT_KEY</code>{" "}
          {t("merchant.merchantAgentDocsGuide.andPasteYourCopiedKeyAsValue")}
        </p>
        <p className="merchantDocsAgentWindowsKeyNote">
          {t("merchant.merchantAgentDocsGuide.saveAndFullyCloseCodex")}
        </p>
      </div>
      <div
        className="merchantDocsAgentWindowsGraphic"
        role="img"
        aria-label={t(
          "merchant.merchantAgentDocsGuide.windowsEnvironmentVariablesIllustration",
        )}
      >
        <div className="merchantDocsAgentWindowsSearch">
          <span aria-hidden="true">⌕</span>
          {t("merchant.merchantAgentDocsGuide.editEnvironmentVariables")}
        </div>
        <div className="merchantDocsAgentWindowsDialog">
          <strong>
            {t("merchant.merchantAgentDocsGuide.environmentVariables")}
          </strong>
          <span>{t("merchant.merchantAgentDocsGuide.userVariables")}</span>
          <div>
            <code>WRHSE_AGENT_KEY</code>
            <b>••••••••••••</b>
          </div>
          <small>
            {t("merchant.merchantAgentDocsGuide.variableNameAndCopiedKey")}
          </small>
        </div>
      </div>
    </aside>
  );
}

export default CodexWindowsKeySetup;
