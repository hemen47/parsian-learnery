#!/usr/bin/env node
/**
 * Splits assets/newest.svg (a sheet with the five discipline illustrations, each
 * made of a few separate objects) into files per object:
 *
 *   public/disciplines/<scene>/<item>.svg        — tight viewBox around the object (reference copy)
 *   public/disciplines/<scene>/<item>.webp       — the object's still parts, pre-rendered. This is what
 *                                                   the page draws: phones move and blur a bitmap cheaply,
 *                                                   while a detailed SVG is re-rasterised on every change.
 *   public/disciplines/<scene>/<item>.parts.svg  — only the animated parts (LEDs, wifi arcs), drawn over
 *                                                   the bitmap so they keep animating
 *   lib/discipline-items.ts                      — where each object sits in its scene
 *
 * Any white panels / orange divider lines left on the sheet are dropped.
 * Coordinates are never re-based: every item file keeps the sheet's user space
 * (gradients are userSpaceOnUse) and only crops it with its viewBox.
 *
 *   node scripts/split-items.mjs           # write files
 *   node scripts/split-items.mjs --debug   # also write _debug.svg (tinted sheet) to check assignment
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const SRC = path.join(ROOT, "assets/newest.svg");
const OUT = path.join(ROOT, "public/disciplines");
const MANIFEST = path.join(ROOT, "lib/discipline-items.ts");
const DEBUG = process.argv.includes("--debug");
/** width / height of the frame every scene is composed in */
const ASPECT = 1.35;
/**
 * Pixel width of a whole scene frame in the bitmaps. The stage draws a frame at
 * most 660 CSS px wide, so this covers 2x screens at full size plus the 1.1x
 * "leaving" pop; phones draw it ~350 px wide, i.e. ~1050 px at 3x.
 */
const RASTER_FRAME_W = 1440;

/* ───────────── Scenes on the sheet (1536×1024) ─────────────
 * rect:  a unit belongs to the scene whose rect holds its bbox centre.
 * items: rules = [box, test?] — a path belongs to the first item with a rule
 *        whose box holds its bbox centre and whose colour test passes.
 *        depth: 0 = front … 1 = far back (blur, parallax, stacking order).
 *        idle: a gentle loop the stage plays while the scene is centred.
 */
const SCENES = {
  electronics: {
    rect: [0, 0, 500, 560],
    items: [
      { id: "led", rules: [[[340, 110, 450, 312]]], depth: 0.75, idle: "bob" },
      { id: "capacitor", rules: [[[325, 318, 435, 505]]], depth: 0.35, idle: "bob" },
      { id: "resistor", rules: [[[45, 425, 330, 515]]], depth: 0, idle: "tilt" },
      { id: "pcb", rules: [[[40, 145, 320, 420]]], depth: 0.2, idle: "float" },
    ],
  },
  civil: {
    rect: [500, 0, 1058, 560],
    items: [
      { id: "hook", rules: [[[870, 140, 975, 258]]], depth: 0.85, idle: "swing" },
      { id: "helmet", rules: [[[862, 425, 1055, 545], warm], [[862, 516, 1055, 545]]], depth: 0, idle: "bob" },
      { id: "blueprint", rules: [[[520, 395, 777, 535], (u) => sat(u) < 0.6]], depth: 0.1, idle: "float" },
      { id: "building", rules: [[[745, 240, 985, 525]]], depth: 0.45, idle: "none" },
      { id: "crane", rules: [[[570, 40, 975, 420]]], depth: 0.85, idle: "none" },
    ],
  },
  mechanical: {
    rect: [1058, 0, 1536, 560],
    items: [
      { id: "gear", rules: [[[1050, 125, 1272, 370]]], depth: 0.5, idle: "spin" },
      { id: "bearing", rules: [[[1365, 388, 1520, 545]]], depth: 0.15, idle: "float" },
      { id: "piston", rules: [[[1270, 125, 1480, 425]]], depth: 0.7, idle: "bob" },
      { id: "wrench", rules: [[[1090, 370, 1290, 545]]], depth: 0, idle: "tilt" },
    ],
  },
  computer: {
    rect: [0, 560, 785, 1024],
    items: [
      { id: "wifi", rules: [[[465, 570, 660, 715]]], depth: 0.9, idle: "bob" },
      { id: "server", rules: [[[565, 712, 750, 945]]], depth: 0.4, idle: "float" },
      { id: "globe", rules: [[[70, 610, 335, 870]]], depth: 0.6, idle: "float" },
      { id: "laptop", rules: [[[195, 730, 550, 955]]], depth: 0, idle: "bob" },
    ],
  },
  other: {
    rect: [785, 560, 1536, 1024],
    items: [
      { id: "bulb", rules: [[[895, 595, 1085, 800]], [[945, 795, 1030, 895]]], depth: 0.5, idle: "float" },
      { id: "molecule", rules: [[[800, 775, 1025, 960]]], depth: 0, idle: "tilt" },
      { id: "triangle", rules: [[[1255, 740, 1500, 965], warm], [[1335, 930, 1500, 970]], [[1350, 820, 1455, 915]]], depth: 0.1, idle: "bob" },
      { id: "compass", rules: [[[1115, 595, 1350, 955]]], depth: 0.7, idle: "tilt" },
    ],
  },
};

