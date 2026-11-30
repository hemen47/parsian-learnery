#!/usr/bin/env node
/**
 * Splits public/new.svg (one sheet with all five discipline illustrations) into
 * one SVG per discipline under public/disciplines/, and tags the paths of
 * animatable parts (LED, crane hook, gear, wifi, …) with CSS classes.
 *
 * Each animated path keeps its original paint order — parts are never regrouped —
 * so z-order stays exactly as drawn. Every path of a part gets the same CSS
 * transform with a shared transform-origin given in the sheet's own coordinates,
 * which is why the scene viewBox is only cropped, never re-based.
 *
 *   node scripts/split-disciplines.mjs          # write public/disciplines/*.svg
 *   node scripts/split-disciplines.mjs --debug  # tint each part so boxes can be checked
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const SRC = path.join(ROOT, "public/new.svg");
const OUT = path.join(ROOT, "public/disciplines");
const DEBUG = process.argv.includes("--debug");

/* ───────────── Scene layout on the sheet (1536×1024) ───────────── */
// A unit belongs to the scene whose rectangle contains its bbox centre.
const SCENES = {
  electronics: { prefix: "e", rect: [0, 0, 770, 535] },
  civil: { prefix: "c", rect: [770, 0, 1536, 535] },
  mechanical: { prefix: "m", rect: [0, 535, 525, 1024] },
  computer: { prefix: "k", rect: [525, 535, 1035, 1024] },
  other: { prefix: "o", rect: [1035, 535, 1536, 1024] },
};

/* ───────────── Animated parts ─────────────
 * box:    a path belongs to the part when its bbox lies fully inside this box
 * test:   optional extra filter on the path's fill (hex string, or "url")
 * origin: pivot in sheet coordinates
 * anim:   CSS animation shorthand (keyframes are defined below)
 * glow:   optional soft light drawn behind the scene at [cx, cy, r, color]
 */
const isGreen = (f) => {
  const rgb = hex(f);
  if (!rgb) return f === "url";
  const [r, g, b] = rgb;
  return g > r && g > b + 25 && r > 40; // yellow-green foliage, not the teal PCB
};
const PARTS = {
  electronics: [
    { name: "led", box: [370, 70, 475, 250], origin: [422, 240], anim: "dip 3.2s ease-in-out infinite", glow: [422, 128, 78, "#ffc83d"] },
    { name: "tree-a", box: [150, 255, 255, 410], test: isGreen, origin: [205, 405], anim: "sway 4.6s ease-in-out infinite" },
    { name: "tree-b", box: [525, 190, 610, 250], test: isGreen, origin: [568, 245], anim: "sway 5.2s ease-in-out -1.2s infinite" },
    { name: "tree-c", box: [635, 270, 695, 410], test: isGreen, origin: [665, 405], anim: "sway 4.2s ease-in-out -2s infinite" },
    { name: "tree-d", box: [605, 390, 730, 490], test: isGreen, origin: [668, 485], anim: "sway 5.6s ease-in-out -.6s infinite" },
  ],
  civil: [
    { name: "hook", box: [1170, 135, 1265, 265], origin: [1216, 140], anim: "swing 3.8s ease-in-out infinite" },
    { name: "tree-a", box: [885, 295, 960, 395], test: isGreen, origin: [922, 390], anim: "sway 4.8s ease-in-out infinite" },
    { name: "tree-b", box: [825, 375, 925, 475], test: isGreen, origin: [875, 470], anim: "sway 5.4s ease-in-out -1.4s infinite" },
    { name: "tree-c", box: [1355, 335, 1445, 470], test: isGreen, origin: [1400, 465], anim: "sway 4.4s ease-in-out -2.2s infinite" },
  ],
  mechanical: [
    { name: "tree-a", box: [55, 780, 135, 880], test: isGreen, origin: [95, 875], anim: "sway 4.6s ease-in-out infinite" },
    { name: "tree-b", box: [85, 835, 200, 905], test: isGreen, origin: [140, 900], anim: "sway 5.2s ease-in-out -1.6s infinite" },
    { name: "gear", box: [85, 580, 340, 835], origin: [212, 718], anim: "rock 3.4s ease-in-out infinite" },
    { name: "piston", box: [365, 630, 490, 790], origin: [428, 700], anim: "dip 1.6s ease-in-out infinite" },
  ],
  computer: [
    { name: "wifi-1", box: [770, 610, 800, 645], origin: [786, 630], anim: "ping 2.4s ease-in-out infinite" },
    { name: "wifi-2", box: [745, 578, 828, 640], origin: [786, 630], anim: "ping 2.4s ease-in-out .2s infinite" },
    { name: "wifi-3", box: [728, 560, 845, 610], origin: [786, 630], anim: "ping 2.4s ease-in-out .4s infinite" },
    { name: "cloud", box: [810, 590, 965, 685], origin: [885, 640], anim: "drift 7s ease-in-out infinite" },
    { name: "code", box: [665, 735, 800, 840], test: (f) => f !== "url" && !isDark(f), origin: [730, 790], anim: "type 3s steps(1) infinite", stagger: "y" },
    { name: "leds", box: [948, 695, 985, 865], test: (f) => { const c = hex(f); return !!c && c[1] > 150 && c[1] > c[0] + 30; }, origin: [965, 780], anim: "blink 1.8s steps(1) infinite", stagger: "y" },
    { name: "tree-a", box: [545, 775, 625, 905], test: isGreen, origin: [585, 900], anim: "sway 4.8s ease-in-out infinite" },
    { name: "tree-b", box: [950, 820, 1012, 905], test: isGreen, origin: [980, 900], anim: "sway 5s ease-in-out -1.8s infinite" },
  ],
  other: [
    { name: "bulb", box: [1160, 570, 1320, 795], origin: [1240, 790], anim: "breathe 3s ease-in-out infinite", glow: [1240, 648, 110, "#ffd24a"] },
    { name: "atom", box: [1070, 680, 1200, 820], origin: [1135, 750], anim: "rock 5s ease-in-out infinite" },
    { name: "tree-a", box: [1055, 820, 1150, 915], test: isGreen, origin: [1100, 910], anim: "sway 4.6s ease-in-out infinite" },
    { name: "tree-b", box: [1420, 830, 1485, 915], test: isGreen, origin: [1452, 910], anim: "sway 5.2s ease-in-out -1.3s infinite" },
  ],
};

