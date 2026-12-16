// Poison Pick: the treats (drawn in SVG, viewBox 0 0 100 100) and the piles they're dealt in.
// Each theme lists every variant it can draw; a pile takes n different ones at random, so no two in a
// pile look the same, but they differ only in small things (colour, sprinkles, icing, a bite).

const COL = {
  pink: "#f59ac0", rose: "#ef6b86", mint: "#7fdcb9", lemon: "#f5dc6a", lavender: "#b49cf0",
  orange: "#f7a55c", sky: "#86c3f3", lime: "#b2de66", choc: "#7a4a2f", cream: "#f6ead2", white: "#fbf7f0", red: "#e0434b",
};
const SWEET = ["pink", "rose", "mint", "lemon", "lavender", "orange", "sky", "lime"];
const RAINBOW = [COL.red, COL.lemon, COL.sky, COL.mint, COL.pink, COL.white];

function combos(dims) {                                     // every combination of the listed options
  let out = [{}];
  for (const [k, opts] of Object.entries(dims)) out = out.flatMap((o) => opts.map((v) => ({ ...o, [k]: v })));
  return out;
}
const shade = (hex, f) => {                                 // f < 0 darker, f > 0 lighter
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((x) => Math.round(f < 0 ? x * (1 + f) : x + (255 - x) * f));
  return "#" + c.map((x) => x.toString(16).padStart(2, "0")).join("");
};
// sprinkles at fixed spots (so the same variant always looks the same)
const SPR = [[38, 40, 30], [56, 36, -40], [64, 50, 70], [44, 58, -10], [32, 52, 60], [58, 62, 20], [50, 46, -70], [68, 40, 10]];
const sprinkles = (pts, cols, dx = 0, dy = 0, s = 1) => pts.map(([x, y, a], k) =>
  `<rect x="${x + dx - 3 * s}" y="${y + dy - 1.1 * s}" width="${6 * s}" height="${2.2 * s}" rx="${1.1 * s}" fill="${cols[k % cols.length]}" transform="rotate(${a} ${x + dx} ${y + dy})"/>`).join("");
const dots = (pts, col, r = 2.2) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`).join("");
// a bite: the mask cuts three overlapping circles out of the top-right edge
const biteMask = (id, cx = 78, cy = 26) => `<mask id="${id}"><rect width="100" height="100" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="9" fill="#000"/><circle cx="${cx - 9}" cy="${cy - 5}" r="7" fill="#000"/><circle cx="${cx + 6}" cy="${cy + 9}" r="7" fill="#000"/></mask>`;
const shine = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".32"/>`;

