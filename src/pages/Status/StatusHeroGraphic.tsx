import type { BannerState } from "./statusModel";

// The large orb beside the headline: concentric rings, a sweeping scan arc and
// a mark for the overall state. Colour comes from the page's state accent, and
// the motion is CSS only (transform and opacity), so it costs no script.
export default function StatusHeroGraphic({ state }: { state: BannerState }) {
  const mark =
    state === "outage" ? (
      <path d="M-22 -22L22 22M22 -22L-22 22" />
    ) : state === "degraded" ? (
      <path d="M0 -26V6M0 24V24.1" />
    ) : state === "operational" ? (
      <path d="M-28 2L-10 20L28 -20" />
    ) : (
      <path d="M-22 0H22" />
    );
  return (
    <div className="stsOrb" data-state={state} aria-hidden="true">
      <svg viewBox="-120 -120 240 240" focusable="false">
        <circle className="stsOrbRing stsOrbRing3" r="112" />
        <circle className="stsOrbRing stsOrbRing2" r="88" />
        <circle className="stsOrbRing stsOrbRing1" r="64" />
        <g className="stsOrbSweep">
          <path d="M0 0L0 -112A112 112 0 0 1 79 -79Z" />
        </g>
        <circle className="stsOrbCore" r="44" />
        <g className="stsOrbMark">{mark}</g>
        <circle className="stsOrbDot stsOrbDotA" cx="-96" cy="-30" r="4" />
        <circle className="stsOrbDot stsOrbDotB" cx="84" cy="52" r="5" />
        <circle className="stsOrbDot stsOrbDotC" cx="18" cy="-100" r="3" />
      </svg>
    </div>
  );
}