/** Inner part animations, kept inside an item's SVG (they run even in <img>). */
const PARTS = {
  "computer/wifi": [
    // arcs light up one after another, from the dot outwards
    { cls: "a0", box: [530, 655, 595, 712], anim: "ping 2.4s ease-in-out infinite" },
    { cls: "a1", box: [495, 615, 630, 668], anim: "ping 2.4s ease-in-out .25s infinite" },
    { cls: "a2", box: [465, 570, 660, 640], anim: "ping 2.4s ease-in-out .5s infinite" },
  ],
  "computer/server": [
    { cls: "led", test: (f) => { const c = hex(f); return !!c && c[1] > 150 && c[1] > c[0] + 40 && c[1] > c[2] + 40; }, anim: "blink 1.6s steps(1) infinite", stagger: true },
  ],
};
const KEYFRAMES = `
@keyframes ping{0%,100%{opacity:.35}35%{opacity:1}}
@keyframes blink{0%,55%{opacity:1}56%,100%{opacity:.3}}
`;

/* ───────────── helpers ───────────── */
function hex(f) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(f ?? "");
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

/** Representative colour of a unit: its fill, or the mean of its gradient's stops. */
function rgbOf(u) {
  if (u.rgb !== undefined) return u.rgb;
  let c = hex(u.fill);
  if (!c && u.kind === "path") {
    const id = /url\(#([\w-]+)\)/.exec(u.html)?.[1];
    const stops = [...(defs.get(id) ?? "").matchAll(/stop-color="([^"]+)"/g)].map((m) => hex(m[1])).filter(Boolean);
    if (stops.length) c = [0, 1, 2].map((k) => stops.reduce((s, x) => s + x[k], 0) / stops.length);
  }
  return (u.rgb = c);
}
function sat(u) {
  const c = rgbOf(u);
  if (!c) return 0;
  const mx = Math.max(...c), mn = Math.min(...c);
  return mx ? (mx - mn) / mx : 0;
}
/** yellow → orange, saturated (helmet, set square) */
function warm(u) {
  const c = rgbOf(u);
  if (!c) return false;
  const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx < 150 || (mx - mn) / mx < 0.4 || r !== mx) return false;
  const hue = (60 * (g - b)) / (mx - mn);
  return hue >= 12 && hue <= 65;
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
const centre = ([a, b, c, d]) => [(a + c) / 2, (b + d) / 2];
const contains = (r, [x, y]) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3];
const union = (bs) => bs.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity]);
const hull = (it) => union(it.rules.map(([b]) => b));
const inside = (b, r) => b[0] >= r[0] && b[1] >= r[1] && b[2] <= r[2] && b[3] <= r[3];
const r1 = (v) => Math.round(v * 10) / 10;
const r4 = (v) => Math.round(v * 1e4) / 1e4;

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
    // gradient-mesh block: clipPath followed by a nested <g> tree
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
    const fill = (/fill="([^"]+)"/.exec(line)?.[1] ?? "#000").toLowerCase();
    units.push({ html: line, bbox: pathBBox(d), fill: fill.startsWith("url") ? "url" : fill, kind: "path" });
  }
}

