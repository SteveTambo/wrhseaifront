// Generates the four homepage area tiles (public/img/tile-<slug>-color.jpg):
// bright, original illustrations, one per area. Re-run after editing:
// `node scripts/generate-tile-art.mjs`.
// The tile shows about 464x359 with a label bar over the bottom quarter and
// crops with object-fit: cover, so every subject sits in the upper 70% and the
// middle of the canvas.
import path from "node:path";
import sharp from "sharp";

const W = 800;
const H = 620;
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

const gradient = (id, stops, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops
    .map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`)
    .join("")}</linearGradient>`;

const svg = (defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}</defs>${body}</svg>`;

const sparkle = (x, y, r, fill = "#fff") =>
  `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${fill}"/>`;

const dots = (seed, count, palette, area) => {
  const rnd = random(seed);
  return Array.from({ length: count }, () => {
    const x = area.x + rnd() * area.w;
    const y = area.y + rnd() * area.h;
    const r = 4 + rnd() * 9;
    const fill = palette[Math.floor(rnd() * palette.length)];
    return rnd() > 0.5
      ? `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(0)}" fill="${fill}" opacity="0.9"/>`
      : `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${(r * 1.8).toFixed(0)}" height="${(r * 0.8).toFixed(0)}" rx="2" fill="${fill}" opacity="0.9" transform="rotate(${Math.floor(rnd() * 180)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`;
  }).join("");
};

// Accessories: sunglasses, a gold chain, a watch and a gem ring.
const accessories = svg(
  gradient(
    "bg",
    [
      [0, "#ff3d81"],
      [0.55, "#ff7a45"],
      [1, "#ffc233"],
    ],
    1,
    1,
  ) +
    gradient("lens", [
      [0, "#2b1055"],
      [1, "#7597de"],
    ]) +
    gradient(
      "gold",
      [
        [0, "#fff3a8"],
        [0.5, "#ffc400"],
        [1, "#d98200"],
      ],
      1,
      1,
    ) +
    gradient(
      "gem",
      [
        [0, "#b8fff2"],
        [1, "#00b8d9"],
      ],
      1,
      1,
    ),
  `<rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="400" cy="230" r="250" fill="#fff" opacity="0.14"/>
  <circle cx="400" cy="230" r="170" fill="#fff" opacity="0.14"/>
  ${Array.from({ length: 15 }, (_, i) => {
    const t = (i / 14) * Math.PI;
    const x = 400 + Math.cos(Math.PI - t) * 180;
    const y = 70 + Math.sin(t) * 120;
    return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="13" fill="url(#gold)" stroke="#b36b00" stroke-width="2"/>`;
  }).join("")}
  <circle cx="400" cy="205" r="19" fill="url(#gem)" stroke="#fff" stroke-width="3"/>
  <g transform="translate(0 40)">
    <rect x="215" y="170" width="170" height="120" rx="52" fill="url(#lens)" stroke="#1b0f3b" stroke-width="12"/>
    <rect x="415" y="170" width="170" height="120" rx="52" fill="url(#lens)" stroke="#1b0f3b" stroke-width="12"/>
    <path d="M385 210Q400 192 415 210" fill="none" stroke="#1b0f3b" stroke-width="12" stroke-linecap="round"/>
    <path d="M215 200L160 180M585 200L640 180" stroke="#1b0f3b" stroke-width="12" stroke-linecap="round"/>
    <path d="M245 195Q270 180 300 190" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none" opacity="0.7"/>
    <path d="M445 195Q470 180 500 190" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none" opacity="0.7"/>
  </g>
  <g transform="translate(130 330)">
    <rect x="-18" y="-60" width="36" height="40" rx="8" fill="#1b0f3b"/>
    <rect x="-18" y="70" width="36" height="40" rx="8" fill="#1b0f3b"/>
    <circle cx="0" cy="25" r="58" fill="#fff" stroke="#1b0f3b" stroke-width="12"/>
    <circle cx="0" cy="25" r="46" fill="#ffe8f1"/>
    <path d="M0 25V-5M0 25L22 38" stroke="#1b0f3b" stroke-width="6" stroke-linecap="round"/>
    <circle cx="0" cy="25" r="5" fill="#ff3d81"/>
  </g>
  <g transform="translate(655 360)">
    <circle cx="0" cy="45" r="62" fill="none" stroke="url(#gold)" stroke-width="22"/>
    <path d="M-30 -22L0 -62L30 -22L0 4Z" fill="url(#gem)" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
    <path d="M-30 -22H30M0 -62L-10 -22L0 4L10 -22Z" stroke="#fff" stroke-width="3" fill="none" opacity="0.8"/>
  </g>
  ${sparkle(120, 90, 26)}${sparkle(690, 90, 20)}${sparkle(300, 50, 14)}${sparkle(540, 400, 18)}${sparkle(230, 410, 14)}`,
);

// Events: stage lights, a big ticket, confetti.
const events = svg(
  gradient("bg", [
    [0, "#1a0b4b"],
    [0.6, "#7b2ff7"],
    [1, "#f107a3"],
  ]) +
    gradient("beam", [
      [0, "#fff"],
      [1, "#fff"],
    ]) +
    gradient(
      "ticket",
      [
        [0, "#ffe259"],
        [1, "#ffa751"],
      ],
      1,
      1,
    ),
  `<rect width="${W}" height="${H}" fill="url(#bg)"/>
  <g opacity="0.22" fill="url(#beam)">
    <path d="M150 0L40 470L330 470Z"/><path d="M400 0L260 470L540 470Z"/><path d="M650 0L470 470L760 470Z"/>
  </g>
  <g>
    <circle cx="150" cy="30" r="26" fill="#ffe259"/><circle cx="400" cy="30" r="26" fill="#5ef2ff"/><circle cx="650" cy="30" r="26" fill="#ff7ad9"/>
    <rect x="0" y="0" width="${W}" height="10" fill="#10062e"/>
  </g>
  ${dots(7, 55, ["#ffe259", "#5ef2ff", "#ff7ad9", "#9dff72", "#fff"], { x: 20, y: 70, w: 760, h: 380 })}
  <g transform="rotate(-8 400 250)">
    <path d="M170 140H630V215a35 35 0 0 0 0 70V360H170V285a35 35 0 0 0 0-70Z" fill="url(#ticket)" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>
    <path d="M520 150V350" stroke="#a04d00" stroke-width="5" stroke-dasharray="14 12"/>
    <path d="M345 185l22 46 50 7-36 35 9 50-45-24-45 24 9-50-36-35 50-7Z" transform="translate(-4 -8)" fill="#7b2ff7" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>
    <rect x="545" y="190" width="58" height="12" rx="6" fill="#a04d00" opacity="0.6"/>
    <rect x="545" y="222" width="58" height="12" rx="6" fill="#a04d00" opacity="0.6"/>
    <rect x="545" y="254" width="40" height="12" rx="6" fill="#a04d00" opacity="0.6"/>
    <rect x="200" y="300" width="250" height="14" rx="7" fill="#a04d00" opacity="0.5"/>
  </g>
  ${sparkle(110, 150, 24)}${sparkle(700, 120, 28)}${sparkle(660, 400, 18)}${sparkle(140, 410, 16)}
  <path d="M0 470Q100 410 200 470T400 470T600 470T800 470V620H0Z" fill="#10062e" opacity="0.55"/>`,
);

// Fashion: a dress, a jacket on a hanger, a handbag.
const fashion = svg(
  gradient(
    "bg",
    [
      [0, "#00c9a7"],
      [0.55, "#7ee08c"],
      [1, "#ffe66d"],
    ],
    1,
    1,
  ) +
    gradient("dress", [
      [0, "#ff4d6d"],
      [1, "#c9184a"],
    ]) +
    gradient("jacket", [
      [0, "#4361ee"],
      [1, "#3a0ca3"],
    ]) +
    gradient(
      "bag",
      [
        [0, "#ffb703"],
        [1, "#fb5607"],
      ],
      1,
      1,
    ),
  `<rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="400" cy="250" r="230" fill="#fff" opacity="0.16"/>
  <g transform="translate(240 40)">
    <path d="M100 60C100 10 150 10 150 45" fill="none" stroke="#5b3b00" stroke-width="9" stroke-linecap="round"/>
    <path d="M30 120L100 78L170 120L220 200L190 220L172 196V400H28V196L10 220L-20 200Z" fill="url(#jacket)" stroke="#1b1464" stroke-width="6" stroke-linejoin="round"/>
    <path d="M100 78L100 400M100 78L72 150L100 168L128 150Z" stroke="#9fb0ff" stroke-width="5" fill="none"/>
    <circle cx="86" cy="230" r="6" fill="#ffe66d"/><circle cx="86" cy="280" r="6" fill="#ffe66d"/><circle cx="86" cy="330" r="6" fill="#ffe66d"/>
  </g>
  <g transform="translate(490 70)">
    <path d="M60 0L95 0L108 70L170 110L190 360H-10L10 110L70 70Z" fill="url(#dress)" stroke="#7a0f2e" stroke-width="6" stroke-linejoin="round"/>
    <path d="M10 125Q90 170 170 125" fill="none" stroke="#ffd1dc" stroke-width="7" stroke-linecap="round"/>
    <path d="M-10 360Q90 310 190 360" fill="none" stroke="#ffd1dc" stroke-width="6" opacity="0.8"/>
    <circle cx="90" cy="150" r="9" fill="#ffe66d"/>
  </g>
  <g transform="translate(95 240)">
    <path d="M30 40Q30 -30 100 -30Q170 -30 170 40" fill="none" stroke="#7a2e00" stroke-width="14" stroke-linecap="round"/>
    <rect x="0" y="40" width="200" height="150" rx="26" fill="url(#bag)" stroke="#7a2e00" stroke-width="6"/>
    <rect x="80" y="82" width="40" height="30" rx="8" fill="#fff3b0" stroke="#7a2e00" stroke-width="4"/>
  </g>
  ${sparkle(110, 110, 26)}${sparkle(700, 90, 22)}${sparkle(380, 55, 14)}${sparkle(700, 410, 16)}`,
);

// Merchandise: a tee, a mug and a cap, with a sticker badge.
const merchandise = svg(
  gradient(
    "bg",
    [
      [0, "#36d1dc"],
      [0.6, "#5b86e5"],
      [1, "#a855f7"],
    ],
    1,
    1,
  ) +
    gradient("tee", [
      [0, "#ffe259"],
      [1, "#ffa751"],
    ]) +
    gradient(
      "mug",
      [
        [0, "#ff5f6d"],
        [1, "#d90429"],
      ],
      1,
      0,
    ) +
    gradient("cap", [
      [0, "#7cff6b"],
      [1, "#00a86b"],
    ]),
  `<rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="400" cy="240" r="240" fill="#fff" opacity="0.13"/>
  <g transform="translate(250 60)">
    <path d="M110 0Q150 40 190 0L300 50L350 150L285 175L262 140V350H38V140L15 175L-50 150L0 50Z" fill="url(#tee)" stroke="#a04d00" stroke-width="7" stroke-linejoin="round" transform="translate(0 0)"/>
    <path d="M110 0Q150 40 190 0" fill="none" stroke="#a04d00" stroke-width="7"/>
    <path d="M150 140l20 42 46 6-34 32 8 46-40-22-40 22 8-46-34-32 46-6Z" transform="translate(0 6)" fill="#7b2ff7" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>
    <rect x="95" y="290" width="110" height="12" rx="6" fill="#a04d00" opacity="0.55"/>
  </g>
  <g transform="translate(70 250)">
    <path d="M10 0H150V130a50 50 0 0 1-50 50H60a50 50 0 0 1-50-50Z" fill="url(#mug)" stroke="#7a0019" stroke-width="7" stroke-linejoin="round"/>
    <path d="M150 30H178a28 28 0 0 1 0 90H146" fill="none" stroke="#7a0019" stroke-width="14"/>
    <ellipse cx="80" cy="0" rx="70" ry="12" fill="#7a0019"/>
    <path d="M80 60l12 24 26 4-19 18 5 26-24-13-24 13 5-26-19-18 26-4Z" transform="translate(0 6)" fill="#ffe259"/>
  </g>
  <g transform="translate(505 285) scale(0.85)">
    <path d="M10 110Q10 20 110 20Q210 20 210 110Z" fill="url(#cap)" stroke="#065f46" stroke-width="7" stroke-linejoin="round"/>
    <path d="M200 100Q290 100 280 130Q250 145 190 125Z" fill="#00a86b" stroke="#065f46" stroke-width="7" stroke-linejoin="round"/>
    <circle cx="110" cy="20" r="10" fill="#065f46"/>
    <rect x="75" y="62" width="70" height="14" rx="7" fill="#fff" opacity="0.85"/>
  </g>
  <g transform="translate(620 90) rotate(12)">
    <circle r="52" fill="#ff7ad9" stroke="#fff" stroke-width="7"/>
    <path d="M0 -26l8 17 18 3-13 12 3 18-16-9-16 9 3-18-13-12 18-3Z" fill="#fff"/>
  </g>
  ${sparkle(110, 120, 24)}${sparkle(400, 45, 16)}${sparkle(150, 430, 14)}${sparkle(700, 430, 18)}`,
);

const tiles = { accessories, events, fashion, merchandise };
for (const [slug, markup] of Object.entries(tiles)) {
  const file = path.join(OUT, `tile-${slug}-color.jpg`);
  await sharp(Buffer.from(markup))
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(file);
  console.log("wrote", file);
}
