import SharedDialog from "../SharedDialog/SharedDialog";
import { useTranslation } from "../../i18n";
import { useState } from "react";
import AddToHomeScreenIcon from "@mui/icons-material/AddToHomeScreen";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import IosShareIcon from "@mui/icons-material/IosShare";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { showToast } from "../../lib/toastStore";
import {
  promptInstall,
  useCanPromptInstall,
  useInstallPlatform,
} from "../../lib/installApp";
import { Trans } from "react-i18next";
import "./InstallApp.scss";

/**
 * "Get the app" button. On Chromium it triggers the real install prompt;
 * on iOS, which has no install API, it opens instructions for Share > Add
 * to Home Screen (see lib/installApp.js).
 *
 * Renders nothing inside the APK, in an installed app, or where there's no
 * install path (Firefox on Android, Safari on Mac).
 */
const InstallApp = () => {
  const { t } = useTranslation();
  const canPrompt = useCanPromptInstall();
  const platform = useInstallPlatform();
  const [sheetOpen, setSheetOpen] = useState(false);

  const handlePrompt = async () => {
    try {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        showToast(t("install.installing"), "success");
      } else if (outcome === "unavailable") {
        showToast(t("install.useBrowserMenu"), "info", 5000);
      }
    } catch {
      showToast(t("install.couldNotStart"), "info", 6000);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      showToast(t("install.linkCopied"), "success");
    } catch {
      // Clipboard access is refused outright in some embedded browsers.
      showToast(t("install.copyManually"), "info", 5000);
    }
  };

  if (!platform || platform.installed) return null;
  // No install path here (e.g. Firefox on Android, Safari on Mac).
  if (!platform.ios && !canPrompt) return null;

  return (
    <>
      <button
        type="button"
        className="installAppBtn"
        onClick={platform.ios ? () => setSheetOpen(true) : handlePrompt}
      >
        {platform.ios ? <IosShareIcon /> : <AddToHomeScreenIcon />}
        {platform.ios ? t("install.addToHome") : t("install.installApp")}
      </button>

      {sheetOpen && (
        <SharedDialog
          open
          onClose={() => setSheetOpen(false)}
          aria-label={t("install.sheetLabel")}
          sx={{ "& .MuiDialog-container": { alignItems: "flex-end" } }}
          slotProps={{ paper: { className: "installSheet" } }}
        >
          <button
            type="button"
            className="installSheetClose"
            aria-label={t("install.close")}
            onClick={() => setSheetOpen(false)}
          >
            <CloseIcon fontSize="small" />
          </button>

          {platform.inApp ? (
            <InAppSteps app={platform.inApp} onCopy={copyLink} />
          ) : (
            <HomeScreenSteps browser={platform.browser} />
          )}
        </SharedDialog>
      )}
    </>
  );
};

// Where each iOS browser puts its Share button.
type ShareHintBrowser = "safari" | "chrome" | "edge" | "firefox" | "opera";

const HomeScreenSteps = ({
  browser,
}: {
  browser?: ShareHintBrowser | null;
}) => {
  const { t } = useTranslation();
  return (
    <>
      <h3 className="installSheetTitle">{t("install.homeTitle")}</h3>
      <p className="installSheetLead">{t("install.homeLead")}</p>
      <ol className="installSteps">
        <li>
          <span className="installStepNum">1</span>
          <span className="installStepText">
            {t(`install.shareHints.${browser ?? "safari"}`)}
            <IosShareIcon className="installStepGlyph" fontSize="small" />
          </span>
        </li>
        <li>
          <span className="installStepNum">2</span>
          <span className="installStepText">
            <Trans i18nKey="install.step2" components={{ b: <b /> }} />
          </span>
        </li>
        <li>
          <span className="installStepNum">3</span>
          <span className="installStepText">
            <Trans i18nKey="install.step3" components={{ b: <b /> }} />
          </span>
        </li>
      </ol>
    </>
  );
};

// In-app browsers (Instagram, TikTok, Facebook, wallets) have no Add to
// Home Screen, so the user needs to open the page in a real browser first.
const InAppSteps = ({
  app,
  onCopy,
}: {
  app: string;
  onCopy: () => Promise<void>;
}) => {
  const { t } = useTranslation();
  return (
    <>
      <h3 className="installSheetTitle">{t("install.inAppTitle")}</h3>
      <p className="installSheetLead">{t("install.inAppLead", { app })}</p>
      <ol className="installSteps">
        <li>
          <span className="installStepNum">1</span>
          <span className="installStepText">
            <Trans i18nKey="install.inAppStep1" components={{ b: <b /> }} />
            <OpenInNewIcon className="installStepGlyph" fontSize="small" />
          </span>
        </li>
        <li>
          <span className="installStepNum">2</span>
          <span className="installStepText">
            <Trans i18nKey="install.inAppStep2" components={{ b: <b /> }} />
          </span>
        </li>
      </ol>
      <button type="button" className="installSheetSecondary" onClick={onCopy}>
        <ContentCopyIcon fontSize="small" />
        {t("install.copyLink")}
      </button>
    </>
  );
};

export default InstallApp;
