import SharedDialog from "../SharedDialog/SharedDialog";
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
  const canPrompt = useCanPromptInstall();
  const platform = useInstallPlatform();
  const [sheetOpen, setSheetOpen] = useState(false);

  const handlePrompt = async () => {
    try {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        showToast("Installing WRHSE…", "success");
      } else if (outcome === "unavailable") {
        showToast("Use your browser's menu to install WRHSE.", "info", 5000);
      }
    } catch {
      showToast(
        "Installation couldn't start. Use your browser's menu to install WRHSE.",
        "info",
        6000,
      );
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      showToast("Link copied. Paste it into Safari", "success");
    } catch {
      // Clipboard access is refused outright in some embedded browsers.
      showToast("Long-press the address bar to copy the link.", "info", 5000);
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
        {platform.ios ? "Add to Home Screen" : "Install app"}
      </button>

      {sheetOpen && (
        <SharedDialog
          open
          onClose={() => setSheetOpen(false)}
          aria-label="Add WRHSE to your home screen"
          sx={{ "& .MuiDialog-container": { alignItems: "flex-end" } }}
          slotProps={{ paper: { className: "installSheet" } }}
        >
          <button
            type="button"
            className="installSheetClose"
            aria-label="Close"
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
const SHARE_HINTS = {
  safari: "Tap the Share button in Safari's toolbar",
  chrome: "Tap the Share icon beside the address bar",
  edge: "Tap the Share icon beside the address bar",
  firefox: "Open the ⋯ menu and tap Share",
  opera: "Open the browser menu and tap Share",
};

const HomeScreenSteps = ({
  browser,
}: {
  browser?: keyof typeof SHARE_HINTS | null;
}) => (
  <>
    <h3 className="installSheetTitle">Add WRHSE to your Home Screen</h3>
    <p className="installSheetLead">
      Three taps, no App Store, no download. It opens full-screen like an app.
    </p>
    <ol className="installSteps">
      <li>
        <span className="installStepNum">1</span>
        <span className="installStepText">
          {SHARE_HINTS[browser ?? "safari"]}
          <IosShareIcon className="installStepGlyph" fontSize="small" />
        </span>
      </li>
      <li>
        <span className="installStepNum">2</span>
        <span className="installStepText">
          Scroll down the list and choose <b>Add to Home Screen</b>
        </span>
      </li>
      <li>
        <span className="installStepNum">3</span>
        <span className="installStepText">
          Tap <b>Add</b>. WRHSE lands on your Home Screen
        </span>
      </li>
    </ol>
  </>
);

// In-app browsers (Instagram, TikTok, Facebook, wallets) have no Add to
// Home Screen, so the user needs to open the page in a real browser first.
const InAppSteps = ({
  app,
  onCopy,
}: {
  app: string;
  onCopy: () => Promise<void>;
}) => (
  <>
    <h3 className="installSheetTitle">Open WRHSE in Safari first</h3>
    <p className="installSheetLead">
      {app}&apos;s built-in browser can&apos;t add apps to your Home Screen.
      only a real browser can.
    </p>
    <ol className="installSteps">
      <li>
        <span className="installStepNum">1</span>
        <span className="installStepText">
          Tap the <b>⋯</b> menu in the corner, then <b>Open in browser</b>
          <OpenInNewIcon className="installStepGlyph" fontSize="small" />
        </span>
      </li>
      <li>
        <span className="installStepNum">2</span>
        <span className="installStepText">
          In Safari, tap <b>Share</b> then <b>Add to Home Screen</b>
        </span>
      </li>
    </ol>
    <button type="button" className="installSheetSecondary" onClick={onCopy}>
      <ContentCopyIcon fontSize="small" />
      Copy the link instead
    </button>
  </>
);

export default InstallApp;
