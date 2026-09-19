import React, { useEffect, useState } from "react";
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
 * "Get the app" for a site that doesn't have one to download.
 *
 * Two completely different mechanisms behind one button, because the
 * platforms don't agree on whether installing is something a page may ask
 * for. Chromium hands the page a real prompt and the button installs.
 * iOS has no such thing — no beforeinstallprompt, no API — so the only
 * honest button there opens a sheet showing where Share -> Add to Home
 * Screen is. Anything labelled "Download for iOS" would be promising an
 * App Store listing and then delivering a how-to; see lib/installApp.js.
 *
 * Renders nothing at all when there's nothing to offer: inside the APK,
 * inside an already-installed home-screen app, or on a browser with no
 * install path (Firefox/Android, Safari on a Mac).
 */
const InstallApp = () => {
  const canPrompt = useCanPromptInstall();
  const platform = useInstallPlatform();
  const [sheetOpen, setSheetOpen] = useState(false);

  // Escape closes the sheet. Only bound while it's open, so it can't
  // swallow the key from anything else on the page.
  useEffect(() => {
    if (!sheetOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSheetOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sheetOpen]);

  // No useBackButton here, unlike the app's other overlays: this sheet only
  // ever opens on iOS, and the hardware back button it guards against is
  // Android's.

  const handlePrompt = async () => {
    const outcome = await promptInstall();
    if (outcome === "accepted") {
      showToast("Installing WRHSE…", "success");
    } else if (outcome === "unavailable") {
      // The event expired between render and tap (Chrome retires it once
      // the app is installed elsewhere, or after an earlier dismissal).
      showToast("Use your browser's menu to install WRHSE.", "info", 5000);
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
  // Not iOS and no captured prompt means no install path exists here at all
  // — Firefox on Android, Safari on a Mac — so the button would be a dead
  // end rather than a shortcut.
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
        <div
          className="installSheetOverlay"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="installSheet"
            role="dialog"
            aria-modal="true"
            aria-label="Add WRHSE to your home screen"
            onClick={(event) => event.stopPropagation()}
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
          </div>
        </div>
      )}
    </>
  );
};

// Where the Share control actually is. Naming the wrong one is how these
// sheets lose people, and the answer differs per browser — Safari puts it
// in the toolbar (bottom on iPhone, top-right on iPad), the Chromium ports
// put it by the address bar, Firefox buries it in its own menu.
const SHARE_HINTS = {
  safari: "Tap the Share button in Safari's toolbar",
  chrome: "Tap the Share icon beside the address bar",
  edge: "Tap the Share icon beside the address bar",
  firefox: "Open the ⋯ menu and tap Share",
  opera: "Open the browser menu and tap Share",
};

const HomeScreenSteps = ({ browser }) => (
  <>
    <h3 className="installSheetTitle">Add WRHSE to your Home Screen</h3>
    <p className="installSheetLead">
      Three taps, no App Store, no download. It opens full-screen like an app.
    </p>
    <ol className="installSteps">
      <li>
        <span className="installStepNum">1</span>
        <span className="installStepText">
          {SHARE_HINTS[browser] ?? SHARE_HINTS.safari}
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

// The in-app-browser dead end. Instagram, TikTok, Facebook and the wallet
// browsers render pages in an embedded WebView with no Share -> Add to Home
// Screen menu at all, so the steps above describe a menu that isn't there.
// The only way forward is out of the app first.
const InAppSteps = ({ app, onCopy }) => (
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