export const THEMES = [
  {
    id: "candy", one: "candy", many: "candies",
    variants: () => combos({ c: SWEET, deco: ["stripes", "dots", "swirl", "plain"], wrap: ["same", "white"] }),
    draw(v, id) {
      const c = COL[v.c], w = v.wrap === "white" ? COL.white : shade(c, 0.35), d = shade(c, -0.35);
      const deco = v.deco === "stripes" ? `<g clip-path="url(#${id}c)">${[-20, -6, 8, 22].map((x) => `<rect x="${44 + x}" y="20" width="6" height="60" fill="${COL.white}" opacity=".85" transform="rotate(30 50 50)"/>`).join("")}</g>`
        : v.deco === "dots" ? dots([[40, 44], [52, 40], [62, 48], [46, 56], [58, 58]], COL.white, 2.6)
        : v.deco === "swirl" ? `<path d="M50,50 m-2,0 a2,2 0 1,1 4,0 a6,6 0 1,1 -10,-2 a10,10 0 1,1 18,4 a14,13 0 1,1 -24,-6" fill="none" stroke="${COL.white}" stroke-width="2.6" stroke-linecap="round"/>` : "";
      return `<defs><clipPath id="${id}c"><ellipse cx="50" cy="50" rx="25" ry="19"/></clipPath></defs>
        <path d="M29,50 L9,35 Q5,50 9,65 Z" fill="${w}" stroke="${d}" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M71,50 L91,35 Q95,50 91,65 Z" fill="${w}" stroke="${d}" stroke-width="1.5" stroke-linejoin="round"/>
        <ellipse cx="50" cy="50" rx="25" ry="19" fill="${c}" stroke="${d}" stroke-width="1.5"/>${deco}${shine(42, 41, 8, 4)}`;
    },
  },
  {
    id: "cupcake", one: "cupcake", many: "cupcakes",
    variants: () => combos({ f: ["pink", "mint", "lemon", "lavender", "sky", "choc", "white"], top: ["cherry", "sprinkles", "star", "plain"], wrap: ["kraft", "pink", "sky"] }),
    draw(v) {
      const f = COL[v.f], wr = { kraft: "#d8b98a", pink: "#ef8fb4", sky: "#78b6e8" }[v.wrap], wd = shade(wr, -0.3), fd = shade(f, -0.25);
      const top = v.top === "cherry" ? `<path d="M50,23 Q53,13 60,11" fill="none" stroke="#5b3a22" stroke-width="2"/><circle cx="50" cy="26" r="6.5" fill="${COL.red}"/><circle cx="48" cy="24" r="1.8" fill="#fff" opacity=".6"/>`
        : v.top === "sprinkles" ? sprinkles([[40, 42, 30], [52, 36, -40], [62, 46, 70], [46, 50, -10], [34, 54, 60], [58, 54, 20], [50, 44, 80]], RAINBOW)
        : v.top === "star" ? `<path d="M50,17 L53,25 L61,25 L55,30 L57,38 L50,33 L43,38 L45,30 L39,25 L47,25 Z" fill="${COL.lemon}" stroke="#c9a22e" stroke-width="1"/>` : "";
      return `<path d="M29,60 L71,60 L65,90 L35,90 Z" fill="${wr}" stroke="${wd}" stroke-width="1.5" stroke-linejoin="round"/>
        ${[38, 44, 50, 56, 62].map((x) => `<path d="M${x},61 L${x + (x - 50) * 0.15},89" stroke="${wd}" stroke-width="1.3"/>`).join("")}
        <path d="M24,62 Q19,50 31,45 Q31,33 43,30 Q50,22 57,30 Q69,33 69,45 Q81,50 76,62 Q50,68 24,62 Z" fill="${f}" stroke="${fd}" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M31,52 Q50,58 69,52" fill="none" stroke="${fd}" stroke-width="1.3" opacity=".7"/>${top}${shine(38, 42, 6, 3)}`;
    },
  },
  {
    id: "donut", one: "donut", many: "donuts",
    variants: () => combos({ ice: ["pink", "choc", "mint", "lemon", "lavender", "sky", "white"], deco: ["sprinkles", "drizzle", "dots", "plain"], bite: [false, true] }),
    draw(v, id) {
      const ring = (R, amp, waves) => { let d = ""; for (let k = 0; k <= 64; k++) { const a = (k / 64) * Math.PI * 2, r = R + amp * Math.sin(a * waves); d += (k ? "L" : "M") + (50 + r * Math.cos(a)).toFixed(1) + "," + (50 + r * Math.sin(a)).toFixed(1); } return d + "Z"; };
      const hole = (r) => `M${50 + r},50 A${r},${r} 0 1,0 ${50 - r},50 A${r},${r} 0 1,0 ${50 + r},50 Z`;
      const ice = COL[v.ice], idk = shade(ice, -0.25);
      const deco = v.deco === "sprinkles" ? sprinkles([[34, 34, 30], [52, 26, -40], [70, 38, 70], [72, 60, -10], [54, 74, 60], [32, 66, 20], [26, 48, 80], [64, 70, -60]], RAINBOW)
        : v.deco === "drizzle" ? `<path d="M24,40 L34,30 L40,42 L50,26 L58,40 L68,28 L74,44 M26,60 L36,70 L44,62 L52,76 L60,62 L70,72 L76,58" fill="none" stroke="${v.ice === "choc" ? COL.white : "#5b3a22"}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`
        : v.deco === "dots" ? dots([[32, 36], [56, 26], [72, 48], [60, 72], [36, 68], [26, 52]], v.ice === "white" ? COL.rose : COL.white, 2.8) : "";
      return `<defs>${v.bite ? biteMask(id + "m", 80, 24) : ""}</defs><g ${v.bite ? `mask="url(#${id}m)"` : ""}>
        <path d="${ring(35, 0, 0)} ${hole(11)}" fill="#d49a5c" fill-rule="evenodd" stroke="#a8713d" stroke-width="1.5"/>
        <path d="${ring(30, 2.6, 9)} ${hole(14)}" fill="${ice}" fill-rule="evenodd" stroke="${idk}" stroke-width="1.2"/>
        <g clip-path="none">${deco}</g></g>${shine(36, 32, 7, 3.5)}`;
    },
  },
  {
    id: "cookie", one: "cookie", many: "cookies",
    variants: () => combos({ dough: ["golden", "choc", "oat"], chip: ["dark", "white", "rainbow"], many: [false, true], bite: [false, true] }),
    draw(v, id) {
      const dough = { golden: "#d9a35f", choc: "#6f432a", oat: "#c9ab7f" }[v.dough], dd = shade(dough, -0.3);
      const pts = v.many ? [[36, 36], [54, 30], [68, 44], [62, 62], [44, 66], [32, 52], [50, 48], [72, 58], [42, 44]] : [[38, 38], [62, 40], [52, 58], [34, 60]];
      const cols = v.chip === "dark" ? ["#3b2416"] : v.chip === "white" ? [COL.cream] : [COL.red, COL.lemon, COL.sky, COL.mint, COL.pink];
      const chips = pts.map(([x, y], k) => `<path d="M${x - 3.5},${y + 2.5} L${x},${y - 4} L${x + 3.5},${y + 2.5} Z" fill="${cols[k % cols.length]}" stroke-linejoin="round" stroke="${cols[k % cols.length]}" stroke-width="1.2"/>`).join("");
      return `<defs>${v.bite ? biteMask(id + "m", 80, 26) : ""}</defs><g ${v.bite ? `mask="url(#${id}m)"` : ""}>
        <path d="M50,15 Q66,14 76,26 Q87,38 84,54 Q82,72 66,81 Q50,88 34,81 Q17,72 16,54 Q15,34 30,22 Q39,15 50,15 Z" fill="${dough}" stroke="${dd}" stroke-width="1.5"/>
        ${dots([[44, 24], [70, 30], [26, 42], [76, 66], [28, 70], [58, 78]], dd, 1.3)}${chips}</g>`;
    },
  },
  {
    id: "gummy", one: "gummy bear", many: "gummy bears",
    variants: () => combos({ c: ["red", "orange", "lemon", "lime", "mint", "sky", "lavender", "pink"], deco: ["plain", "sugar", "heart"], ear: [true, false] }),
    draw(v) {
      const c = COL[v.c], d = shade(c, -0.3);
      const deco = v.deco === "sugar" ? dots([[42, 30], [58, 34], [44, 56], [56, 64], [50, 74], [38, 66], [62, 52], [30, 52], [70, 60]], "#fff", 1.4)
        : v.deco === "heart" ? `<path d="M50,72 L42,63 Q38,57 44,55 Q48,54 50,58 Q52,54 56,55 Q62,57 58,63 Z" fill="${shade(c, 0.45)}"/>` : "";
      return `<g fill="${c}" fill-opacity=".92" stroke="${d}" stroke-width="1.5">
        <circle cx="37" cy="18" r="6"/>${v.ear ? `<circle cx="63" cy="18" r="6"/>` : ""}
        <ellipse cx="31" cy="55" rx="7" ry="10" transform="rotate(30 31 55)"/><ellipse cx="69" cy="55" rx="7" ry="10" transform="rotate(-30 69 55)"/>
        <ellipse cx="37" cy="84" rx="9" ry="7"/><ellipse cx="63" cy="84" rx="9" ry="7"/>
        <ellipse cx="50" cy="63" rx="19" ry="22"/><circle cx="50" cy="31" r="15"/></g>
        <ellipse cx="50" cy="36" rx="6" ry="4.5" fill="${shade(c, 0.3)}"/><circle cx="50" cy="34" r="1.6" fill="#3b2416"/>
        <circle cx="44" cy="27" r="1.8" fill="#3b2416"/><circle cx="56" cy="27" r="1.8" fill="#3b2416"/>${deco}${shine(43, 52, 4, 8)}`;
    },
  },
  {
    id: "macaron", one: "macaron", many: "macarons",
    variants: () => combos({ c: SWEET, fill: ["cream", "choc", "jam", "same"], deco: ["plain", "drizzle", "dust"] }),
    draw(v) {
      const c = COL[v.c], d = shade(c, -0.25), f = { cream: COL.cream, choc: "#6b3f26", jam: "#c22f4b", same: shade(c, 0.45) }[v.fill];
      const shell = (y) => `<path d="M20,${y + 10} Q20,${y} 34,${y} L66,${y} Q80,${y} 80,${y + 10} Q80,${y + 16} 72,${y + 16} L28,${y + 16} Q20,${y + 16} 20,${y + 10} Z" fill="${c}" stroke="${d}" stroke-width="1.5"/>`;
      const feet = (y) => `<path d="M24,${y} ${Array.from({ length: 13 }, (_, k) => `Q${26 + k * 4},${y + 3} ${28 + k * 4},${y}`).join(" ")}" fill="none" stroke="${d}" stroke-width="1.3"/>`;
      const deco = v.deco === "drizzle" ? `<path d="M28,30 L36,24 L42,32 L50,24 L58,32 L64,24 L72,30" fill="none" stroke="${v.c === "lemon" ? "#6b3f26" : COL.white}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`
        : v.deco === "dust" ? dots([[32, 27], [44, 24], [56, 28], [66, 25], [38, 32], [62, 32], [50, 31]], shade(c, -0.4), 1.2) : "";
      return `${shell(53)}${feet(53)}<rect x="24" y="40" width="52" height="14" rx="5" fill="${f}" stroke="${shade(f, -0.25)}" stroke-width="1.2"/>
        ${shell(26)}${feet(41)}<g transform="translate(0 4)">${deco}</g>${shine(36, 31, 7, 2.5)}`;
    },
  },
];
export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];