/** Twinkling four-point sparkles in empty sky: [x, y, size, color, delay] */
const SPARKLES = {
  electronics: [[300, 150, 11, "#ffc83d", 0], [515, 165, 7, "#58d6a0", 1.1], [705, 225, 9, "#7cc8ff", 0.5]],
  civil: [[1300, 95, 10, "#ffc83d", 0], [865, 195, 7, "#7cc8ff", 0.8], [1450, 245, 8, "#ffb341", 1.5]],
  mechanical: [[365, 595, 10, "#ffc83d", 0], [62, 640, 7, "#ff9f87", 0.9], [492, 585, 7, "#7cc8ff", 1.6]],
  computer: [[640, 588, 8, "#7cc8ff", 0.3], [995, 640, 10, "#ffc83d", 1.2], [562, 700, 6, "#a99cff", 0]],
  other: [[1112, 620, 10, "#ffc83d", 0], [1335, 560, 7, "#7cc8ff", 1], [1488, 700, 8, "#ff8fc0", 0.6]],
};
const star = (x, y, r) => `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;

const KEYFRAMES = `
@keyframes dip{0%,100%{transform:translateY(0)}50%{transform:translateY(5px)}}
@keyframes breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}
@keyframes sway{0%,100%{transform:rotate(-1.6deg)}50%{transform:rotate(1.6deg)}}
@keyframes swing{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes ping{0%,100%{opacity:.25;transform:scale(.94)}40%{opacity:1;transform:scale(1)}}
@keyframes drift{0%,100%{transform:translateX(-10px)}50%{transform:translateX(12px)}}
@keyframes type{0%{opacity:.15}12%,100%{opacity:1}}
@keyframes blink{0%,60%{opacity:1}61%,100%{opacity:.25}}
@keyframes rock{0%,100%{transform:rotate(-2.5deg)}50%{transform:rotate(2.5deg)}}
@keyframes twinkle{0%,100%{opacity:0;transform:scale(.3) rotate(0)}45%{opacity:1;transform:scale(1) rotate(45deg)}70%{opacity:0;transform:scale(.4) rotate(90deg)}}
@keyframes glow{0%,100%{opacity:.45;transform:scale(.9)}50%{opacity:1;transform:scale(1.08)}}
`;

/* ───────────── helpers ───────────── */
function hex(f) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(f ?? "");
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function isDark(f) {
  const c = hex(f);
  return !!c && c[0] + c[1] + c[2] < 220;
}

/** Bounding box of an SVG path's points and control points (a safe over-estimate). */
function pathBBox(d) {
  const toks = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (px, py) => { x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); };
  const n = () => parseFloat(toks[i++]);
  const ARGS = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
    const lc = cmd.toLowerCase(), rel = cmd !== cmd.toUpperCase();
    if (lc === "z") { x = sx; y = sy; continue; }
    if (i >= toks.length) break;
    const a = Array.from({ length: ARGS[lc] }, n);
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (lc === "h") x = a[0] + (rel ? x : 0);
    else if (lc === "v") y = a[0] + (rel ? y : 0);
    else if (lc === "a") { x = a[5] + ox; y = a[6] + oy; add(x - a[0], y - a[1]); add(x + a[0], y + a[1]); }
    else {
      for (let k = 0; k < a.length - 2; k += 2) add(a[k] + ox, a[k + 1] + oy);
      x = a[a.length - 2] + ox; y = a[a.length - 1] + oy;
    }
    add(x, y);
    if (lc === "m") { sx = x; sy = y; cmd = rel ? "l" : "L"; }
  }
  return [x0, y0, x1, y1];
}
const inside = (b, r) => b[0] >= r[0] && b[1] >= r[1] && b[2] <= r[2] && b[3] <= r[3];

/* ───────────── parse the sheet ───────────── */
const lines = fs.readFileSync(SRC, "utf8").split(/\r?\n/);
const defs = new Map();
const units = [];
for (let li = 0; li < lines.length; li++) {
  const line = lines[li].trim();
  let m;
  if ((m = /^<(linearGradient|radialGradient|mask)\s+id="([^"]+)"/.exec(line))) {
    defs.set(m[2], line);
  } else if (line.startsWith("<clipPath")) {
    // A gradient-mesh block: clipPath followed by a nested <g> tree.
    const block = [line];
    let depth = 0;
    do {
      const l = lines[++li].trim();
      block.push(l);
      depth += (l.match(/<g[\s>]/g) ?? []).length - (l.match(/<\/g>/g) ?? []).length;
    } while (depth > 0);
    const d = /\sd="([^"]+)"/.exec(line)[1];
    units.push({ html: block.join("\n"), bbox: pathBBox(d), fill: "url", kind: "block" });
  } else if (line.startsWith("<path")) {
    const d = /\sd="([^"]+)"/.exec(line)[1];
    const fill = /fill="([^"]+)"/.exec(line)?.[1] ?? "#000";
    units.push({ html: line, bbox: pathBBox(d), fill: fill.startsWith("url") ? "url" : fill.toLowerCase(), kind: "path" });
  }
}

const refsOf = (s) => [...s.matchAll(/url\(#([\w-]+)\)|href="#([\w-]+)"/g)].map((m) => m[1] ?? m[2]);

/* ───────────── write each scene ───────────── */
fs.mkdirSync(OUT, { recursive: true });
const DEBUG_TINT = ["#ff2d55", "#0a84ff", "#ff9f0a", "#30d158", "#bf5af2", "#64d2ff", "#ffd60a", "#ac8e68"];

for (const [scene, { prefix, rect }] of Object.entries(SCENES)) {
  const mine = units.filter(({ bbox: [a, b, c, d] }) => {
    const cx = (a + c) / 2, cy = (b + d) / 2;
    const big = c - a > 900 || d - b > 700; // stray full-sheet background shapes
    return !big && cx >= rect[0] && cx < rect[2] && cy >= rect[1] && cy < rect[3];
  });

  // crop: square viewBox around the scene, with headroom for the motion
  const bb = mine.reduce((acc, u) => [Math.min(acc[0], u.bbox[0]), Math.min(acc[1], u.bbox[1]), Math.max(acc[2], u.bbox[2]), Math.max(acc[3], u.bbox[3])], [Infinity, Infinity, -Infinity, -Infinity]);
  const side = Math.max(bb[2] - bb[0], bb[3] - bb[1]) + 12;
  const vx = (bb[0] + bb[2]) / 2 - side / 2, vy = (bb[1] + bb[3]) / 2 - side / 2;

  // tag parts
  const parts = PARTS[scene];
  const counts = Object.fromEntries(parts.map((p) => [p.name, 0]));
  const body = mine.map((u) => {
    if (u.kind !== "path") return u.html;
    const part = parts.find((p) => inside(u.bbox, p.box) && (!p.test || p.test(u.fill)));
    if (!part) return u.html;
    counts[part.name]++;
    const style = [];
    if (part.stagger === "y") style.push(`animation-delay:${(((u.bbox[1] - part.box[1]) / (part.box[3] - part.box[1])) * 1.6).toFixed(2)}s`);
    if (DEBUG) style.push(`fill:${DEBUG_TINT[parts.indexOf(part) % DEBUG_TINT.length]}`);
    const attrs = ` class="${prefix}-${part.name}"` + (style.length ? ` style="${style.join(";")}"` : "");
    return u.html.replace(/^<path/, `<path${attrs}`);
  });

  // glows sit behind everything
  const glows = parts.filter((p) => p.glow).map((p) => {
    const [cx, cy, r, color] = p.glow;
    const gid = `${prefix}-glow-${p.name}`;
    return `<radialGradient id="${gid}"><stop offset="0" stop-color="${color}" stop-opacity=".75"/><stop offset=".45" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>` +
      `<circle class="${prefix}-glow" cx="${cx}" cy="${cy}" r="${r}" fill="url(#${gid})" style="transform-origin:${cx}px ${cy}px"/>`;
  });

  const sparkles = SPARKLES[scene].map(([x, y, r, color, delay]) =>
    `<path class="${prefix}-spark" d="${star(x, y, r)}" fill="${color}" style="transform-origin:${x}px ${y}px;animation-delay:${delay}s"/>`,
  );

  // collect the defs this scene uses (recursively — masks reference gradients)
  const needed = new Set();
  const queue = refsOf(body.join("\n"));
  while (queue.length) {
    const id = queue.pop();
    if (needed.has(id) || !defs.has(id)) continue;
    needed.add(id);
    queue.push(...refsOf(defs.get(id)));
  }

  const css = parts
    .map((p) => `.${prefix}-${p.name}{transform-box:view-box;transform-origin:${p.origin[0]}px ${p.origin[1]}px;animation:${prefix}-${p.anim}}`)
    .join("\n");
  const kf = KEYFRAMES.trim().replace(/@keyframes (\w+)/g, `@keyframes ${prefix}-$1`);
  const style = `<style>
${css}
.${prefix}-glow{transform-box:view-box;animation:${prefix}-glow 3s ease-in-out infinite}
.${prefix}-spark{transform-box:view-box;opacity:0;animation:${prefix}-twinkle 2.8s ease-in-out infinite}
${kf}
@media (prefers-reduced-motion:reduce){[class^="${prefix}-"]{animation:none!important}}
</style>`;

  let svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${side.toFixed(1)} ${side.toFixed(1)}" class="disc-${scene}">`,
    style,
    `<defs>\n${[...needed].map((id) => defs.get(id)).join("\n")}\n</defs>`,
    ...glows,
    ...body,
    ...sparkles,
    `</svg>`,
  ].join("\n");

  // scope every id so several scenes can live inline on one page
  svg = svg
    .replace(/\sid="([\w-]+)"/g, (s, id) => (id.startsWith(`${prefix}-`) ? s : ` id="${prefix}-${id}"`))
    .replace(/url\(#([\w-]+)\)/g, (s, id) => (id.startsWith(`${prefix}-`) ? s : `url(#${prefix}-${id})`))
    .replace(/href="#([\w-]+)"/g, (s, id) => (id.startsWith(`${prefix}-`) ? s : `href="#${prefix}-${id}"`))
    .replace(/\sdata-index="\d+"/g, "");

  fs.writeFileSync(path.join(OUT, `${scene}.svg`), svg);
  console.log(
    `${scene.padEnd(11)} ${String(mine.length).padStart(4)} units  ${(svg.length / 1024).toFixed(0).padStart(4)} KB  ` +
      Object.entries(counts).map(([k, v]) => `${k}:${v}`).join(" "),
  );
}
console.log(`unassigned: ${units.length - Object.values(SCENES).reduce((n, { rect }) => n + units.filter(({ bbox: [a, b, c, d] }) => { const cx = (a + c) / 2, cy = (b + d) / 2; return cx >= rect[0] && cx < rect[2] && cy >= rect[1] && cy < rect[3]; }).length, 0)}`);
