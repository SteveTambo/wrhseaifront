import React from "react";
import { Link } from "react-router-dom";
import AndroidIcon from "@mui/icons-material/Android";
import { isNative } from "../../lib/native";
import { useInstallPlatform } from "../../lib/installApp";
import InstallApp from "../InstallApp/InstallApp";
import "./Footer.scss";

const Footer = () => {
  // Only to keep the .apk away from iPhones (see below) — InstallApp does
  // its own detection and renders the platform-correct button, or nothing.
  const platform = useInstallPlatform();

  return (
    <div className="footer">
      <div className="top">
        <div className="item">
          <h1>About</h1>
          <span>
            An AI-powered Web3 marketplace built on Solana payment rails,
            serving merchant operations, event management, brands, and the
            creative industry with payments settled instantly in stablecoins or
            $HBX through native blockchain wallet integration.
          </span>
        </div>
        <div className="item">
          <h1>Contact</h1>
          <span>
            A question about an order, delivery, or selling on WRHSE?{" "}
            {/* Was "click the contact link in the navigation bar above",
                which asked the reader to go hunting for it — and on a phone
                that link lives inside the collapsed menu, so it isn't
                visible from here at all. */}
            <Link to="/contact">Send us a message</Link>.
          </span>
        </div>
        {/* Pointless — worse than pointless — inside the app it's already
            installed into: "install WRHSE" makes no sense to someone
            already running it, and the .apk link would have the WebView
            try to download a copy of itself. The whole card disappears
            rather than just the button, since the heading/description
            alone would be an orphaned non-sequitur without it. */}
        {!isNative() && (
          <div className="item">
            <h1>Get the app</h1>
            <span>Install WRHSE for a faster, app-like experience.</span>
            {/* iOS has no equivalent download — there is no App Store build
                and no way for a page to install itself there — so this is
                the "Add to Home Screen" walkthrough on an iPhone and a real
                one-tap install wherever the browser offers one. */}
            <InstallApp />
            {/* A plain static file under public/, not a route — it is
                served as-is, and `download` tells the browser to save
                it rather than try to render/navigate to a .apk.

                Hidden on iOS, where an Android package is nothing but a
                dead end: it can't be opened, let alone installed. Absent
                until `platform` resolves after mount, this stays rendered,
                so only iPhones lose it and no one sees it flicker in. */}
            {!platform?.ios && (
              <a
                className="downloadApkButton"
                href="/downloads/wrhse.apk"
                download
              >
                <AndroidIcon fontSize="small" />
                Download for Android
              </a>
            )}
          </div>
        )}
      </div>
      <div className="bottom">
        <div className="left">
          <img
            src="/img/logo.png"
            alt="WRHSE"
            style={{
              width: "100px",
              height: "64px",
            }}
          />
          <span className="copyright">© 2024 WRHSE. All Rights Reserved.</span>
        </div>
        <div className="right">
          <span className="poweredBy">Powered by</span>
          <img src="/img/newivanalogo.png" alt="ivana" />
        </div>
      </div>

      <div className="legalLinks">
        <Link to="/terms">Terms of Service</Link>
        <span aria-hidden="true">·</span>
        <Link to="/privacy">Privacy Policy</Link>
        <span aria-hidden="true">·</span>
        <Link to="/eula">EULA</Link>
      </div>
    </div>
  );
};

export default Footer;
