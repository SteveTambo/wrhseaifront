import React from "react";
import { useTranslation } from "../../i18n";
import { Link } from "react-router-dom";
import AndroidIcon from "@mui/icons-material/Android";
import { isNative } from "../../lib/native";
import { useInstallPlatform } from "../../lib/installApp";
import InstallApp from "../InstallApp/InstallApp";
import { Trans } from "react-i18next";
import "./Footer.scss";

const Footer = () => {
  const { t } = useTranslation();
  // Only used to hide the .apk link on iOS; InstallApp does its own check.
  const platform = useInstallPlatform();

  return (
    <div className="footer">
      <div className="top">
        <div className="item">
          <h2>{t("footer.aboutTitle")}</h2>
          <span>{t("footer.aboutBody")}</span>
        </div>
        <div className="item">
          <h2>{t("footer.contactTitle")}</h2>
          <span>
            <Trans
              i18nKey="footer.contactBody"
              components={{ contact: <Link to="/contact" /> }}
            />
          </span>
        </div>
        {/* Hidden inside the Android app, which is already installed. */}
        {!isNative() && (
          <div className="item">
            <h2>{t("footer.getAppTitle")}</h2>
            <span>{t("footer.getAppBody")}</span>
            {/* Add to Home Screen instructions on iOS, a real install prompt where
                the browser supports one. */}
            <InstallApp />
            {/* Static file in public/; `download` saves it instead of opening it.
                Hidden on iOS, and until `platform` resolves so it never shows
                there briefly. */}
            {platform && !platform.ios && (
              <a
                className="downloadApkButton"
                href="/downloads/wrhse.apk"
                download
              >
                <AndroidIcon fontSize="small" />
                {t("footer.downloadAndroid")}
              </a>
            )}
          </div>
        )}
      </div>
      <div className="bottom">
        <div className="left">
          <img
            className="footerBrandLogo"
            src="/img/logo.webp"
            alt="WRHSE"
            width={84}
            height={52}
            loading="lazy"
            decoding="async"
          />
          <div className="footerIdentity">
            <span className="copyright">{t("footer.copyright")}</span>
            <span className="companyName">{t("footer.companyName")}</span>
          </div>
        </div>
        <div className="right">
          <span className="poweredBy">{t("footer.poweredBy")}</span>
          <img
            src="/img/newivanalogo.webp"
            alt="ivana"
            width={103}
            height={34}
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>

      <div className="legalLinks">
        <Link to="/terms">{t("footer.terms")}</Link>
        <span aria-hidden="true">·</span>
        <Link to="/privacy">{t("footer.privacy")}</Link>
        <span aria-hidden="true">·</span>
        <Link to="/eula">{t("footer.eula")}</Link>
      </div>
    </div>
  );
};

export default Footer;
