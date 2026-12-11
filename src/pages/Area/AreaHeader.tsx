import React from "react";
import { useTranslation } from "../../i18n";

interface AreaHeaderProps {
  name: string;
}

export default function AreaHeader({ name }: AreaHeaderProps) {
  const { t } = useTranslation();
  return (
    <div className="areaPageHeader">
      <h1 className="areaPageTitle">{name}</h1>
      <div className="areaPoweredBy">
        <span className="areaPoweredByLabel">{t("area.poweredBy")}</span>
        <img
          src="/img/newivanalogo.webp"
          alt="ivana"
          width={103}
          height={34}
          decoding="async"
        />
      </div>
    </div>
  );
}
