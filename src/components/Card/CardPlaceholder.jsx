import React from "react";
import "./Card.scss";

// Editorial teaser presets for upcoming drops and empty homepage rows.
// Each preset delivers a distinct visual identity matching WRHSE's luxury
// streetwear, art pop-up, and live event curation.
const MERCH_PRESETS = [
  {
    theme: "teal",
    tag: "RUNWAY",
    badge: "NEW SEASON",
    store: "WRHSE ATELIER",
    title: "Signature Runway Capsule",
    status: "Revealing Soon",
    code: "WRHSE // DROP 01",
    glow: "rgba(20, 184, 166, 0.35)",
  },
  {
    theme: "violet",
    tag: "LIMITED",
    badge: "CURATED DROP",
    store: "POP-UP LABS",
    title: "Contemporary Knitwear Series",
    status: "Drop Pending",
    code: "WRHSE // DROP 02",
    glow: "rgba(168, 85, 247, 0.35)",
  },
  {
    theme: "amber",
    tag: "ARCHIVE",
    badge: "VAULT RELEASE",
    store: "ARCHIVE VAULT",
    title: "Handcrafted Luxury Leather",
    status: "In Production",
    code: "WRHSE // DROP 03",
    glow: "rgba(245, 158, 11, 0.35)",
  },
  {
    theme: "emerald",
    tag: "EDITIONS",
    badge: "EXCLUSIVE",
    store: "STUDIO COLLECTIVE",
    title: "Numbered Art Prints & Merch",
    status: "Waitlist Open",
    code: "WRHSE // DROP 04",
    glow: "rgba(16, 185, 129, 0.35)",
  },
];

const EVENT_PRESETS = [
  {
    theme: "violet",
    tag: "LIVE SHOW",
    badge: "STAGE PASS",
    store: "WRHSE SESSIONS",
    title: "Underground Warehouse Live",
    status: "Lineup Dropping",
    code: "WRHSE // LIVE 01",
    glow: "rgba(168, 85, 247, 0.35)",
  },
  {
    theme: "amber",
    tag: "AFTERHOURS",
    badge: "SECRET SET",
    store: "NIGHTFALL COLLECTIVE",
    title: "Secret Stage & Guest DJs",
    status: "Early Access Soon",
    code: "WRHSE // LIVE 02",
    glow: "rgba(245, 158, 11, 0.35)",
  },
  {
    theme: "teal",
    tag: "EXHIBITION",
    badge: "AUDIO VISUAL",
    store: "SOUND & LIGHT LAB",
    title: "Immersive Sonic Experience",
    status: "Tickets Dropping",
    code: "WRHSE // LIVE 03",
    glow: "rgba(20, 184, 166, 0.35)",
  },
  {
    theme: "emerald",
    tag: "FESTIVAL",
    badge: "VIP PASS",
    store: "MAIN STAGE PASS",
    title: "All-Access Weekend Entry",
    status: "Waitlist Open",
    code: "WRHSE // LIVE 04",
    glow: "rgba(16, 185, 129, 0.35)",
  },
];

