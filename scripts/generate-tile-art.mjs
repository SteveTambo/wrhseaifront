// Generates the four homepage area tiles (public/img/tile-<slug>-soft.webp):
// restrained, modern illustrations: muted dusk palettes, soft light, matte and
// glass materials, a little film grain. Drawn on an 800x620 canvas and rendered
// at 2x so they stay sharp on high-density screens. Re-run after editing:
// `node scripts/generate-tile-art.mjs`.
// The tile shows about 464x359 with a label bar over the bottom 28% and crops
// with object-fit: cover, so every subject sits in the upper 70%, centred.
import path from "node:path";
import sharp from "sharp";

const W = 800;
const H = 620;
const SCALE = 2;
const OUT = path.join(process.cwd(), "public", "img");

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const linear = (id, stops, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops
    .map(
      ([o, c, a = 1]) =>
        `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`,
    )
    .join("")}</linearGradient>`;
const radial = (id, stops, attrs = "") =>
  `<radialGradient id="${id}" ${attrs}>${stops
    .map(
      ([o, c, a = 1]) =>
        `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`,
    )
    .join("")}</radialGradient>`;

// Shared filters: soft blurs, a drop shadow, and film grain.
const FILTERS = `
  <filter id="b3" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
  <filter id="b10" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="b30" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="30"/></filter>
  <filter id="drop" x="-30%" y="-30%" width="160%" height="170%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="11"/><feOffset dy="14" result="s"/>
    <feComponentTransfer><feFuncA type="linear" slope="0.38"/></feComponentTransfer>
    <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4"/>
    <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.55 0"/>
  </filter>`;
const VIGNETTE = radial(
  "vignette",
  [
    [0.55, "#000", 0],
    [1, "#000", 0.28],
  ],
  'cx="0.5" cy="0.45" r="0.8"',
);

const frame = (defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * SCALE}" height="${H * SCALE}"><defs>${FILTERS}${VIGNETTE}${defs}</defs>${body}<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.07"/><rect width="${W}" height="${H}" fill="url(#vignette)"/></svg>`;

