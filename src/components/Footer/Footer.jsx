// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { Link } from "react-router-dom";
import AndroidIcon from "@mui/icons-material/Android";
import { isNative } from "../../lib/native";
import { useInstallPlatform } from "../../lib/installApp";
import InstallApp from "../InstallApp/InstallApp";
import "./Footer.scss";

const Footer = () => {
  // Only used to hide the .apk link on iOS; InstallApp does its own check.
  const platform = useInstallPlatform();

  return (
    <div className="footer">
      <div className="top">
        <div className="item">
          <h1>About</h1>
          <span>
            A global Web3 retail business platform built on Solana using our own
            payments layer, the IVANA engine. Merchants sell ahead, buyers pay
            directly, and a QR receipt is scanned to collect, deliver or admit
            with payments settled instantly in stablecoins through native
            blockchain wallet integration.
          </span>
        </div>
        <div className="item">
          <h1>Contact</h1>
          <span>
            A question about an order, delivery, or selling on WRHSE?{" "}
            <Link to="/contact">Send us a message</Link>.
          </span>
        </div>
        {/* Hidden inside the Android app, which is already installed. */}
        {!isNative() && (
          <div className="item">
            <h1>Get the app</h1>
            <span>Install WRHSE for a faster, app-like experience.</span>
            {/* Add to Home Screen instructions on iOS, a real install prompt where
                the browser supports one. */}
            <InstallApp />
            {/* Static file in public/; `download` saves it instead of opening it.
                Hidden on iOS. Shown until `platform` resolves so it doesn't flicker
                in for everyone else. */}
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
          <img className="footerBrandLogo" src="/img/logo.png" alt="WRHSE" />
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