// High-fidelity vector artwork components for each card's visual canvas (200x400)
const TealArtwork = () => (
  <svg viewBox="0 0 200 400" preserveAspectRatio="xMidYMid slice" role="presentation">
    <defs>
      <linearGradient id="cp_teal_bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#080e18" />
        <stop offset="50%" stopColor="#111c2e" />
        <stop offset="100%" stopColor="#0a121d" />
      </linearGradient>
      <radialGradient id="cp_teal_glow" cx="50%" cy="45%" r="48%">
        <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.38" />
        <stop offset="60%" stopColor="#06b6d4" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#080e18" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="cp_teal_stroke" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.3" />
      </linearGradient>
    </defs>

    {/* Background & Ambient Glow */}
    <rect width="200" height="400" fill="url(#cp_teal_bg)" />
    <circle cx="100" cy="180" r="140" fill="url(#cp_teal_glow)" />

    {/* Modernist Architectural Lines */}
    <line x1="0" y1="180" x2="200" y2="180" stroke="#14b8a6" strokeWidth="0.75" strokeOpacity="0.2" strokeDasharray="3 6" />
    <line x1="100" y1="60" x2="100" y2="300" stroke="#14b8a6" strokeWidth="0.75" strokeOpacity="0.2" strokeDasharray="3 6" />

    {/* Orbit & Calibration Rings */}
    <circle cx="100" cy="180" r="82" fill="none" stroke="#14b8a6" strokeWidth="1" strokeOpacity="0.15" strokeDasharray="4 6" />
    <circle cx="100" cy="180" r="58" fill="none" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.22" />
    <circle cx="100" cy="180" r="38" fill="none" stroke="#2dd4bf" strokeWidth="0.8" strokeOpacity="0.35" strokeDasharray="2 4" />

    {/* Focal Starburst / Diamond Emblem */}
    <g className="placeholderArtCenter">
      <polygon
        points="100,138 138,180 100,222 62,180"
        fill="none"
        stroke="url(#cp_teal_stroke)"
        strokeWidth="1.5"
      />
      <polygon
        points="100,148 128,180 100,212 72,180"
        fill="#14b8a6"
        fillOpacity="0.08"
        stroke="#5eead4"
        strokeWidth="0.8"
        strokeOpacity="0.5"
      />
      <line x1="100" y1="126" x2="100" y2="234" stroke="#5eead4" strokeWidth="1.2" strokeOpacity="0.75" />
      <line x1="46" y1="180" x2="154" y2="180" stroke="#5eead4" strokeWidth="1.2" strokeOpacity="0.75" />
      <circle cx="100" cy="180" r="5.5" fill="#5eead4" />
      <circle cx="100" cy="180" r="11" fill="none" stroke="#5eead4" strokeWidth="0.8" strokeOpacity="0.5" />
    </g>

    {/* Technical Watermark */}
    <text x="100" y="318" textAnchor="middle" fill="#5eead4" fillOpacity="0.4" fontSize="8" letterSpacing="3" fontFamily="monospace">
      CURATED CAPSULE
    </text>
    <text x="100" y="332" textAnchor="middle" fill="#ffffff" fillOpacity="0.22" fontSize="7" letterSpacing="2" fontFamily="monospace">
      01°17'S 36°49'E
    </text>
  </svg>
);

const VioletArtwork = () => (
  <svg viewBox="0 0 200 400" preserveAspectRatio="xMidYMid slice" role="presentation">
    <defs>
      <linearGradient id="cp_violet_bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0e071a" />
        <stop offset="50%" stopColor="#1e1035" />
        <stop offset="100%" stopColor="#0b0615" />
      </linearGradient>
      <radialGradient id="cp_violet_glow" cx="50%" cy="45%" r="48%">
        <stop offset="0%" stopColor="#a855f7" stopOpacity="0.4" />
        <stop offset="60%" stopColor="#ec4899" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#0e071a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="cp_violet_ring" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#c084fc" />
        <stop offset="100%" stopColor="#f472b6" />
      </linearGradient>
    </defs>

    {/* Background & Ambient Glow */}
    <rect width="200" height="400" fill="url(#cp_violet_bg)" />
    <circle cx="100" cy="180" r="140" fill="url(#cp_violet_glow)" />

    {/* Concentric Sonic Wave Rings */}
    <circle cx="100" cy="180" r="88" fill="none" stroke="#a855f7" strokeWidth="0.8" strokeOpacity="0.15" strokeDasharray="3 5" />
    <circle cx="100" cy="180" r="70" fill="none" stroke="#e879f9" strokeWidth="0.8" strokeOpacity="0.25" />
    <circle cx="100" cy="180" r="54" fill="none" stroke="#c084fc" strokeWidth="1" strokeOpacity="0.3" strokeDasharray="6 3" />

    {/* Equalizer Frequency Beams */}
    <line x1="100" y1="80" x2="100" y2="120" stroke="#f472b6" strokeWidth="1.2" strokeOpacity="0.5" />
    <line x1="100" y1="240" x2="100" y2="280" stroke="#f472b6" strokeWidth="1.2" strokeOpacity="0.5" />
    <line x1="40" y1="180" x2="65" y2="180" stroke="#c084fc" strokeWidth="1.2" strokeOpacity="0.5" />
    <line x1="135" y1="180" x2="160" y2="180" stroke="#c084fc" strokeWidth="1.2" strokeOpacity="0.5" />

    {/* Focal Vinyl / Acoustic Core */}
    <g className="placeholderArtCenter">
      <circle cx="100" cy="180" r="40" fill="#170c29" stroke="url(#cp_violet_ring)" strokeWidth="1.5" strokeOpacity="0.8" />
      <circle cx="100" cy="180" r="28" fill="none" stroke="#e879f9" strokeWidth="0.8" strokeOpacity="0.4" strokeDasharray="2 3" />
      <circle cx="100" cy="180" r="16" fill="none" stroke="#c084fc" strokeWidth="1" strokeOpacity="0.5" />
      <circle cx="100" cy="180" r="5.5" fill="#f472b6" />
    </g>

    {/* Technical Watermark */}
    <text x="100" y="318" textAnchor="middle" fill="#c084fc" fillOpacity="0.4" fontSize="8" letterSpacing="3" fontFamily="monospace">
      AUDIO ARCHIVE
    </text>
    <text x="100" y="332" textAnchor="middle" fill="#ffffff" fillOpacity="0.22" fontSize="7" letterSpacing="2" fontFamily="monospace">
      LIVE FREQ // 432 HZ
    </text>
  </svg>
);