const shadowEllipse = (cx, cy, rx, ry, o = 0.35) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" opacity="${o}" filter="url(#b10)"/>`;

// ---------------------------------------------------------------- accessories
const chainLinks = Array.from({ length: 23 }, (_, i) => {
  const u = (i / 22) * 2 - 1;
  const x = 400 + u * 205;
  const y = 52 + 120 * u * u;
  const slope = (240 * u) / 205;
  const angle = (Math.atan(slope) * 180) / Math.PI;
  const edge = i % 2 === 1;
  return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${edge ? 4.5 : 13}" ry="8" fill="none" stroke="url(#gold)" stroke-width="3.4" transform="rotate(${angle.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
}).join("");

const accessories = frame(
  linear(
    "bg",
    [
      [0, "#2c2140"],
      [0.55, "#7a4f6b"],
      [1, "#d9a98c"],
    ],
    0.35,
    1,
  ) +
    linear(
      "gold",
      [
        [0, "#f3deb0"],
        [0.45, "#c9a15a"],
        [1, "#8a6a33"],
      ],
      1,
      1,
    ) +
    linear(
      "lens",
      [
        [0, "#3a3646"],
        [1, "#161420"],
      ],
      0.4,
      1,
    ) +
    linear(
      "sheen",
      [
        [0, "#fff", 0.38],
        [0.5, "#fff", 0.05],
        [1, "#fff", 0],
      ],
      1,
      1,
    ) +
    linear("strap", [
      [0, "#4a3430"],
      [1, "#2a1c1a"],
    ]) +
    linear(
      "face",
      [
        [0, "#2a2733"],
        [1, "#12111a"],
      ],
      1,
      1,
    ) +
    linear(
      "gem",
      [
        [0, "#ffffff", 0.95],
        [1, "#bcd4ff", 0.75],
      ],
      1,
      1,
    ) +
    radial("glow", [
      [0, "#ffd9b8", 0.55],
      [1, "#ffd9b8", 0],
    ]),
  `<rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="400" cy="235" r="300" fill="url(#glow)"/>
  <g filter="url(#drop)">${chainLinks}</g>
  <g filter="url(#drop)">
    <path d="M257 240L196 222M543 240L604 222" stroke="url(#gold)" stroke-width="6" stroke-linecap="round" fill="none"/>
    <circle cx="318" cy="250" r="62" fill="url(#lens)" stroke="url(#gold)" stroke-width="6"/>
    <circle cx="482" cy="250" r="62" fill="url(#lens)" stroke="url(#gold)" stroke-width="6"/>
    <path d="M377 238Q400 218 423 238" stroke="url(#gold)" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M272 222A54 54 0 0 1 322 200" stroke="url(#sheen)" stroke-width="9" stroke-linecap="round" fill="none"/>
    <path d="M436 222A54 54 0 0 1 486 200" stroke="url(#sheen)" stroke-width="9" stroke-linecap="round" fill="none"/>
  </g>
  <g transform="translate(148 322)" filter="url(#drop)">
    <rect x="-17" y="-104" width="34" height="62" rx="9" fill="url(#strap)"/>
    <rect x="-17" y="42" width="34" height="62" rx="9" fill="url(#strap)"/>
    <circle r="54" fill="url(#gold)"/>
    <circle r="46" fill="url(#face)"/>
    ${Array.from({ length: 12 }, (_, i) => `<line x1="0" y1="-40" x2="0" y2="${i % 3 === 0 ? -31 : -35}" stroke="#d8c08a" stroke-width="${i % 3 === 0 ? 2.4 : 1.2}" transform="rotate(${i * 30})"/>`).join("")}
    <path d="M0 0V-26" stroke="#efe2c0" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M0 0L17 10" stroke="#efe2c0" stroke-width="2.6" stroke-linecap="round"/>
    <circle r="3.6" fill="#c9a15a"/>
    <path d="M-34 -22A40 40 0 0 1 0 -42" stroke="#fff" stroke-opacity="0.25" stroke-width="3" fill="none" stroke-linecap="round"/>
  </g>
  <g transform="translate(655 345)" filter="url(#drop)">
    <ellipse cx="0" cy="40" rx="50" ry="56" fill="none" stroke="url(#gold)" stroke-width="13"/>
    <path d="M-30 -16L-18 -42H18L30 -16L0 14Z" fill="url(#gem)"/>
    <path d="M-30 -16H30M-18 -42L-8 -16L0 14M18 -42L8 -16L0 14M-8 -16H8" stroke="#fff" stroke-opacity="0.7" stroke-width="1.5" fill="none"/>
  </g>`,
);

// --------------------------------------------------------------------- events
const rnd = random(11);
const bokeh = Array.from({ length: 26 }, () => {
  const r = 5 + rnd() * 18;
  const fill = ["#ff9ec7", "#8fd3ff", "#ffd48a", "#c9a8ff"][
    Math.floor(rnd() * 4)
  ];
  return `<circle cx="${(30 + rnd() * 740).toFixed(0)}" cy="${(70 + rnd() * 340).toFixed(0)}" r="${r.toFixed(0)}" fill="${fill}" opacity="${(0.12 + rnd() * 0.3).toFixed(2)}" filter="url(#b3)"/>`;
}).join("");

const events = frame(
  linear("bg", [
    [0, "#0d0d24"],
    [0.55, "#2b2260"],
    [1, "#6a2f7a"],
  ]) +
    linear("beam", [
      [0, "#cdb8ff", 0.55],
      [1, "#cdb8ff", 0],
    ]) +
    linear(
      "glass",
      [
        [0, "#ffffff", 0.3],
        [1, "#ffffff", 0.07],
      ],
      1,
      1,
    ) +
    linear(
      "edge",
      [
        [0, "#ffffff", 0.7],
        [1, "#ffffff", 0.1],
      ],
      1,
      1,
    ) +
    radial("glow", [
      [0, "#d46bd0", 0.65],
      [1, "#d46bd0", 0],
    ]),
  `<rect width="${W}" height="${H}" fill="url(#bg)"/>
  <g filter="url(#b10)">
    <path d="M200 0L70 470H330Z" fill="url(#beam)" opacity="0.7"/>
    <path d="M400 0L260 470H540Z" fill="url(#beam)" opacity="0.55"/>
    <path d="M600 0L470 470H730Z" fill="url(#beam)" opacity="0.7"/>
  </g>
  <ellipse cx="400" cy="270" rx="330" ry="170" fill="url(#glow)" filter="url(#b30)"/>
  ${bokeh}
  <g transform="translate(400 250) scale(1.18) rotate(-6) translate(-400 -250)" filter="url(#drop)">
    <path d="M190 140H610V215a32 32 0 0 0 0 70V360H190V285a32 32 0 0 0 0-70Z" fill="url(#glass)" stroke="url(#edge)" stroke-width="2"/>
    <path d="M500 150V350" stroke="#fff" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="3 9" stroke-linecap="round"/>
    <path d="M330 178l17 36 39 5-29 27 8 39-35-19-35 19 8-39-29-27 39-5Z" transform="translate(0 4)" fill="none" stroke="#fff" stroke-opacity="0.85" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="215" y="312" width="210" height="9" rx="4.5" fill="#fff" opacity="0.4"/>
    <rect x="525" y="190" width="56" height="9" rx="4.5" fill="#fff" opacity="0.45"/>
    <rect x="525" y="216" width="56" height="9" rx="4.5" fill="#fff" opacity="0.3"/>
    <rect x="525" y="242" width="36" height="9" rx="4.5" fill="#fff" opacity="0.3"/>
  </g>
  <path d="M0 462Q130 418 260 462T520 462T800 440V620H0Z" fill="#0a0a1c" opacity="0.6"/>`,
);

// -------------------------------------------------------------------- fashion
const fashion = frame(
  linear(
    "bg",
    [
      [0, "#1f3a3d"],
      [0.55, "#5d8a80"],
      [1, "#d8cdb6"],
    ],
    0.3,
    1,
  ) +
    linear("arch", [
      [0, "#f5ead2", 0.34],
      [1, "#f5ead2", 0.08],
    ]) +
    linear(
      "coat",
      [
        [0, "#d1ab7a"],
        [1, "#8f6b43"],
      ],
      0.3,
      1,
    ) +
    linear(
      "dress",
      [
        [0, "#c8684f"],
        [1, "#82352a"],
      ],
      0.2,
      1,
    ) +
    linear(
      "bag",
      [
        [0, "#ece0c8"],
        [1, "#b79d77"],
      ],
      1,
      1,
    ) +
    linear(
      "fold",
      [
        [0, "#000", 0.28],
        [1, "#000", 0],
      ],
      1,
      0,
    ) +
    radial("glow", [
      [0, "#fff3d6", 0.5],
      [1, "#fff3d6", 0],
    ]),
  `<rect width="${W}" height="${H}" fill="url(#bg)"/>
  <path d="M170 470V210a230 230 0 0 1 460 0V470Z" fill="url(#arch)"/>
  <circle cx="400" cy="210" r="260" fill="url(#glow)" filter="url(#b30)"/>
  <g transform="translate(228 36)" filter="url(#drop)">
    <path d="M110 70C110 18 158 22 158 52" fill="none" stroke="#e8dcc0" stroke-width="5" stroke-linecap="round"/>
    <path d="M24 130L134 72L244 130" fill="none" stroke="#e8dcc0" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M52 134L134 100L216 134L262 214L232 232L214 208V396H54V208L36 232L6 214Z" fill="url(#coat)"/>
    <path d="M134 100L96 190L134 400M134 100L172 190L134 400" fill="none" stroke="#000" stroke-opacity="0.28" stroke-width="2"/>
    <path d="M54 396V208M214 396V208" stroke="url(#fold)" stroke-width="22" opacity="0.5"/>
    <circle cx="124" cy="250" r="4" fill="#5b3f22"/><circle cx="124" cy="302" r="4" fill="#5b3f22"/><circle cx="124" cy="354" r="4" fill="#5b3f22"/>
  </g>
  <g transform="translate(498 62)" filter="url(#drop)">
    <path d="M52 40L72 0M118 40L98 0" stroke="#e8dcc0" stroke-width="4" stroke-linecap="round"/>
    <path d="M52 40Q85 62 118 40L132 120L186 372Q96 400 -14 372L38 120Z" fill="url(#dress)"/>
    <path d="M38 120Q85 142 132 120" stroke="#fff" stroke-opacity="0.22" stroke-width="2.5" fill="none"/>
    <path d="M60 150L20 372M110 150L150 372" stroke="#000" stroke-opacity="0.18" stroke-width="12" fill="none" filter="url(#b3)"/>
  </g>
  <g transform="translate(98 252)" filter="url(#drop)">
    <path d="M44 44Q44 -22 100 -22Q156 -22 156 44" fill="none" stroke="#6a5237" stroke-width="7" stroke-linecap="round"/>
    <path d="M6 54H194L178 190H22Z" fill="url(#bag)"/>
    <path d="M6 54H194" stroke="#fff" stroke-opacity="0.5" stroke-width="2"/>
    <rect x="86" y="76" width="28" height="20" rx="5" fill="none" stroke="#7a6038" stroke-width="3"/>
  </g>`,
);

// --------------------------------------------------------------- merchandise
const merchandise = frame(
  linear(
    "bg",
    [
      [0, "#1c2a44"],
      [0.6, "#4a6fa5"],
      [1, "#c3d0e6"],
    ],
    0.3,
    1,
  ) +
    linear(
      "tee",
      [
        [0, "#f6efe4"],
        [1, "#cfc4b2"],
      ],
      0.3,
      1,
    ) +
    linear(
      "mug",
      [
        [0, "#d98b6c"],
        [1, "#8f4a36"],
      ],
      1,
      0,
    ) +
    linear("cap", [
      [0, "#2b3d63"],
      [1, "#161f38"],
    ]) +
    linear(
      "shade",
      [
        [0, "#000", 0.22],
        [1, "#000", 0],
      ],
      1,
      0,
    ) +
    radial("glow", [
      [0, "#e6efff", 0.5],
      [1, "#e6efff", 0],
    ]),
  `<rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="400" cy="230" r="280" fill="url(#glow)" filter="url(#b30)"/>
  <g transform="translate(250 54)" filter="url(#drop)">
    <path d="M104 6Q150 44 196 6L300 52L346 148L284 172L262 140V354H38V140L16 172L-46 148L0 52Z" fill="url(#tee)"/>
    <path d="M104 6Q150 44 196 6" fill="none" stroke="#000" stroke-opacity="0.2" stroke-width="3"/>
    <path d="M38 140V354M262 140V354" stroke="url(#shade)" stroke-width="30" opacity="0.7"/>
    <path d="M130 120Q150 150 170 120M80 200Q110 232 90 296M230 200Q196 236 214 300" stroke="#000" stroke-opacity="0.08" stroke-width="10" fill="none" filter="url(#b3)"/>
    <path d="M150 128l15 31 34 4-25 24 6 34-30-17-30 17 6-34-25-24 34-4Z" fill="none" stroke="#4a6fa5" stroke-width="3" stroke-linejoin="round" transform="translate(0 10)"/>
  </g>
  ${shadowEllipse(165, 424, 90, 14, 0.4)}
  <g transform="translate(78 266)" filter="url(#drop)">
    <path d="M10 0H150V124a48 48 0 0 1-48 48H58a48 48 0 0 1-48-48Z" fill="url(#mug)"/>
    <path d="M150 30H176a26 26 0 0 1 0 84H146" fill="none" stroke="#a65f46" stroke-width="13" stroke-linecap="round"/>
    <ellipse cx="80" cy="0" rx="70" ry="11" fill="#5d2d20"/>
    <ellipse cx="80" cy="-1" rx="62" ry="8" fill="#2a1410"/>
    <path d="M28 20V132" stroke="#fff" stroke-opacity="0.22" stroke-width="6" stroke-linecap="round"/>
    <path d="M80 62l11 22 24 3-17 16 4 23-22-12-22 12 4-23-17-16 24-3Z" fill="none" stroke="#f6efe4" stroke-opacity="0.8" stroke-width="2.4" stroke-linejoin="round"/>
  </g>
  ${shadowEllipse(655, 420, 108, 14, 0.4)}
  <g transform="translate(512 276) scale(0.88)" filter="url(#drop)">
    <path d="M10 110Q10 18 112 18Q214 18 214 110Z" fill="url(#cap)"/>
    <path d="M206 100Q300 98 292 128Q262 144 196 124Z" fill="#101830"/>
    <path d="M70 100Q112 80 154 100" stroke="#fff" stroke-opacity="0.12" stroke-width="3" fill="none"/>
    <circle cx="112" cy="20" r="8" fill="#101830"/>
    <path d="M62 60Q112 40 162 60" stroke="#fff" stroke-opacity="0.1" stroke-width="6" fill="none" stroke-linecap="round"/>
  </g>`,
);

const tiles = { accessories, events, fashion, merchandise };
for (const [slug, markup] of Object.entries(tiles)) {
  const file = path.join(OUT, `tile-${slug}-soft.webp`);
  await sharp(Buffer.from(markup))
    .webp({ quality: 82, effort: 5 })
    .toFile(file);
  console.log("wrote", file);
}