// sheet background panels and orange divider lines, if present
const isSheet = (u) => {
  const [a, b, c, d] = u.bbox;
  return u.fill === "#ed601f" || ((u.fill === "#fefefe" || u.fill === "#ffffff") && c - a > 400 && d - b > 400);
};
const refsOf = (s) => [...s.matchAll(/url\(#([\w-]+)\)|href="#([\w-]+)"/g)].map((m) => m[1] ?? m[2]);

/* ───────────── assign units to items ───────────── */
const buckets = new Map(); // "scene/item" -> units
for (const u of units) {
  if (isSheet(u)) continue;
  const c = centre(u.bbox);
  const scene = Object.entries(SCENES).find(([, s]) => contains(s.rect, c));
  const item = scene?.[1].items.find((it) => it.rules.some(([box, test]) => contains(box, c) && (!test || test(u))));
  if (!item) { console.warn("unassigned", u.fill, u.bbox.map(Math.round).join(",")); continue; }
  const key = `${scene[0]}/${item.id}`;
  if (!buckets.has(key)) buckets.set(key, []);
  buckets.get(key).push(u);
}

/* ───────────── write ───────────── */
const TINT = ["#ff2d55", "#0a84ff", "#ff9f0a", "#30d158", "#bf5af2"];
const debugBody = [];
const manifest = {};

for (const [scene, { items }] of Object.entries(SCENES)) {
  fs.rmSync(path.join(OUT, scene), { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, scene), { recursive: true });
  const prefix = scene.slice(0, 2);
  const placed = [];

  for (const [k, item] of items.entries()) {
    const key = `${scene}/${item.id}`;
    const mine = buckets.get(key) ?? [];
    // a stray path with an over-estimated bbox must not blow up the crop
    const h = hull(item);
    const bb = union(mine.map((u) => u.bbox).filter((b) => inside(b, [h[0] - 30, h[1] - 30, h[2] + 30, h[3] + 30])));
    const pad = 4;
    const vb = [bb[0] - pad, bb[1] - pad, bb[2] - bb[0] + pad * 2, bb[3] - bb[1] + pad * 2];

    const parts = PARTS[key] ?? [];
    const animated = new Set();
    const body = mine.map((u, i) => {
      if (DEBUG) debugBody.push(u.html.replace(/^<path/, `<path style="fill:${TINT[k % TINT.length]};opacity:.55"`));
      if (u.kind !== "path") return u.html;
      const p = parts.find((p) => (!p.box || inside(u.bbox, p.box)) && (!p.test || p.test(u.fill)));
      if (!p) return u.html;
      const delay = p.stagger ? `;animation-delay:${((i * 0.37) % 1.6).toFixed(2)}s` : "";
      const html = u.html.replace(/^<path/, `<path class="${p.cls}" style="animation:${p.anim}${delay}"`);
      animated.add(html);
      return html;
    });

    const svgOf = (lines, withStyle) => {
      const needed = new Set();
      const queue = refsOf(lines.join("\n"));
      while (queue.length) {
        const id = queue.pop();
        if (needed.has(id) || !defs.has(id)) continue;
        needed.add(id);
        queue.push(...refsOf(defs.get(id)));
      }
      const style = withStyle ? `<style>${KEYFRAMES.trim()}\n@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>\n` : "";
      return (
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.map(r1).join(" ")}" width="${r1(vb[2])}" height="${r1(vb[3])}">\n` +
        style +
        `<defs>\n${[...needed].map((id) => defs.get(id)).join("\n")}\n</defs>\n` +
        lines.join("\n") +
        `\n</svg>\n`
      )
        // scoped ids, in case a file is ever inlined next to another
        .replace(/\sid="([\w-]+)"/g, ` id="${prefix}${item.id}-$1"`)
        .replace(/url\(#([\w-]+)\)/g, `url(#${prefix}${item.id}-$1)`)
        .replace(/href="#([\w-]+)"/g, `href="#${prefix}${item.id}-$1"`)
        .replace(/\sdata-index="\d+"/g, "");
    };

    const svg = svgOf(body, parts.length > 0);
    fs.writeFileSync(path.join(OUT, scene, `${item.id}.svg`), svg);
    // the bitmap holds everything that never moves; animated parts go to a small overlay
    const still = animated.size ? svgOf(body.filter((l) => !animated.has(l)), false) : svg;
    const overlay = animated.size ? svgOf(body.filter((l) => animated.has(l)), true) : null;
    if (overlay) fs.writeFileSync(path.join(OUT, scene, `${item.id}.parts.svg`), overlay);
    const z = mine.reduce((s, u) => s + units.indexOf(u), 0) / Math.max(1, mine.length);
    placed.push({ item, vb, z, n: mine.length, kb: svg.length / 1024, still, overlay: !!overlay });
  }

  // compose in a frame of a shared aspect ratio, centred on the scene's content
  const all = union(placed.map((p) => [p.vb[0], p.vb[1], p.vb[0] + p.vb[2], p.vb[1] + p.vb[3]]));
  const fw = Math.max(all[2] - all[0], (all[3] - all[1]) * ASPECT), fh = fw / ASPECT;
  const fx = (all[0] + all[2]) / 2 - fw / 2, fy = (all[1] + all[3]) / 2 - fh / 2;

  // one scale per scene, so all of a scene's bitmaps share a pixel density
  const k = RASTER_FRAME_W / fw;
  for (const p of placed) {
    // render straight at the target size (no resampling): the SVG's width attribute is r1(vb[2])
    const sw = r1(p.vb[2]);
    const W = Math.round(sw * k);
    const png = await sharp(Buffer.from(p.still), { density: (72 * W) / sw }).resize({ width: W }).png().toBuffer();
    // near-lossless keeps edges exact; plain lossy only where near-lossless would be much heavier (gradient meshes)
    const exact = await sharp(png).webp({ nearLossless: true, quality: 60, effort: 6 }).toBuffer();
    const lossy = await sharp(png).webp({ quality: 92, alphaQuality: 100, effort: 6, smartSubsample: true }).toBuffer();
    const best = exact.length <= lossy.length * 1.5 ? exact : lossy;
    fs.writeFileSync(path.join(OUT, scene, `${p.item.id}.webp`), best);
    p.webKb = best.length / 1024;
  }

  // back to front: deepest first, the sheet's paint order breaks ties (hook over crane)
  placed.sort((a, b) => b.item.depth - a.item.depth || a.z - b.z);
  manifest[scene] = placed.map(({ item, vb, overlay }) => ({
    id: item.id,
    src: `/disciplines/${scene}/${item.id}.webp`,
    ...(overlay ? { parts: `/disciplines/${scene}/${item.id}.parts.svg` } : {}),
    x: r4((vb[0] - fx) / fw),
    y: r4((vb[1] - fy) / fh),
    w: r4(vb[2] / fw),
    h: r4(vb[3] / fh),
    depth: item.depth,
    idle: item.idle,
  }));
  console.log(scene.padEnd(11), placed.map((p) => `${p.item.id}:${p.n}/${p.kb.toFixed(0)}KB→${p.webKb.toFixed(0)}KB`).join("  "));
}

fs.writeFileSync(
  MANIFEST,
  `// Generated by scripts/split-items.mjs from assets/newest.svg — do not edit by hand.
import type { DisciplineId } from "./data";

export type ItemIdle = "float" | "bob" | "tilt" | "swing" | "spin" | "none";

/** width / height of the frame every scene is composed in */
export const SCENE_ASPECT = ${ASPECT};

/** One object of a discipline scene. x/w are fractions of the frame's width, y/h of its height. */
export type SceneItem = {
  id: string;
  /** pre-rendered bitmap of the object's still parts */
  src: string;
  /** the object's animated parts (SVG with CSS keyframes), drawn over src */
  parts?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0 = front … 1 = far back */
  depth: number;
  idle: ItemIdle;
};

/** Items back to front. */
export const sceneItems: Record<DisciplineId, SceneItem[]> = {
${Object.entries(manifest)
  .map(([k, items]) => `  ${k}: [\n${items.map((it) => `    ${JSON.stringify(it).replace(/"(\w+)":/g, "$1: ").replace(/,(?=\w+:)/g, ", ")},`).join("\n")}\n  ],`)
  .join("\n")}
};
`,
);

if (DEBUG) {
  const boxes = Object.values(SCENES).flatMap((s) => s.items.flatMap((it) => it.rules.map(([b]) => `<rect x="${b[0]}" y="${b[1]}" width="${b[2] - b[0]}" height="${b[3] - b[1]}" fill="none" stroke="#000" stroke-dasharray="4 4"/>`)));
  const dbg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 1024"><rect width="1536" height="1024" fill="#fff"/>\n<defs>${[...defs.values()].join("\n")}</defs>\n${debugBody.join("\n")}\n${boxes.join("\n")}</svg>`;
  fs.writeFileSync(path.join(process.env.DEBUG_OUT ?? OUT, "_debug.svg"), dbg);
}
