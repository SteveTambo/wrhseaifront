import React from "react";
import { Link } from "react-router-dom";
import AndroidIcon from "@mui/icons-material/Android";
import { isNative } from "../../lib/native";
import "./Footer.scss";

const Footer = () => {
  return (
    <div className="footer">
      <div className="top">
        <div className="item">
          <h1>About</h1>
          <span>
            WRHSE is an AI powered Web3 marketplace built and designed by Habix
            Group. Anyone can pop-up a private or public storefront and sell
            across areas such as Fashion, Merchandise, Accessories and Events.
            Buyers pay in $USDC (or $HBX) directly from their own Solana wallet.
          </span>
        </div>
        <div className="item">
          <h1>Contact</h1>
          <span>
            A question about an order, a delivery, or selling on WRHSE?{" "}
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
            <span>
              Install WRHSE on Android for a faster, app-like experience.
            </span>
            {/* A plain static file under public/, not a route — it is
                served as-is, and `download` tells the browser to save
                it rather than try to render/navigate to a .apk. */}
            <a className="downloadApkButton" href="/downloads/wrhse.apk" download>
              <AndroidIcon fontSize="small" />
              Download for Android
            </a>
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
