/** Deterministic PRNG so SSR and client render identical circuit patterns */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Pt = [number, number];

export const toPath = (p: Pt[]) =>
  p.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

/** Vertical → 45° diagonal → vertical route between two points (PCB style). */
export function route45(a: Pt, b: Pt): Pt[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const diag = Math.min(Math.abs(dx), Math.abs(dy));
  const straight = (Math.abs(dy) - diag) / 2;
  const sy = Math.sign(dy) || 1;
  const p1: Pt = [a[0], a[1] + straight * sy];
  const p2: Pt = [a[0] + Math.sign(dx) * diag, p1[1] + diag * sy];
  return [a, p1, p2, [p2[0], b[1]], b];
}

/** Background traces: mostly vertical runs with 45° jogs and via endpoints. */
export function backgroundTraces(w: number, h: number, count: number, seed = 7) {
  const r = rng(seed);
  const traces: { d: string; end: Pt; start: Pt; flow: boolean; width: number }[] = [];
  for (let i = 0; i < count; i++) {
    let x = Math.round((r() * w) / 12) * 12;
    let y = r() * h;
    const pts: Pt[] = [[x, y]];
    const segs = 2 + Math.floor(r() * 4);
    for (let s = 0; s < segs; s++) {
      const run = 40 + r() * 180;
      y += run;
      pts.push([x, y]);
      if (r() < 0.7) {
        const jog = (r() < 0.5 ? -1 : 1) * (12 + Math.floor(r() * 4) * 12);
        x += jog;
        y += Math.abs(jog);
        pts.push([x, y]);
      }
    }
    traces.push({ d: toPath(pts), start: pts[0], end: pts[pts.length - 1], flow: r() < 0.22, width: r() < 0.2 ? 2.4 : 1.2 });
  }
  return traces;
}

/** Traces radiating from a centre, bending at 45° — used for the world transition. */
export function radialTraces(cx: number, cy: number, count: number, seed = 3) {
  const r = rng(seed);
  const out: { d: string; end: Pt; delay: number }[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + r() * 0.15;
    const r0 = 40 + r() * 30;
    const r1 = 120 + r() * 160;
    const start: Pt = [cx + Math.cos(a) * r0, cy + Math.sin(a) * r0];
    const mid: Pt = [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1];
    const turn = a + (r() < 0.5 ? -1 : 1) * (Math.PI / 4);
    const len2 = 80 + r() * 160;
    const bend: Pt = [mid[0] + Math.cos(turn) * len2, mid[1] + Math.sin(turn) * len2];
    const len3 = 200 + r() * 400;
    const end: Pt = [bend[0] + Math.cos(a) * len3, bend[1] + Math.sin(a) * len3];
    out.push({ d: toPath([start, mid, bend, end]), end, delay: r() * 0.35 });
  }
  return out;
}