const AmberArtwork = () => (
  <svg viewBox="0 0 200 400" preserveAspectRatio="xMidYMid slice" role="presentation">
    <defs>
      <linearGradient id="cp_amber_bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#120e08" />
        <stop offset="50%" stopColor="#241b10" />
        <stop offset="100%" stopColor="#100d07" />
      </linearGradient>
      <radialGradient id="cp_amber_glow" cx="50%" cy="45%" r="48%">
        <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.38" />
        <stop offset="60%" stopColor="#d97706" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#120e08" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="cp_amber_gold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="50%" stopColor="#fbbf24" />
        <stop offset="100%" stopColor="#d97706" />
      </linearGradient>
    </defs>

    {/* Background & Ambient Glow */}
    <rect width="200" height="400" fill="url(#cp_amber_bg)" />
    <circle cx="100" cy="180" r="140" fill="url(#cp_amber_glow)" />

    {/* Compass / Vault Markings */}
    <circle cx="100" cy="180" r="85" fill="none" stroke="#f59e0b" strokeWidth="0.8" strokeOpacity="0.16" strokeDasharray="4 6" />
    <circle cx="100" cy="180" r="62" fill="none" stroke="#fbbf24" strokeWidth="0.8" strokeOpacity="0.22" />

    {/* Geometric Faceted Prism */}
    <g className="placeholderArtCenter">
      {/* Outer Hexagon */}
      <polygon
        points="100,135 140,158 140,202 100,225 60,202 60,158"
        fill="#1e1509"
        fillOpacity="0.6"
        stroke="url(#cp_amber_gold)"
        strokeWidth="1.4"
      />
      {/* Inner Isometric Cubes */}
      <line x1="100" y1="180" x2="100" y2="225" stroke="#fbbf24" strokeWidth="1" strokeOpacity="0.75" />
      <line x1="100" y1="180" x2="140" y2="158" stroke="#fbbf24" strokeWidth="1" strokeOpacity="0.75" />
      <line x1="100" y1="180" x2="60" y2="158" stroke="#fbbf24" strokeWidth="1" strokeOpacity="0.75" />

      {/* Center Specular Sparkle */}
      <circle cx="100" cy="180" r="5" fill="#fde68a" />
      <circle cx="100" cy="180" r="10" fill="none" stroke="#fde68a" strokeWidth="0.8" strokeOpacity="0.5" />
    </g>

    {/* Floating Starburst Accents */}
    <polygon points="45,130 47,135 52,137 47,139 45,144 43,139 38,137 43,135" fill="#fbbf24" fillOpacity="0.6" />
    <polygon points="155,225 157,229 161,230 157,231 155,235 153,231 149,230 153,229" fill="#fbbf24" fillOpacity="0.6" />

    {/* Technical Watermark */}
    <text x="100" y="318" textAnchor="middle" fill="#fbbf24" fillOpacity="0.4" fontSize="8" letterSpacing="3" fontFamily="monospace">
      LIMITED VAULT
    </text>
    <text x="100" y="332" textAnchor="middle" fill="#ffffff" fillOpacity="0.22" fontSize="7" letterSpacing="2" fontFamily="monospace">
      EDITION // 001 OF 100
    </text>
  </svg>
);

