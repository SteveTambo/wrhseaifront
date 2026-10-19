// Generates the original illustrations the demo stores use (public/img/demo).
// Everything here is drawn from scratch: space-saga themed posters and
// merchandise inspired by the genre, not by any studio's titles, logos or
// characters. Re-run after editing: `node scripts/generate-demo-art.mjs`.
// The names in this file are the contract with wrhseapi's lib/demoCatalog.ts,
// which refers to the files as /img/demo/<name>.svg.
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "public", "img", "demo");

// Product cards crop every image to a 1:2 portrait with object-fit: cover, so
// only the central 75% of a 2:3 canvas (450 of 600 units) is always visible.
// Titles, labels and the main subject stay inside that safe width.
const SAFE_WIDTH = 450;

const esc = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

// Small deterministic generator, so a re-run produces identical files.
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

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">${body}</svg>\n`;

const gradient = (id, stops, { x1 = 0, y1 = 0, x2 = 0, y2 = 1 } = {}) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops
    .map(
      ([o, c, a = 1]) =>
        `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`,
    )
    .join("")}</linearGradient>`;

const radial = (id, stops) =>
  `<radialGradient id="${id}">${stops
    .map(
      ([o, c, a = 1]) =>
        `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`,
    )
    .join("")}</radialGradient>`;

function stars(seed, count, w, h, { max = 2.2, from = 0 } = {}) {
  const r = random(seed);
  let out = "";
  for (let i = 0; i < count; i += 1) {
    const x = (r() * w).toFixed(1);
    const y = (from + r() * (h - from)).toFixed(1);
    const s = (0.5 + r() * max).toFixed(2);
    const o = (0.35 + r() * 0.65).toFixed(2);
    out += `<circle cx="${x}" cy="${y}" r="${s}" fill="#fff" opacity="${o}"/>`;
  }
  return out;
}

function lines(text, max) {
  const words = text.split(" ");
  const rows = [];
  let row = "";
  for (const word of words) {
    if ((row + " " + word).trim().length > max && row) {
      rows.push(row);
      row = word;
    } else row = (row + " " + word).trim();
  }
  if (row) rows.push(row);
  return rows;
}

const files = {};
const add = (name, content) => {
  files[name] = content;
};

// ------------------------------------------------------------ movie posters
function poster({
  name,
  title,
  tagline,
  bg,
  accent,
  motif,
  seed,
  starCount = 110,
  kicker = "A WRHSE DEMO FEATURE",
  footer = "NOW SHOWING",
}) {
  const W = 600;
  const H = 900;
  const rows = lines(title.toUpperCase(), 11);
  // Size the title to its longest line (about 0.68em per letter plus the
  // letter-spacing) so no poster runs off its edges.
  const longest = Math.max(...rows.map((row) => row.length));
  const size = Math.min(
    rows.length > 2 ? 46 : 56,
    Math.floor((400 / longest - 5) / 0.68),
  );
  const titleY = 700 - (rows.length - 1) * (size + 6);
  const text = rows
    .map(
      (row, i) =>
        `<text x="300" y="${titleY + i * (size + 8)}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${size}" letter-spacing="5" fill="#fff">${esc(row)}</text>`,
    )
    .join("");
  add(
    name,
    svg(
      W,
      H,
      `<defs>${gradient("bg", [
        [0, bg[0]],
        [1, bg[1]],
      ])}${gradient("fade", [
        [0, "#000", 0],
        [1, "#000", 0.82],
      ])}${radial("glow", [
        [0, accent, 0.9],
        [1, accent, 0],
      ])}</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
${starCount ? stars(seed, starCount, W, 620) : ""}
${motif({ W, H, accent })}
<rect y="420" width="${W}" height="480" fill="url(#fade)"/>
<text x="300" y="${titleY - size - 28}" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" letter-spacing="6" fill="${accent}">${esc(kicker)}</text>
${text}
${lines(tagline.toUpperCase(), 24)
  .map(
    (row, i) =>
      `<text x="300" y="${titleY + rows.length * (size + 8) + 6 + i * 26}" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" letter-spacing="2" fill="#fff" opacity="0.85">${esc(row)}</text>`,
  )
  .join("")}
<rect x="${300 - SAFE_WIDTH / 2 + 20}" y="842" width="${SAFE_WIDTH - 40}" height="2" fill="${accent}" opacity="0.7"/>
<text x="300" y="876" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" letter-spacing="5" fill="#fff" opacity="0.7">${esc(footer)}</text>`,
    ),
  );
}

const fighter = (x, y, s, fill) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}"><path d="M0-60 14-20 70 30 70 44 22 30 12 60 0 52-12 60-22 30-70 44-70 30-14-20Z"/><rect x="-5" y="-30" width="10" height="46" fill="#000" opacity="0.35"/></g>`;

poster({
  name: "poster-galaxy-wars",
  title: "Galaxy Wars Rebel Dawn",
  tagline: "The rebellion rises at first light",
  bg: ["#0a0e2a", "#3a1d6e"],
  accent: "#ffb347",
  seed: 11,
  motif: ({ accent }) => `
<circle cx="450" cy="150" r="46" fill="${accent}"/><circle cx="450" cy="150" r="90" fill="url(#glow)" opacity="0.7"/>
<circle cx="520" cy="230" r="22" fill="#ff6b6b"/>
<circle cx="300" cy="520" r="230" fill="#1b2a6b"/><circle cx="300" cy="520" r="230" fill="url(#glow)" opacity="0.25"/>
<ellipse cx="300" cy="520" rx="330" ry="46" fill="none" stroke="${accent}" stroke-width="5" opacity="0.8" transform="rotate(-14 300 520)"/>
${fighter(210, 330, 1.1, "#e8ecff")}${fighter(380, 270, 0.7, "#cfd6ff")}`,
});

poster({
  name: "poster-starfighter-rising",
  title: "Starfighter Rising",
  tagline: "One pilot. One chance. No way back",
  bg: ["#04121f", "#0b4a6f"],
  accent: "#4de1ff",
  seed: 23,
  motif: ({ accent }) => `
<circle cx="300" cy="300" r="260" fill="url(#glow)" opacity="0.35"/>
${Array.from({ length: 14 }, (_, i) => `<line x1="${300 + (i - 7) * 46}" y1="40" x2="${300 + (i - 7) * 14}" y2="300" stroke="${accent}" stroke-width="2" opacity="0.35"/>`).join("")}
${fighter(300, 330, 2.4, "#dff6ff")}
<circle cx="238" cy="480" r="18" fill="${accent}"/><circle cx="362" cy="480" r="18" fill="${accent}"/>
<circle cx="238" cy="480" r="46" fill="url(#glow)"/><circle cx="362" cy="480" r="46" fill="url(#glow)"/>`,
});

poster({
  name: "poster-voyage-aurora",
  title: "Voyage of the Aurora",
  tagline: "Beyond the last light",
  bg: ["#07121a", "#12325a"],
  accent: "#7dffb2",
  seed: 37,
  motif: ({ accent }) => `
<path d="M-20 250C120 120 250 330 400 200S560 150 640 250V330C520 250 420 400 280 300S80 200-20 330Z" fill="${accent}" opacity="0.28"/>
<path d="M-20 320C140 200 260 420 410 280S560 240 640 330V400C520 330 430 470 290 380S80 300-20 410Z" fill="#b388ff" opacity="0.25"/>
<path d="M0 560C150 500 300 520 600 470V900H0Z" fill="#0a1a2a"/>
<g transform="translate(300 480)" fill="#e8f1ff"><path d="M-70 0 70 0 40 -26-40 -26Z"/><rect x="-6" y="-70" width="12" height="46"/><path d="M-6 -70 60 -40-6 -40Z" opacity="0.9"/></g>
<circle cx="480" cy="140" r="34" fill="#fffbe8" opacity="0.95"/>`,
});

