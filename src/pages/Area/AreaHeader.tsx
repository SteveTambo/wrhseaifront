import React from "react";

interface AreaHeaderProps {
  name: string;
}

export default function AreaHeader({ name }: AreaHeaderProps) {
  return (
    <div className="areaPageHeader">
      <h1 className="areaPageTitle">{name}</h1>
      <div className="areaPoweredBy">
        <span className="areaPoweredByLabel">Powered by</span>
        <img
          src="/img/newivanalogo.png"
          alt="ivana"
          width={103}
          height={34}
          decoding="async"
        />
      </div>
    </div>
  );
}