const EmeraldArtwork = () => (
  <svg viewBox="0 0 200 400" preserveAspectRatio="xMidYMid slice" role="presentation">
    <defs>
      <linearGradient id="cp_emerald_bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#06120e" />
        <stop offset="50%" stopColor="#0d261e" />
        <stop offset="100%" stopColor="#05100c" />
      </linearGradient>
      <radialGradient id="cp_emerald_glow" cx="50%" cy="45%" r="48%">
        <stop offset="0%" stopColor="#10b981" stopOpacity="0.38" />
        <stop offset="60%" stopColor="#06b6d4" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#06120e" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="cp_emerald_stroke" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#6ee7b7" />
        <stop offset="100%" stopColor="#2dd4bf" />
      </linearGradient>
    </defs>

    {/* Background & Ambient Glow */}
    <rect width="200" height="400" fill="url(#cp_emerald_bg)" />
    <circle cx="100" cy="180" r="140" fill="url(#cp_emerald_glow)" />

    {/* Topographic Contour Waveform */}
    <path
      d="M 20 230 Q 60 210 100 225 T 180 220"
      fill="none"
      stroke="#10b981"
      strokeWidth="1"
      strokeOpacity="0.25"
    />
    <path
      d="M 15 250 Q 65 235 105 245 T 185 240"
      fill="none"
      stroke="#34d399"
      strokeWidth="0.8"
      strokeOpacity="0.18"
    />
    <path
      d="M 10 270 Q 70 255 110 265 T 190 260"
      fill="none"
      stroke="#059669"
      strokeWidth="0.8"
      strokeOpacity="0.14"
      strokeDasharray="3 4"
    />

    {/* Concentric Horizon Rings */}
    <circle cx="100" cy="180" r="76" fill="none" stroke="#10b981" strokeWidth="0.8" strokeOpacity="0.16" strokeDasharray="4 6" />

    {/* Futuristic Prism Arch */}
    <g className="placeholderArtCenter">
      <polygon
        points="100,140 136,196 64,196"
        fill="#0a1f18"
        fillOpacity="0.6"
        stroke="url(#cp_emerald_stroke)"
        strokeWidth="1.5"
      />
      <polygon
        points="100,154 124,192 76,192"
        fill="none"
        stroke="#6ee7b7"
        strokeWidth="0.8"
        strokeOpacity="0.4"
      />
      <circle cx="100" cy="180" r="5" fill="#6ee7b7" />
      <line x1="100" y1="130" x2="100" y2="140" stroke="#6ee7b7" strokeWidth="1.2" />
    </g>

    {/* Technical Watermark */}
    <text x="100" y="318" textAnchor="middle" fill="#34d399" fillOpacity="0.4" fontSize="8" letterSpacing="3" fontFamily="monospace">
      STUDIO EDITIONS
    </text>
    <text x="100" y="332" textAnchor="middle" fill="#ffffff" fillOpacity="0.22" fontSize="7" letterSpacing="2" fontFamily="monospace">
      WRHSE LABS // 2026
    </text>
  </svg>
);

const ARTWORK_MAP = {
  teal: TealArtwork,
  violet: VioletArtwork,
  amber: AmberArtwork,
  emerald: EmeraldArtwork,
};

const CardPlaceholder = ({ index = 0, category = "" }) => {
  const isEvents =
    typeof category === "string" && category.toLowerCase().includes("event");

  const list = isEvents ? EVENT_PRESETS : MERCH_PRESETS;
  const item = list[index % list.length];
  const Artwork = ARTWORK_MAP[item.theme] || TealArtwork;

  return (
    <div
      className={`card cardPlaceholder cardPlaceholder--${item.theme}`}
      style={{ "--card-glow": item.glow }}
      aria-label={`${item.title} - Coming soon`}
    >
      <div className="cardPlaceholderImage">
        {/* Floating pill badge */}
        <div className="cardPlaceholderBadge">
          <span className={`cardPlaceholderDot dot--${item.theme}`} />
          <span>{item.badge}</span>
        </div>

        {/* High-end vector artwork */}
        <Artwork />

        {/* Bottom overlay inside image container */}
        <div className="cardPlaceholderOverlay">
          <span className="cardPlaceholderTag">{item.tag}</span>
          <span className="cardPlaceholderCode">{item.code}</span>
        </div>

        {/* Silky light sheen on hover */}
        <div className="cardPlaceholderSheen" />
      </div>

      {/* Standard Card metadata structure */}
      <span className="storeLabel">{item.store}</span>
      <h2>{item.title}</h2>
      <div className="cardPlaceholderMeta">
        <span className="cardPlaceholderStatus">
          <svg
            className="cardPlaceholderSparkle"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M8 0l1.8 5.2L15 7l-5.2 1.8L8 14l-1.8-5.2L1 7l5.2-1.8z" />
          </svg>
          {item.status}
        </span>
        <span className="cardPlaceholderPill">SOON</span>
      </div>
    </div>
  );
};

export default CardPlaceholder;