poster({
  name: "poster-cosmic-crusade",
  title: "Cosmic Crusade",
  tagline: "Every legend starts with a spark",
  bg: ["#1a0828", "#5a1030"],
  accent: "#ff8a3d",
  seed: 41,
  motif: ({ accent }) => `
<circle cx="300" cy="300" r="190" fill="none" stroke="${accent}" stroke-width="3" opacity="0.55"/>
<circle cx="300" cy="300" r="130" fill="none" stroke="${accent}" stroke-width="2" opacity="0.4"/>
<rect x="288" y="90" width="24" height="330" rx="12" fill="#fff"/><rect x="292" y="90" width="16" height="330" rx="8" fill="${accent}"/>
<rect x="288" y="90" width="24" height="330" rx="12" fill="url(#glow)" opacity="0.7"/>
<rect x="250" y="410" width="100" height="22" rx="6" fill="#2a2a3a"/><rect x="280" y="430" width="40" height="90" rx="8" fill="#3a3a52"/>
<path d="M60 160C160 110 240 140 300 200" fill="none" stroke="#fff" stroke-width="4" opacity="0.7"/><circle cx="60" cy="160" r="9" fill="#fff"/>`,
});

poster({
  name: "poster-midnight-reel",
  title: "Midnight Reel",
  tagline: "The late show never ends",
  bg: ["#0b0713", "#3a1780"],
  accent: "#a67bff",
  seed: 53,
  motif: ({ accent }) => `
<circle cx="300" cy="290" r="150" fill="${accent}" opacity="0.85"/><circle cx="300" cy="290" r="150" fill="url(#glow)"/>
<circle cx="300" cy="290" r="118" fill="none" stroke="#0b0713" stroke-width="6"/>
${[0, 60, 120, 180, 240, 300].map((a) => `<circle cx="${300 + 70 * Math.cos((a * Math.PI) / 180)}" cy="${290 + 70 * Math.sin((a * Math.PI) / 180)}" r="26" fill="#0b0713"/>`).join("")}
<circle cx="300" cy="290" r="26" fill="#0b0713" stroke="#fff" stroke-width="5"/>
<rect x="0" y="470" width="600" height="60" fill="#0b0713" opacity="0.85"/>${Array.from({ length: 12 }, (_, i) => `<rect x="${14 + i * 50}" y="484" width="26" height="32" rx="4" fill="${accent}" opacity="0.7"/>`).join("")}`,
});

// ------------------------------------------------------------ event posters
// Original posters for the demo events. Red, black and warm colours, to sit
// beside the red-and-black event tickets. No stars; each has its own motif.
const eventPoster = (o) =>
  poster({
    starCount: 0,
    kicker: "A WRHSE DEMO EVENT",
    footer: "TICKETS ON WRHSE",
    ...o,
  });

