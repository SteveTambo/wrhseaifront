import type { ReactNode } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

const SVG = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  focusable: false,
} as const;

const CARDS: Array<{ id: "live" | "plain" | "auto"; icon: ReactNode }> = [
  {
    id: "live",
    icon: (
      <svg {...SVG}>
        <path d="M3 12h4l2.5-6 4 12L16 12h5" />
      </svg>
    ),
  },
  {
    id: "plain",
    icon: (
      <svg {...SVG}>
        <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
        <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
      </svg>
    ),
  },
  {
    id: "auto",
    icon: (
      <svg {...SVG}>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </svg>
    ),
  },
];

/** Three short notes on how the page works; fills the page when all is well. */
export default function StatusInfo() {
  const { t } = useTranslation();
  return (
    <ul className="stsInfo">
      {CARDS.map((card) => (
        <li key={card.id} className="stsInfoCard" data-tone={card.id}>
          <span className="stsInfoIcon">{card.icon}</span>
          <strong>{t(`status.info.${card.id}.title`)}</strong>
          <p>{t(`status.info.${card.id}.body`)}</p>
        </li>
      ))}
    </ul>
  );
}