export function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// a new pile: n different variants of one theme (not the last theme), each with a scatter slot,
// a small nudge off its spot and a tilt. Stored in the game so a reload shows the same pile.
export function makePile(n, notTheme, rnd = Math.random) {
  const pool = THEMES.filter((t) => t.id !== notTheme);
  const th = pool[Math.floor(rnd() * pool.length)];
  const vs = shuffle(th.variants(), rnd).slice(0, n);
  const slots = shuffle(Array.from({ length: n }, (_, k) => k), rnd);
  return { theme: th.id, items: vs.map((v, k) => ({ v, slot: slots[k], dx: +(rnd() * 0.3 - 0.15).toFixed(3), dy: +(rnd() * 0.3 - 0.15).toFixed(3), rot: Math.round(rnd() * 50 - 25) })) };
}
export function drawItem(themeId, v, uid) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${themeById(themeId).draw(v, "t" + uid)}</svg>`;
}
// the best grid for n items in a W x H box: columns, rows and the cell size
export function gridFor(n, W, H) {
  let best = { cols: 1, rows: n, cell: 0 };
  for (let cols = 2; cols <= n; cols++) {
    const rows = Math.ceil(n / cols), cell = Math.min(W / cols, H / rows);
    if (cell > best.cell + 0.01) best = { cols, rows, cell };
  }
  return best;
}