const note = (x, y, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff"><ellipse cx="0" cy="40" rx="20" ry="14" transform="rotate(-20 0 40)"/><rect x="14" y="-48" width="7" height="86"/><path d="M14 -48C40 -40 52 -24 48 -4C40 -22 28 -26 14 -26Z"/></g>`;

eventPoster({
  name: "event-afrobeats-night",
  title: "Afrobeats Rooftop Night",
  tagline: "Sunset, skyline and a dancefloor",
  bg: ["#1a0408", "#7a1a14"],
  accent: "#ffb23d",
  seed: 101,
  motif: ({ accent }) => `
<circle cx="300" cy="230" r="130" fill="${accent}"/>
${[262, 284, 306, 328, 350].map((y, i) => `<rect x="160" y="${y}" width="280" height="${4 + i * 2}" fill="#2a0608" opacity="0.85"/>`).join("")}
<path d="M60 430V330H110V290H150V360H200V250H255V330H300V300H360V270H410V350H460V310H520V430Z" fill="#12040a"/>
${note(130, 150, 0.9)}${note(470, 120, 0.75)}`,
});

eventPoster({
  name: "event-sunset-jazz",
  title: "Sunset Jazz Sessions",
  tagline: "Live trio on the lawn",
  bg: ["#0a1224", "#6a2a3a"],
  accent: "#ffd58a",
  seed: 103,
  motif: ({ accent }) => `
<circle cx="300" cy="220" r="105" fill="${accent}"/><circle cx="300" cy="220" r="150" fill="url(#glow)" opacity="0.5"/>
<path d="M0 330C100 300 200 360 300 330S500 300 600 340V430H0Z" fill="#14305a"/><path d="M0 370C120 340 220 400 320 370S520 345 600 380V430H0Z" fill="#0d2243"/>
<g transform="translate(300 250)" stroke="#2a1018" stroke-width="10" fill="none" stroke-linecap="round"><path d="M-10 -90C-10 -30 -50 -10 -50 30S-10 60 0 40"/><path d="M-10 -90 30 -100"/></g>
${note(110, 130, 0.8)}${note(500, 170, 0.7)}`,
});

eventPoster({
  name: "event-amapiano-pool",
  title: "Amapiano Pool Party",
  tagline: "Deep house, cold drinks, warm night",
  bg: ["#04202b", "#0c6a7a"],
  accent: "#ff5cb8",
  seed: 107,
  motif: ({ accent }) => `
<circle cx="300" cy="190" r="95" fill="#e8f6ff"/>${Array.from({ length: 6 }, (_, i) => `<path d="M${205 + i * 38} 100V280" stroke="#6aa7c0" stroke-width="3" opacity="0.8"/>`).join("")}${Array.from({ length: 5 }, (_, i) => `<path d="M210 ${130 + i * 34}H390" stroke="#6aa7c0" stroke-width="3" opacity="0.8"/>`).join("")}
<path d="M300 90V40" stroke="#e8f6ff" stroke-width="6"/><circle cx="170" cy="120" r="9" fill="${accent}"/><circle cx="440" cy="250" r="12" fill="${accent}"/><circle cx="430" cy="110" r="7" fill="#fff"/>
<path d="M0 350C80 320 160 380 240 350S400 320 480 350 560 360 600 340V430H0Z" fill="#12a3c0" opacity="0.8"/><path d="M0 385C90 358 170 410 250 385S410 358 490 385 560 392 600 375V430H0Z" fill="#0b7a96"/>`,
});

eventPoster({
  name: "event-listening-party",
  title: "Midnight Echoes Listening Party",
  tagline: "One room. One door. Press play",
  bg: ["#0a0a12", "#3a1020"],
  accent: "#ff4d4d",
  seed: 109,
  motif: ({ accent }) => `
<circle cx="300" cy="250" r="140" fill="#101018" stroke="#2a2a38" stroke-width="4"/>
${[120, 100, 80, 60].map((r) => `<circle cx="300" cy="250" r="${r}" fill="none" stroke="#2c2c3c" stroke-width="2"/>`).join("")}
<circle cx="300" cy="250" r="44" fill="${accent}"/><circle cx="300" cy="250" r="8" fill="#101018"/>
<path d="M130 250C130 90 470 90 470 250" fill="none" stroke="#e6e6ee" stroke-width="18" stroke-linecap="round"/><rect x="110" y="235" width="36" height="76" rx="16" fill="#e6e6ee"/><rect x="454" y="235" width="36" height="76" rx="16" fill="#e6e6ee"/>`,
});

eventPoster({
  name: "event-vinyl-sunday",
  title: "Vinyl & Chill Sunday",
  tagline: "Records, coffee and slow afternoons",
  bg: ["#241008", "#8a4a24"],
  accent: "#f2c27a",
  seed: 113,
  motif: ({ accent }) => `
<rect x="150" y="90" width="260" height="260" rx="10" fill="#f2e2c4" stroke="#5a3a1c" stroke-width="5"/><circle cx="280" cy="220" r="70" fill="${accent}"/><text x="280" y="228" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="22" fill="#5a3a1c" letter-spacing="3">VINYL</text>
<circle cx="360" cy="260" r="120" fill="#16100c" stroke="#3a2a1c" stroke-width="4"/>${[100, 80, 60].map((r) => `<circle cx="360" cy="260" r="${r}" fill="none" stroke="#2c2018" stroke-width="2"/>`).join("")}<circle cx="360" cy="260" r="34" fill="${accent}"/><circle cx="360" cy="260" r="7" fill="#16100c"/>`,
});

eventPoster({
  name: "event-builders-night",
  title: "Nairobi Builders Night",
  tagline: "Web3 meetup: demos, talks and pizza",
  bg: ["#0a1020", "#2a1a5a"],
  accent: "#7dffb2",
  seed: 127,
  motif: ({ accent }) => `
${[
  [300, 150],
  [380, 196],
  [380, 288],
  [300, 334],
  [220, 288],
  [220, 196],
]
  .map(
    ([x, y]) =>
      `<polygon points="${[0, 60, 120, 180, 240, 300].map((a) => `${x + 44 * Math.cos((a * Math.PI) / 180)},${y + 44 * Math.sin((a * Math.PI) / 180)}`).join(" ")}" fill="#121a3a" stroke="${accent}" stroke-width="3"/>`,
  )
  .join("")}
<path d="M300 194V290M256 218L344 266M344 218L256 266" stroke="${accent}" stroke-width="2" opacity="0.5"/>
<polygon points="${[0, 60, 120, 180, 240, 300].map((a) => `${300 + 60 * Math.cos((a * Math.PI) / 180)},${242 + 60 * Math.sin((a * Math.PI) / 180)}`).join(" ")}" fill="${accent}"/>
<path d="M276 226 252 242 276 258M324 226 348 242 324 258M310 220 290 264" fill="none" stroke="#0a1020" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
});

eventPoster({
  name: "event-comedy-night",
  title: "Open Mic Comedy Night",
  tagline: "Five minutes each. No mercy",
  bg: ["#1a0610", "#5a1230"],
  accent: "#ffd34d",
  seed: 131,
  motif: ({ accent }) => `
<rect x="40" y="0" width="90" height="430" fill="#7a1020" opacity="0.9"/><rect x="470" y="0" width="90" height="430" fill="#7a1020" opacity="0.9"/>${[70, 100].map((x) => `<rect x="${x}" y="0" width="6" height="430" fill="#4a0a14" opacity="0.7"/>`).join("")}${[500, 530].map((x) => `<rect x="${x}" y="0" width="6" height="430" fill="#4a0a14" opacity="0.7"/>`).join("")}
<path d="M300 0 160 430H440Z" fill="${accent}" opacity="0.18"/>
<circle cx="300" cy="170" r="42" fill="#d8d8e0" stroke="#2a2a38" stroke-width="5"/><rect x="292" y="212" width="16" height="130" fill="#2a2a38"/><rect x="250" y="340" width="100" height="14" rx="7" fill="#2a2a38"/>${Array.from({ length: 6 }, (_, i) => `<path d="M${262 + i * 15} 138V200" stroke="#8a8a98" stroke-width="2"/>`).join("")}`,
});

eventPoster({
  name: "event-street-food-festival",
  title: "Street Food & Art Festival",
  tagline: "Forty stalls. One long weekend",
  bg: ["#2a0e04", "#b8451a"],
  accent: "#ffe08a",
  seed: 137,
  motif: ({ accent }) => `
<path d="M60 80C200 150 400 150 540 80" fill="none" stroke="#fff" stroke-width="3"/>${Array.from(
    { length: 9 },
    (_, i) => {
      const x = 90 + i * 52;
      const y = 96 + Math.sin((i / 8) * Math.PI) * 38;
      return `<polygon points="${x - 18},${y} ${x + 18},${y} ${x},${y + 40}" fill="${["#ffe08a", "#ff5c5c", "#7dffb2", "#7ad7ff", "#ff9bd0"][i % 5]}"/>`;
    },
  ).join("")}
<g transform="rotate(-35 300 270)"><rect x="296" y="120" width="8" height="300" rx="4" fill="#e8d8b8"/>${[160, 220, 280].map((y, i) => `<circle cx="300" cy="${y}" r="26" fill="${["#c0392b", "#f1c40f", "#27ae60"][i]}" stroke="#4a2a14" stroke-width="3"/>`).join("")}</g>
<circle cx="150" cy="330" r="38" fill="#ff9bd0"/><circle cx="460" cy="320" r="30" fill="#7ad7ff"/><circle cx="420" cy="230" r="18" fill="${accent}"/>`,
});

eventPoster({
  name: "event-sip-and-paint",
  title: "Sip & Paint Evening",
  tagline: "Wine, brushes and a blank canvas",
  bg: ["#1a0c20", "#6a2a5a"],
  accent: "#ffb3d9",
  seed: 139,
  motif: ({ accent }) => `
<path d="M220 110H340L332 250C330 290 312 306 280 306S230 290 228 250Z" fill="#8a1c3a" opacity="0.92" stroke="#fff" stroke-width="5"/><path d="M226 180H334L332 250C330 290 312 306 280 306S230 290 228 250Z" fill="#c2284f"/><rect x="274" y="306" width="12" height="70" fill="#fff"/><ellipse cx="280" cy="380" rx="56" ry="10" fill="#fff"/>
<ellipse cx="440" cy="290" rx="86" ry="64" fill="#e8c88a" stroke="#6a4a1a" stroke-width="5"/><circle cx="410" cy="266" r="16" fill="#e84a4a"/><circle cx="452" cy="256" r="16" fill="#3a8ae8"/><circle cx="478" cy="298" r="14" fill="#f2d03a"/><circle cx="426" cy="320" r="13" fill="#3ac27a"/><ellipse cx="392" cy="304" rx="11" ry="9" fill="#6a4a1a"/>
<path d="M120 380 250 120" stroke="${accent}" stroke-width="9" stroke-linecap="round"/><path d="M250 120 262 96 282 116Z" fill="#e84a4a"/>`,
});

// ---------------------------------------------------------- product scenes
// A 600x600 scene centred on a 600x900 canvas, so the card's crop keeps it.
const SCENE = (body, [c1, c2] = ["#f4f1ff", "#ddd5ff"]) =>
  svg(
    600,
    900,
    `<defs>${gradient("bg", [
      [0, c1],
      [1, c2],
    ])}</defs><rect width="600" height="900" fill="url(#bg)"/><g transform="translate(0 150)"><ellipse cx="300" cy="520" rx="170" ry="26" fill="#000" opacity="0.14"/>${body}</g>`,
  );

// Merchandise (space-saga inspired, original)
add(
  "merch-galaxy-tee",
  SCENE(
    `<path d="M170 130 240 100C260 130 340 130 360 100L430 130 520 200 465 270 420 240V470H180V240L135 270 80 200Z" fill="#14122b" stroke="#6c3ce9" stroke-width="5" stroke-linejoin="round"/>
<circle cx="300" cy="280" r="70" fill="#3a1780"/><ellipse cx="300" cy="282" rx="104" ry="16" fill="none" stroke="#ffb347" stroke-width="5" transform="rotate(-14 300 282)"/>
<circle cx="326" cy="258" r="16" fill="#ffb347"/><text x="300" y="402" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="30" letter-spacing="5" fill="#fff">GALAXY WARS</text><text x="300" y="430" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" letter-spacing="6" fill="#ffb347">REBEL DAWN</text>`,
  ),
);
add(
  "merch-pilot-cap",
  SCENE(
    `<path d="M120 360C120 240 200 170 300 170S480 240 480 360Z" fill="#1b2a6b" stroke="#e8ecff" stroke-width="5"/><path d="M470 350C560 350 560 410 470 410H140V350Z" fill="#0f1a4a" stroke="#e8ecff" stroke-width="5"/>
<circle cx="300" cy="280" r="46" fill="#ffb347"/><path d="M300 240 316 276 354 280 326 304 334 342 300 322 266 342 274 304 246 280 284 276Z" fill="#0f1a4a"/>`,
    ["#eef2ff", "#cfd8ff"],
  ),
);
add(
  "merch-plasma-blade",
  SCENE(
    `<rect x="276" y="70" width="48" height="320" rx="24" fill="#4de1ff" opacity="0.35"/><rect x="288" y="70" width="24" height="320" rx="12" fill="#e8fbff" stroke="#4de1ff" stroke-width="4"/>
<rect x="260" y="390" width="80" height="26" rx="8" fill="#c9ced8" stroke="#2a2e3a" stroke-width="4"/><rect x="276" y="416" width="48" height="120" rx="10" fill="#2a2e3a"/>${[0, 1, 2, 3].map((i) => `<rect x="276" y="${430 + i * 24}" width="48" height="6" fill="#6c7386"/>`).join("")}<circle cx="300" cy="560" r="10" fill="#4de1ff"/>`,
    ["#e8f6ff", "#bfe6ff"],
  ),
);
add(
  "merch-droid-plush",
  SCENE(
    `<ellipse cx="300" cy="360" rx="130" ry="150" fill="#f1f1f5" stroke="#2a2e3a" stroke-width="5"/><path d="M170 360H430" stroke="#4a8cff" stroke-width="22"/><path d="M200 250C230 210 370 210 400 250" fill="none" stroke="#4a8cff" stroke-width="16"/>
<circle cx="300" cy="248" r="40" fill="#1b2a6b" stroke="#2a2e3a" stroke-width="5"/><circle cx="300" cy="248" r="18" fill="#4de1ff"/><path d="M300 208V150" stroke="#2a2e3a" stroke-width="6"/><circle cx="300" cy="144" r="10" fill="#ff6b6b"/>
<rect x="212" y="490" width="60" height="40" rx="14" fill="#2a2e3a"/><rect x="328" y="490" width="60" height="40" rx="14" fill="#2a2e3a"/>`,
    ["#f4f1ff", "#e0d8ff"],
  ),
);
add(
  "merch-poster-set",
  SCENE(
    `<rect x="110" y="120" width="190" height="300" rx="6" fill="#0a0e2a" stroke="#fff" stroke-width="4" transform="rotate(-8 205 270)"/><circle cx="205" cy="270" r="50" fill="#3a1d6e" transform="rotate(-8 205 270)"/>
<rect x="300" y="110" width="190" height="300" rx="6" fill="#04121f" stroke="#fff" stroke-width="4" transform="rotate(6 395 260)"/><path d="M340 340 395 180 450 340 395 310Z" fill="#4de1ff" transform="rotate(6 395 260)"/>
<rect x="150" y="430" width="300" height="46" rx="23" fill="#f1e6c8" stroke="#8a7a4a" stroke-width="4"/><ellipse cx="450" cy="453" rx="12" ry="23" fill="#d9c99a" stroke="#8a7a4a" stroke-width="4"/>`,
    ["#fff5e3", "#ffe2b8"],
  ),
);
add(
  "merch-model-kit",
  SCENE(
    `<rect x="110" y="170" width="380" height="270" rx="12" fill="#14122b" stroke="#6c3ce9" stroke-width="6"/><rect x="130" y="190" width="340" height="170" rx="8" fill="#0a0e2a"/>${stars(5, 40, 340, 170).replace(/cx="([\d.]+)" cy="([\d.]+)"/g, (_, x, y) => `cx="${+x + 130}" cy="${+y + 190}"`)}
<g transform="translate(300 280) scale(1.3)" fill="#e8ecff"><path d="M0-60 14-20 70 30 70 44 22 30 12 60 0 52-12 60-22 30-70 44-70 30-14-20Z"/></g>
<text x="300" y="400" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="28" letter-spacing="4" fill="#fff">STARFIGHTER MK II</text><text x="300" y="424" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" letter-spacing="5" fill="#a67bff">SNAP-FIT MODEL KIT · AGES 10+</text>`,
    ["#efe9ff", "#d8cbff"],
  ),
);

// Food
const popcorn = (cx, cy, r) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff6dd" stroke="#f0b94a" stroke-width="4"/>`;
const bucket = (w, h, topY, id) => {
  const left = 300 - w / 2;
  const right = 300 + w / 2;
  const bl = 300 - w / 2 + 28;
  const br = 300 + w / 2 - 28;
  const bottom = topY + h;
  const stripe = (i) => {
    const t = (w / 6) * i;
    const b = ((br - bl) / 6) * i;
    return `<path d="M${left + t} ${topY}H${left + t + w / 6} L${bl + b + (br - bl) / 6} ${bottom} H${bl + b}Z" fill="#d92d2d"/>`;
  };
  return `<path d="M${left} ${topY}H${right}L${br} ${bottom}H${bl}Z" fill="#fff"/>${[0, 2, 4].map(stripe).join("")}<path d="M${left} ${topY}H${right}L${br} ${bottom}H${bl}Z" fill="none" stroke="#7a1010" stroke-width="5" stroke-linejoin="round" id="${id}"/>`;
};
add(
  "food-popcorn-large",
  SCENE(
    `${[
      [200, 190, 46],
      [300, 160, 54],
      [400, 190, 46],
      [250, 130, 38],
      [350, 126, 38],
      [170, 240, 34],
      [430, 240, 34],
      [300, 230, 44],
    ]
      .map(([x, y, r]) => popcorn(x, y, r))
      .join(
        "",
      )}${bucket(300, 290, 240, "b")}<rect x="215" y="350" width="170" height="70" rx="12" fill="#fff" stroke="#7a1010" stroke-width="4"/><text x="300" y="396" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="30" letter-spacing="3" fill="#d92d2d">POPCORN</text>`,
    ["#fff6e0", "#ffe3a8"],
  ),
);
add(
  "food-popcorn-small",
  SCENE(
    `${[
      [240, 230, 38],
      [300, 210, 42],
      [360, 230, 38],
      [270, 190, 30],
      [335, 188, 30],
    ]
      .map(([x, y, r]) => popcorn(x, y, r))
      .join(
        "",
      )}${bucket(210, 210, 280, "b")}<text x="300" y="400" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="24" letter-spacing="3" fill="#d92d2d">SMALL</text>`,
    ["#fff6e0", "#ffe3a8"],
  ),
);
add(
  "food-nachos",
  SCENE(
    `<path d="M110 380 160 470H440L490 380Z" fill="#c8342b" stroke="#6e1410" stroke-width="5"/><ellipse cx="300" cy="380" rx="190" ry="40" fill="#ffd34d" stroke="#b78a12" stroke-width="5"/>
${[
  [190, 360],
  [260, 340],
  [330, 350],
  [400, 365],
  [230, 380],
  [350, 385],
]
  .map(
    ([x, y], i) =>
      `<path d="M${x} ${y - 36}L${x + 36} ${y + 26}H${x - 36}Z" fill="#f0b94a" stroke="#b78a12" stroke-width="4" transform="rotate(${i * 22 - 40} ${x} ${y})"/>`,
  )
  .join("")}
<path d="M200 350C240 410 360 410 400 350C380 330 220 330 200 350Z" fill="#ffc21a" opacity="0.9"/><circle cx="270" cy="352" r="12" fill="#3a8f3a"/><circle cx="330" cy="360" r="12" fill="#d92d2d"/>`,
    ["#fff1dd", "#ffd9a8"],
  ),
);
add(
  "food-hotdog",
  SCENE(
    `<path d="M110 330C110 270 160 250 300 250S490 270 490 330C490 400 440 430 300 430S110 400 110 330Z" fill="#e7b46a" stroke="#8a5a1a" stroke-width="5"/><rect x="130" y="290" width="340" height="70" rx="35" fill="#c0392b" stroke="#6e1c12" stroke-width="5"/>
<path d="M150 318C190 296 220 340 260 318S330 296 370 318 430 340 450 318" fill="none" stroke="#ffd21a" stroke-width="10" stroke-linecap="round"/><path d="M110 330C110 390 160 410 300 410" fill="none" stroke="#fff" stroke-width="3" opacity="0.4"/>`,
    ["#fff1dd", "#ffd9a8"],
  ),
);
add(
  "food-soda",
  SCENE(
    `<rect x="296" y="60" width="14" height="150" rx="7" fill="#d92d2d" transform="rotate(8 303 135)"/><rect x="190" y="200" width="220" height="34" rx="12" fill="#fff" stroke="#7a1010" stroke-width="5"/><path d="M200 234H400L370 500C368 516 358 524 342 524H258C242 524 232 516 230 500Z" fill="#fff" stroke="#7a1010" stroke-width="5"/>
<path d="M214 300H386L376 372H224Z" fill="#d92d2d"/><text x="300" y="350" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="30" letter-spacing="4" fill="#fff">COLA</text>`,
    ["#e8f3ff", "#c4defa"],
  ),
);
add(
  "food-slush",
  SCENE(
    `<defs>${gradient("sl", [
      [0, "#7a5cff"],
      [0.5, "#ff5cb8"],
      [1, "#4de1ff"],
    ])}</defs><rect x="296" y="50" width="14" height="150" rx="7" fill="#fff" stroke="#6c3ce9" stroke-width="3" transform="rotate(-8 303 125)"/><path d="M190 200H410L376 500C374 516 364 524 348 524H252C236 524 226 516 224 500Z" fill="#fff" fill-opacity="0.35" stroke="#6c3ce9" stroke-width="5"/>
<path d="M205 270C240 250 280 290 320 268S380 262 398 276L376 500C374 514 364 520 348 520H252C236 520 228 514 226 500Z" fill="url(#sl)"/><ellipse cx="300" cy="200" rx="110" ry="16" fill="#fff" stroke="#6c3ce9" stroke-width="5"/>`,
    ["#f3edff", "#d9c9ff"],
  ),
);
add(
  "food-chocolate-bar",
  SCENE(
    `<rect x="170" y="110" width="260" height="380" rx="20" fill="#5a2a14" stroke="#2a1008" stroke-width="6"/>${[0, 1, 2].map((r) => [0, 1].map((c) => `<rect x="${196 + c * 112}" y="${136 + r * 112}" width="96" height="98" rx="10" fill="#7a3a1c" stroke="#3a1a0a" stroke-width="3"/>`).join("")).join("")}
<rect x="150" y="330" width="300" height="130" rx="10" fill="#d92d2d" stroke="#7a1010" stroke-width="5"/><text x="300" y="388" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="30" letter-spacing="4" fill="#fff">MILK</text><text x="300" y="426" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" letter-spacing="6" fill="#ffd9a8">CHOCOLATE</text>`,
    ["#fff1dd", "#ffd9a8"],
  ),
);

// Beauty (palette per product)
const BEAUTY_BG = {
  rose: ["#fff0f3", "#ffd3dc"],
  sage: ["#eef6ef", "#cfe5d3"],
  plum: ["#f6eefc", "#e0cdf2"],
  sand: ["#fbf3e6", "#f0dcbc"],
  sky: ["#eaf5fc", "#c9e4f5"],
};
function beauty(name, kind, color, label, sub, bg) {
  const lab = (y) =>
    `<text x="300" y="${y}" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="26" letter-spacing="4" fill="#fff">${esc(label)}</text><text x="300" y="${y + 24}" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" letter-spacing="5" fill="#fff" opacity="0.85">${esc(sub)}</text>`;
  const shapes = {
    serum: `<rect x="270" y="70" width="60" height="40" rx="10" fill="#222"/><rect x="284" y="108" width="32" height="36" fill="#d8d8d8"/><path d="M230 160H370V500C370 518 356 530 338 530H262C244 530 230 518 230 500Z" fill="${color}" stroke="#00000033" stroke-width="4"/><path d="M300 108V84" stroke="#555" stroke-width="6"/>${lab(350)}`,
    jar: `<rect x="190" y="230" width="220" height="60" rx="14" fill="#f4f4f4" stroke="#00000033" stroke-width="4"/><path d="M180 290H420V470C420 500 400 520 370 520H230C200 520 180 500 180 470Z" fill="${color}" stroke="#00000033" stroke-width="4"/>${lab(390)}`,
    tube: `<path d="M240 90H360L380 150V470L300 530L220 470V150Z" fill="${color}" stroke="#00000033" stroke-width="4"/><rect x="262" y="60" width="76" height="40" rx="8" fill="#f4f4f4" stroke="#00000033" stroke-width="3"/>${lab(330)}`,
    lipstick: `<rect x="262" y="320" width="76" height="190" rx="12" fill="#1a1a1a"/><rect x="254" y="300" width="92" height="36" rx="8" fill="#c9a14a"/><path d="M270 300V190C270 160 290 140 300 130C310 140 330 160 330 190V300Z" fill="${color}" stroke="#00000033" stroke-width="3"/><path d="M270 190 330 170" stroke="#ffffff55" stroke-width="5"/>`,
    foundation: `<rect x="280" y="60" width="40" height="50" rx="8" fill="#c9a14a"/><rect x="292" y="104" width="16" height="50" fill="#bbb"/><rect x="250" y="130" width="100" height="26" rx="8" fill="#222"/><path d="M236 156H364V500C364 520 348 534 330 534H270C252 534 236 520 236 500Z" fill="${color}" stroke="#00000033" stroke-width="4"/>${lab(360)}`,
    mascara: `<rect x="256" y="90" width="88" height="330" rx="22" fill="#111" stroke="#00000033" stroke-width="4"/><rect x="278" y="40" width="44" height="60" rx="12" fill="${color}"/><rect x="262" y="250" width="76" height="100" rx="10" fill="${color}"/><text x="300" y="305" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="16" letter-spacing="3" fill="#fff">${esc(label)}</text>`,
    tub: `<ellipse cx="300" cy="260" rx="190" ry="40" fill="#f4f4f4" stroke="#00000033" stroke-width="4"/><path d="M110 260V450C110 490 190 520 300 520S490 490 490 450V260C490 300 410 310 300 310S110 300 110 260Z" fill="${color}" stroke="#00000033" stroke-width="4"/>${lab(400)}`,
    oil: `<rect x="274" y="60" width="52" height="46" rx="10" fill="#222"/><path d="M286 106H314L330 150H270Z" fill="#d8d8d8"/><path d="M210 150H390L410 220V500C410 520 394 534 376 534H224C206 534 190 520 190 500V220Z" fill="${color}" stroke="#00000033" stroke-width="4"/><circle cx="300" cy="360" r="70" fill="#ffffff22"/>${lab(350)}`,
    mask: `<rect x="190" y="250" width="220" height="56" rx="14" fill="#2a2a2a"/><path d="M180 306H420V470C420 500 400 520 370 520H230C200 520 180 500 180 470Z" fill="${color}" stroke="#00000033" stroke-width="4"/>${lab(400)}`,
  };
  add(
    name,
    svg(
      600,
      900,
      `<defs>${gradient("bg", [
        [0, bg[0]],
        [1, bg[1]],
      ])}</defs><rect width="600" height="900" fill="url(#bg)"/><g transform="translate(0 150)"><ellipse cx="300" cy="548" rx="170" ry="22" fill="#000" opacity="0.13"/><circle cx="440" cy="130" r="70" fill="#fff" opacity="0.35"/>${shapes[kind]}</g>`,
    ),
  );
}
// Velvet & Co Skincare
beauty(
  "beauty-velvet-serum",
  "serum",
  "#c46a86",
  "GLOW",
  "VITAMIN C SERUM",
  BEAUTY_BG.rose,
);
beauty(
  "beauty-velvet-cream",
  "jar",
  "#b85c7a",
  "SOFT",
  "DAY CREAM",
  BEAUTY_BG.rose,
);
beauty(
  "beauty-velvet-cleanser",
  "tube",
  "#d98aa0",
  "CLEAN",
  "GENTLE CLEANSER",
  BEAUTY_BG.rose,
);
beauty(
  "beauty-velvet-toner",
  "oil",
  "#a8506f",
  "DEW",
  "ROSE TONER",
  BEAUTY_BG.rose,
);
beauty(
  "beauty-velvet-sunscreen",
  "tube",
  "#e9a15a",
  "SHIELD",
  "SPF 50 FLUID",
  BEAUTY_BG.sand,
);
// Glow Lab Nairobi
beauty(
  "beauty-glow-lipstick-red",
  "lipstick",
  "#c4202f",
  "",
  "",
  BEAUTY_BG.plum,
);
beauty(
  "beauty-glow-lipstick-berry",
  "lipstick",
  "#7a1f5a",
  "",
  "",
  BEAUTY_BG.plum,
);
beauty(
  "beauty-glow-foundation",
  "foundation",
  "#c68a5a",
  "SKIN",
  "SOFT-FOCUS BASE",
  BEAUTY_BG.sand,
);
beauty("beauty-glow-mascara", "mascara", "#2b2b6b", "LASH", "", BEAUTY_BG.plum);
beauty(
  "beauty-glow-highlighter",
  "jar",
  "#d9a441",
  "LIT",
  "HIGHLIGHTER",
  BEAUTY_BG.sand,
);
// Botanica Body & Hair
beauty(
  "beauty-botanica-butter",
  "tub",
  "#6b9a6f",
  "SHEA",
  "BODY BUTTER",
  BEAUTY_BG.sage,
);
beauty(
  "beauty-botanica-oil",
  "oil",
  "#4f8a63",
  "ARGAN",
  "HAIR OIL",
  BEAUTY_BG.sage,
);
beauty(
  "beauty-botanica-mask",
  "mask",
  "#8aa86a",
  "REPAIR",
  "HAIR MASK",
  BEAUTY_BG.sage,
);
beauty(
  "beauty-botanica-scrub",
  "tub",
  "#a8c27a",
  "SCRUB",
  "COFFEE BODY SCRUB",
  BEAUTY_BG.sand,
);
beauty(
  "beauty-botanica-soap",
  "jar",
  "#5f8f7a",
  "SOAP",
  "OAT & HONEY BAR",
  BEAUTY_BG.sage,
);

// Jewellery (original vector illustrations for the demo accessory stores).
const JEWELLERY_BG = {
  gold: ["#fff6df", "#efd8a5"],
  teal: ["#e4f5f2", "#a8d8ce"],
  coral: ["#fff0e8", "#efb29d"],
};
function jewellery(name, kind, color, label, bg) {
  const shapes = {
    pendant: `<path d="M300 120V250" stroke="#b8832f" stroke-width="5"/><path d="M300 248 360 320 300 392 240 320Z" fill="${color}" stroke="#a4772d" stroke-width="7"/><circle cx="300" cy="320" r="25" fill="#fff1b8" opacity="0.8"/><path d="M300 390V480" stroke="#b8832f" stroke-width="4"/>`,
    hoops: `<circle cx="230" cy="315" r="90" fill="none" stroke="${color}" stroke-width="18"/><circle cx="370" cy="315" r="90" fill="none" stroke="${color}" stroke-width="18"/><path d="M220 215V195M360 215V195" stroke="#fff2c7" stroke-width="9" stroke-linecap="round"/>`,
    chain: `<path d="M180 175C185 490 415 490 420 175" fill="none" stroke="${color}" stroke-width="8" stroke-dasharray="3 14" stroke-linecap="round"/><circle cx="300" cy="455" r="27" fill="#fff1b8" stroke="#b8832f" stroke-width="5"/><circle cx="250" cy="410" r="12" fill="#d58d54"/><circle cx="350" cy="410" r="12" fill="#d58d54"/>`,
    cuff: `<path d="M180 190C95 330 145 455 260 485M420 190C505 330 455 455 340 485" fill="none" stroke="${color}" stroke-width="28" stroke-linecap="round"/><path d="M180 190 216 222M420 190 384 222" stroke="#fff1b8" stroke-width="9" stroke-linecap="round"/><circle cx="300" cy="492" r="13" fill="#b8832f"/>`,
    beads: `<path d="M150 205C170 470 430 470 450 205" fill="none" stroke="#b8832f" stroke-width="4"/>${Array.from(
      { length: 17 },
      (_, i) => {
        const a = (Math.PI * i) / 16;
        const x = 300 - 150 * Math.cos(a);
        const y = 205 + 250 * Math.sin(a);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="17" fill="${i % 3 === 0 ? "#e7a44f" : color}" stroke="#fff8e9" stroke-width="4"/>`;
      },
    ).join(
      "",
    )}<circle cx="300" cy="455" r="24" fill="#f7d783" stroke="#b8832f" stroke-width="4"/>`,
    arc: `<path d="M205 215C115 290 145 430 250 455" fill="none" stroke="${color}" stroke-width="17" stroke-linecap="round"/><path d="M395 215C485 290 455 430 350 455" fill="none" stroke="${color}" stroke-width="17" stroke-linecap="round"/><circle cx="250" cy="455" r="25" fill="#254f70" stroke="#fff" stroke-width="5"/><circle cx="350" cy="455" r="25" fill="#254f70" stroke="#fff" stroke-width="5"/>`,
    stack: `<path d="M170 250C205 485 395 485 430 250" fill="none" stroke="#d58d54" stroke-width="20" stroke-dasharray="2 20" stroke-linecap="round"/><path d="M195 280C225 455 375 455 405 280" fill="none" stroke="#238f88" stroke-width="19" stroke-dasharray="2 19" stroke-linecap="round"/><path d="M220 310C245 425 355 425 380 310" fill="none" stroke="#e3b94e" stroke-width="18" stroke-dasharray="2 18" stroke-linecap="round"/>`,
    drops: `<path d="M220 170V260M380 170V260" stroke="#b8832f" stroke-width="7"/><path d="M220 260C155 320 175 435 220 455 265 435 285 320 220 260ZM380 260C315 320 335 435 380 455 425 435 445 320 380 260Z" fill="${color}" stroke="#fff8e9" stroke-width="6"/><circle cx="220" cy="350" r="14" fill="#fff1b8"/><circle cx="380" cy="350" r="14" fill="#fff1b8"/>`,
    collar: `<path d="M145 180C155 485 445 485 455 180" fill="none" stroke="${color}" stroke-width="28" stroke-dasharray="3 13" stroke-linecap="round"/><path d="M170 225C205 440 395 440 430 225" fill="none" stroke="#e78169" stroke-width="16" stroke-dasharray="3 12" stroke-linecap="round"/><circle cx="300" cy="467" r="31" fill="#f1c46c" stroke="#fff8e9" stroke-width="6"/>`,
    cuffs: `<path d="M180 220C120 360 160 460 280 475M420 220C480 360 440 460 320 475" fill="none" stroke="${color}" stroke-width="24" stroke-dasharray="4 11" stroke-linecap="round"/><path d="M188 250 214 267M412 250 386 267" stroke="#f3c96b" stroke-width="12" stroke-linecap="round"/>`,
    strand: `<path d="M155 180C105 490 495 490 445 180" fill="none" stroke="#c89543" stroke-width="7" stroke-dasharray="3 12"/><circle cx="300" cy="474" r="23" fill="#f2e5cb" stroke="#c89543" stroke-width="5"/><circle cx="255" cy="455" r="13" fill="#d8a24e"/><circle cx="345" cy="455" r="13" fill="#d8a24e"/>`,
  };
  add(
    name,
    SCENE(
      `${shapes[kind]}<text x="300" y="555" text-anchor="middle" font-family="Georgia, serif" font-size="21" letter-spacing="5" fill="#7c5932">${esc(label)}</text>`,
      bg,
    ),
  );
}
jewellery(
  "jewellery-golden-hour-pendant",
  "pendant",
  "#d2a443",
  "SUNRISE",
  JEWELLERY_BG.gold,
);
jewellery(
  "jewellery-golden-hour-hoops",
  "hoops",
  "#d2a443",
  "MINI HOOPS",
  JEWELLERY_BG.gold,
);
jewellery(
  "jewellery-golden-hour-chain",
  "chain",
  "#d2a443",
  "DUSK CHAIN",
  JEWELLERY_BG.gold,
);
jewellery(
  "jewellery-golden-hour-cuff",
  "cuff",
  "#d2a443",
  "SAVANNAH",
  JEWELLERY_BG.gold,
);
jewellery(
  "jewellery-kioo-turquoise",
  "beads",
  "#218c93",
  "TURQUOISE",
  JEWELLERY_BG.teal,
);
jewellery(
  "jewellery-kioo-arc",
  "arc",
  "#ba7747",
  "COPPER ARC",
  JEWELLERY_BG.teal,
);
jewellery(
  "jewellery-kioo-stack",
  "stack",
  "#238f88",
  "COLOUR STACK",
  JEWELLERY_BG.teal,
);
jewellery(
  "jewellery-kioo-drops",
  "drops",
  "#218c93",
  "LAKE BLUE",
  JEWELLERY_BG.teal,
);
jewellery(
  "jewellery-amani-collar",
  "collar",
  "#318d65",
  "CORAL GARDEN",
  JEWELLERY_BG.coral,
);
jewellery(
  "jewellery-amani-cuffs",
  "cuffs",
  "#8b4267",
  "SUNSET CUFFS",
  JEWELLERY_BG.coral,
);
jewellery(
  "jewellery-amani-drops",
  "drops",
  "#dc765f",
  "MARKET DROPS",
  JEWELLERY_BG.coral,
);
jewellery(
  "jewellery-amani-strand",
  "strand",
  "#d2a443",
  "SAFI STRAND",
  JEWELLERY_BG.coral,
);

// ------------------------------------------------------ store logos + banners
function logo(name, letters, [a, b], textColor = "#fff") {
  add(
    name,
    svg(
      256,
      256,
      `<defs>${gradient(
        "g",
        [
          [0, a],
          [1, b],
        ],
        { x1: 0, y1: 0, x2: 1, y2: 1 },
      )}</defs><rect width="256" height="256" rx="48" fill="url(#g)"/><text x="128" y="156" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="92" letter-spacing="4" fill="${textColor}">${esc(letters)}</text>`,
    ),
  );
}
function banner(name, [a, b], decor) {
  add(
    name,
    svg(
      1200,
      400,
      `<defs>${gradient(
        "g",
        [
          [0, a],
          [1, b],
        ],
        { x1: 0, y1: 0, x2: 1, y2: 1 },
      )}</defs><rect width="1200" height="400" fill="url(#g)"/>${decor}`,
    ),
  );
}
const dots = (seed, color, n) => {
  const r = random(seed);
  return Array.from(
    { length: n },
    () =>
      `<circle cx="${(r() * 1200).toFixed(0)}" cy="${(r() * 400).toFixed(0)}" r="${(8 + r() * 60).toFixed(0)}" fill="${color}" opacity="${(0.06 + r() * 0.14).toFixed(2)}"/>`,
  ).join("");
};
logo("logo-nova-cinemas", "N", ["#0b0713", "#6c3ce9"]);
logo("logo-orbit-screen", "O", ["#06222b", "#14a3b8"]);
logo("logo-velvet-skin", "V&C", ["#a8506f", "#e9a1b6"]);
logo("logo-glow-lab", "GL", ["#3a1780", "#c4202f"]);
logo("logo-botanica", "B", ["#3f7a55", "#a8c27a"]);
logo("logo-golden-hour-jewellery", "GH", ["#a97928", "#e8c66a"], "#fffdf6");
logo("logo-kioo-copper", "KC", ["#167a78", "#d18b56"]);
logo("logo-amani-beads", "AB", ["#a34258", "#e88d6d"]);
logo("logo-afterglow", "AL", ["#7a1a14", "#ffb23d"]);
logo("logo-spark-nairobi", "SN", ["#0a0a12", "#d92d2d"]);
banner(
  "banner-nova-cinemas",
  ["#0b0713", "#3a1780"],
  `${stars(61, 140, 1200, 400)}<circle cx="980" cy="120" r="70" fill="#a67bff" opacity="0.8"/><rect x="0" y="360" width="1200" height="40" fill="#0b0713" opacity="0.7"/>${Array.from({ length: 24 }, (_, i) => `<rect x="${10 + i * 50}" y="368" width="26" height="24" rx="4" fill="#a67bff" opacity="0.6"/>`).join("")}`,
);
banner(
  "banner-orbit-screen",
  ["#06222b", "#0e6b7a"],
  `${stars(67, 120, 1200, 400)}<ellipse cx="900" cy="260" rx="260" ry="46" fill="none" stroke="#4de1ff" stroke-width="6" opacity="0.6"/><circle cx="900" cy="260" r="96" fill="#14a3b8" opacity="0.5"/>`,
);
banner("banner-velvet-skin", ["#ffd3dc", "#f3a6bb"], dots(71, "#fff", 18));
banner("banner-glow-lab", ["#e0cdf2", "#ff9bb0"], dots(73, "#fff", 16));
banner(
  "banner-afterglow",
  ["#1a0408", "#b8451a"],
  `<circle cx="900" cy="220" r="140" fill="#ffb23d" opacity="0.85"/>${[170, 195, 220, 245].map((y, i) => `<rect x="740" y="${y}" width="320" height="${4 + i * 2}" fill="#1a0408" opacity="0.7"/>`).join("")}<path d="M0 400V320H80V280H150V340H230V250H300V330H380V300H460V400Z" fill="#12040a"/>`,
);
banner(
  "banner-spark-nairobi",
  ["#0a0a12", "#5a1230"],
  `${dots(83, "#d92d2d", 14)}<path d="M600 0 480 400H720Z" fill="#fff" opacity="0.08"/>`,
);
banner("banner-botanica", ["#cfe5d3", "#8fbf8f"], dots(79, "#fff", 18));
banner(
  "banner-golden-hour-jewellery",
  ["#fff1c7", "#d8a849"],
  `<circle cx="875" cy="200" r="112" fill="#fff8dc" opacity="0.7"/><ellipse cx="875" cy="200" rx="170" ry="54" fill="none" stroke="#fff8dc" stroke-width="9" transform="rotate(-18 875 200)"/>${dots(149, "#fff", 12)}`,
);
banner(
  "banner-kioo-copper",
  ["#d5f0e9", "#53aaa2"],
  `<circle cx="900" cy="210" r="100" fill="#f0c46b"/><circle cx="900" cy="210" r="52" fill="#258a91"/>${dots(151, "#fff", 18)}`,
);
banner(
  "banner-amani-beads",
  ["#ffe4d3", "#cf6b67"],
  `<path d="M650 170C760 380 1020 380 1130 170" fill="none" stroke="#fff0cf" stroke-width="18" stroke-dasharray="4 24" stroke-linecap="round"/>${dots(157, "#ffd98a", 16)}`,
);

// --------------------------------------------------------- books + wholesale
logo("logo-panel-and-prose", "P&P", ["#17224d", "#6c5dd3"]);
logo("logo-orbit-books", "OB", ["#123d64", "#46a7c7"]);
logo("logo-citywide-wholesale", "CW", ["#185844", "#65aa72"]);
logo("logo-market-bulk", "MB", ["#794824", "#e69c43"]);
banner(
  "banner-panel-and-prose",
  ["#14214b", "#6757b5"],
  `${stars(401, 80, 1200, 400)}<path d="M740 300 900 75l160 225Z" fill="#f5c66b" opacity=".9"/><path d="M790 300 900 145l110 155Z" fill="#fff3d3"/><path d="M840 300 900 210l60 90Z" fill="#e58a72"/>`,
);
banner(
  "banner-orbit-books",
  ["#103d61", "#168ca6"],
  `${stars(409, 48, 1200, 400)}<circle cx="920" cy="200" r="124" fill="none" stroke="#c4f5fa" stroke-width="12"/><circle cx="920" cy="200" r="74" fill="#f3ca72"/><path d="M650 350h500M700 310h400" stroke="#c4f5fa" stroke-width="8" opacity=".65"/>`,
);
banner(
  "banner-citywide-wholesale",
  ["#e5f3e5", "#9bd3aa"],
  `<path d="M600 330V170l120-80 120 80v160M840 330V205l120-82 120 82v125" fill="#fff" stroke="#32724e" stroke-width="12"/><path d="M630 330V195h180v135M870 330V225h180v105" fill="#d7eddb" stroke="#32724e" stroke-width="10"/>`,
);
banner(
  "banner-market-bulk",
  ["#fff0d6", "#e6ad62"],
  `<path d="M610 320h560M640 270h500M690 220h400" stroke="#a56833" stroke-width="14" stroke-linecap="round"/><path d="M720 220v100m130-100v100m130-100v100" stroke="#fff8e9" stroke-width="10"/>`,
);

function catalogProduct(name, title, subtitle, [top, bottom], kind = "book") {
  const decoration =
    kind === "book"
      ? `<rect x="132" y="148" width="336" height="600" rx="22" fill="#fff8e8" opacity=".95"/><rect x="154" y="168" width="292" height="560" rx="14" fill="url(#cover)"/><path d="M154 618 270 470l68 73 108-151v336H154Z" fill="#131a46" opacity=".78"/><circle cx="300" cy="330" r="90" fill="#f3cc75" opacity=".95"/><path d="M300 248v164m-82-82h164" stroke="#fff8e8" stroke-width="12" opacity=".8"/><text x="300" y="680" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="27" fill="#fff8e8">${esc(title)}</text><text x="300" y="710" text-anchor="middle" font-family="Arial,sans-serif" font-size="15" letter-spacing="3" fill="#fff8e8">${esc(subtitle)}</text>`
      : `<ellipse cx="300" cy="740" rx="175" ry="28" fill="#173a2d" opacity=".15"/><path d="M194 254h212l-18 424q-2 46-44 46h-92q-42 0-44-46Z" fill="url(#pack)" stroke="#355b43" stroke-width="8"/><rect x="214" y="332" width="172" height="204" rx="16" fill="#fffdf3" stroke="#d4dfc8" stroke-width="6"/><path d="M214 410h172" stroke="${bottom}" stroke-width="38"/><text x="300" y="382" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="25" fill="#234632">${esc(title)}</text><text x="300" y="494" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="20" fill="#234632">${esc(subtitle)}</text><path d="M238 254v-44h124v44" fill="#fffdf3" stroke="#355b43" stroke-width="8"/>`;
  add(
    name,
    svg(
      600,
      900,
      `<defs>${gradient("bg", [
        [0, top],
        [1, bottom],
      ])}${gradient(
        kind === "book" ? "cover" : "pack",
        [
          [0, top],
          [1, bottom],
        ],
        { x1: 0, y1: 0, x2: 1, y2: 1 },
      )}</defs><rect width="600" height="900" fill="url(#bg)"/>${decoration}`,
    ),
  );
}
[
  [
    "book-city-above-clouds",
    "CITY ABOVE CLOUDS",
    "GRAPHIC NOVEL",
    ["#f6df9c", "#315aa1"],
  ],
  ["book-moon-garden", "MOON GARDEN", "ALL-AGES COMIC", ["#d9c8ff", "#55358a"]],
  ["book-small-worlds", "SMALL WORLDS", "WIDE SKIES", ["#f2bc91", "#854e56"]],
  [
    "book-paper-astronaut",
    "PAPER ASTRONAUT",
    "ISSUE 04",
    ["#a6e2e5", "#225b84"],
  ],
  ["book-maji-moon", "MAJI MOON", "COMPLETE STORY", ["#f2ca75", "#276b86"]],
  [
    "book-curious-cartographer",
    "CURIOUS CARTOGRAPHER",
    "AN ILLUSTRATED TALE",
    ["#f1d5a0", "#527c65"],
  ],
  [
    "book-rooftop-rangers",
    "ROOFTOP RANGERS",
    "ISSUE 01",
    ["#b6df99", "#36808a"],
  ],
  [
    "book-ink-imagination",
    "INK & IMAGINATION",
    "NAIROBI ARTISTS",
    ["#e5a6af", "#523a75"],
  ],
].forEach(([name, title, subtitle, colors]) =>
  catalogProduct(name, title, subtitle, colors),
);
[
  ["wholesale-maize-flour", "MAIZE FLOUR", "12 × 2 KG", ["#f8e8ae", "#d5ad4c"]],
  ["wholesale-wheat-flour", "WHEAT FLOUR", "10 × 2 KG", ["#f4e8c6", "#c99d54"]],
  ["wholesale-cooking-oil", "COOKING OIL", "20 LITRES", ["#fff0a6", "#e1a72c"]],
  ["wholesale-milk", "WHOLE MILK", "12 × 1 L", ["#d8efff", "#53a9d6"]],
  ["wholesale-ketchup", "TOMATO KETCHUP", "4 × 5 KG", ["#ffd4bd", "#d9443f"]],
  ["wholesale-rice", "PISHORI RICE", "25 KG SACK", ["#f3e7bf", "#aa8748"]],
  ["wholesale-sugar", "WHITE SUGAR", "10 × 2 KG", ["#f8f2de", "#d7c68c"]],
  ["wholesale-beans", "DRY BEANS", "25 KG SACK", ["#e9d0ae", "#936347"]],
  ["wholesale-fresh-milk", "FRESH MILK", "6 × 2 L", ["#dcf2ff", "#68a8d0"]],
  [
    "wholesale-sunflower-oil",
    "SUNFLOWER OIL",
    "6 × 5 L",
    ["#fff0a6", "#cf9221"],
  ],
  [
    "wholesale-ketchup-tubs",
    "TOMATO KETCHUP",
    "2 × 5 KG",
    ["#ffd4bd", "#c83135"],
  ],
].forEach(([name, title, subtitle, colors]) =>
  catalogProduct(name, title, subtitle, colors, "pack"),
);

fs.mkdirSync(OUT, { recursive: true });
for (const [name, content] of Object.entries(files)) {
  fs.writeFileSync(path.join(OUT, `${name}.svg`), content);
}
console.log(
  `Wrote ${Object.keys(files).length} illustrations to public/img/demo`,
);
export const DEMO_ART_NAMES = Object.keys(files);
