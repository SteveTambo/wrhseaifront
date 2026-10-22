import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Phone, TagGlyph } from "./DiscoveryGraphics";

const HOME_SLOTS = 12;
const PINNED_SLOT = 5;

function HomeScreenGraphic() {
  const { t } = useTranslation();
  return (
    <Phone
      className="wiwPhone--home"
      label={t("pagesText.homeScreenGraphic.aStorefrontPinnedToA")}
    >
      <div className="wiwHomeGrid" aria-hidden="true">
        {Array.from({ length: HOME_SLOTS }, (_, i) =>
          i === PINNED_SLOT ? (
            <span key={i} className="wiwHomeCell wiwHomeCell--pinned">
              <span className="wiwHomeIcon">
                <TagGlyph className="wiwHomeGlyph" />
              </span>
              <span className="wiwHomeName">
                {t("pagesText.homeScreenGraphic.habix")}
              </span>
            </span>
          ) : (
            <span key={i} className="wiwHomeCell">
              <span className="wiwHomeIcon" />
              <span className="wiwHomeLabel" />
            </span>
          ),
        )}
      </div>

      {/* The dock makes it read as a home screen. */}
      <div className="wiwHomeDock" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className="wiwHomeIcon" />
        ))}
      </div>
    </Phone>
  );
}

// Matches the code: see lib/storeManifest.js and hooks/useAppManifest.js.
// Nothing is downloaded; the pin links to the live page.

export { HomeScreenGraphic };
