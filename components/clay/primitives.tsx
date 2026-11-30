"use client";

import { useId } from "react";

/* ─── colour + projection helpers ─── */

export function shade(hex: string, amt: number) {
  // amt > 0 → toward white, amt < 0 → toward black
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const t = amt > 0 ? 255 : 0;
  const p = Math.abs(amt);
  const mix = (c: number) => Math.round(c + (t - c) * p);
  return `#${((1 << 24) | (mix(r) << 16) | (mix(g) << 8) | mix(b)).toString(16).slice(1)}`;
}

const C = 0.866;
const S = 0.5;
/** Isometric projection of a 3D point (x right-back, y left-back, z up) */
export const iso = (x: number, y: number, z: number): [number, number] => [
  (x - y) * C,
  (x + y) * S - z,
];

const pts = (p: [number, number][]) => p.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");

export function useSvgId(prefix: string) {
  return `${prefix}${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

/* ─── primitives ─── */

type BoxProps = {
  x?: number;
  y?: number;
  z?: number;
  w: number;
  d: number;
  h: number;
  color: string;
  /** rounded clay edges via stroke-join */
  round?: number;
  ox?: number;
  oy?: number;
  topColor?: string;
};

/** Soft clay box in isometric space. ox/oy shift the projected result in screen space. */
export function IsoBox({ x = 0, y = 0, z = 0, w, d, h, color, round = 5, ox = 0, oy = 0, topColor }: BoxProps) {
  const P = (a: number, b: number, c: number) => {
    const [sx, sy] = iso(a, b, c);
    return [sx + ox, sy + oy] as [number, number];
  };
  const top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
  const front = [P(x, y + d, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x, y + d, z)];
  const side = [P(x + w, y, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x + w, y, z)];
  const t = topColor ?? shade(color, 0.28);
  const f = color;
  const s = shade(color, -0.18);
  return (
    <g strokeLinejoin="round">
      <polygon points={pts(front)} fill={f} stroke={f} strokeWidth={round} />
      <polygon points={pts(side)} fill={s} stroke={s} strokeWidth={round} />
      <polygon points={pts(top)} fill={t} stroke={t} strokeWidth={round} />
      {/* specular rim */}
      <polyline
        points={pts([top[3], top[0], top[1]])}
        fill="none"
        stroke="#fff"
        strokeOpacity={0.55}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
    </g>
  );
}

export function Sphere({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  const id = useSvgId("sph");
  return (
    <g>
      <defs>
        <radialGradient id={id} cx="36%" cy="30%" r="75%">
          <stop offset="0%" stopColor={shade(color, 0.7)} />
          <stop offset="38%" stopColor={shade(color, 0.12)} />
          <stop offset="100%" stopColor={shade(color, -0.3)} />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id})`} />
      <ellipse cx={cx - r * 0.32} cy={cy - r * 0.38} rx={r * 0.22} ry={r * 0.13} fill="#fff" opacity={0.75} transform={`rotate(-30 ${cx - r * 0.32} ${cy - r * 0.38})`} />
    </g>
  );
}

/** Upright cylinder in isometric space; (cx, cy) is the top-face centre in screen space */
export function Cylinder({ cx, cy, r, h, color }: { cx: number; cy: number; r: number; h: number; color: string }) {
  const id = useSvgId("cyl");
  const rx = r * 1.2247;
  const ry = r * 0.7071;
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor={shade(color, 0.25)} />
          <stop offset="45%" stopColor={color} />
          <stop offset="100%" stopColor={shade(color, -0.35)} />
        </linearGradient>
      </defs>
      <path
        d={`M ${cx - rx} ${cy} L ${cx - rx} ${cy + h} A ${rx} ${ry} 0 0 0 ${cx + rx} ${cy + h} L ${cx + rx} ${cy} Z`}
        fill={`url(#${id})`}
      />
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={shade(color, 0.35)} />
      <ellipse cx={cx - rx * 0.25} cy={cy - ry * 0.2} rx={rx * 0.45} ry={ry * 0.35} fill="#fff" opacity={0.35} />
    </g>
  );
}

/** Horizontal capsule — resistors, LEDs, pills */
export function Capsule({
  cx,
  cy,
  len,
  r,
  color,
  bands = [],
  angle = 0,
  leads,
}: {
  cx: number;
  cy: number;
  len: number;
  r: number;
  color: string;
  bands?: string[];
  angle?: number;
  leads?: string;
}) {
  const id = useSvgId("cap");
  const x0 = cx - len / 2;
  return (
    <g transform={`rotate(${angle} ${cx} ${cy})`}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={shade(color, 0.55)} />
          <stop offset="40%" stopColor={color} />
          <stop offset="100%" stopColor={shade(color, -0.32)} />
        </linearGradient>
      </defs>
      {leads && (
        <line x1={x0 - r * 1.6} y1={cy} x2={x0 + len + r * 1.6} y2={cy} stroke={leads} strokeWidth={r * 0.28} strokeLinecap="round" />
      )}
      <rect x={x0} y={cy - r} width={len} height={r * 2} rx={r} fill={`url(#${id})`} />
      {bands.map((b, i) => (
        <rect
          key={i}
          x={x0 + len * (0.24 + i * 0.16)}
          y={cy - r}
          width={len * 0.075}
          height={r * 2}
          fill={b}
          opacity={0.92}
        />
      ))}
      <rect x={x0 + r * 0.6} y={cy - r * 0.72} width={len - r * 1.2} height={r * 0.32} rx={r * 0.16} fill="#fff" opacity={0.45} />
    </g>
  );
}

export function gearPath(cx: number, cy: number, rOuter: number, rInner: number, teeth: number, hole: number) {
  const step = (Math.PI * 2) / teeth;
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const p = [
      [a - step * 0.28, rInner],
      [a - step * 0.16, rOuter],
      [a + step * 0.16, rOuter],
      [a + step * 0.28, rInner],
      [a + step * 0.72, rInner],
    ] as const;
    p.forEach(([ang, rad], j) => {
      const x = cx + Math.cos(ang) * rad;
      const y = cy + Math.sin(ang) * rad;
      d += `${i === 0 && j === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)} `;
    });
  }
  d += "Z ";
  // hole (counter-clockwise for evenodd)
  d += `M ${cx + hole} ${cy} A ${hole} ${hole} 0 1 0 ${cx - hole} ${cy} A ${hole} ${hole} 0 1 0 ${cx + hole} ${cy} Z`;
  return d;
}

/** Extruded clay gear, spinning around its own centre */
export function Gear({
  cx,
  cy,
  r,
  teeth,
  color,
  depth = 9,
  spin = 1,
  duration = 14,
}: {
  cx: number;
  cy: number;
  r: number;
  teeth: number;
  color: string;
  depth?: number;
  spin?: 1 | -1;
  duration?: number;
}) {
  const id = useSvgId("gear");
  const d = gearPath(cx, cy, r, r * 0.8, teeth, r * 0.26);
  const anim = (
    <animateTransform
      attributeName="transform"
      type="rotate"
      from={`0 ${cx} ${cy}`}
      to={`${360 * spin} ${cx} ${cy}`}
      dur={`${duration}s`}
      repeatCount="indefinite"
    />
  );
  return (
    <g>
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor={shade(color, 0.5)} />
          <stop offset="55%" stopColor={color} />
          <stop offset="100%" stopColor={shade(color, -0.2)} />
        </radialGradient>
      </defs>
      <g transform={`translate(0 ${depth})`}>
        <path d={d} fill={shade(color, -0.35)} fillRule="evenodd" stroke={shade(color, -0.35)} strokeWidth={3} strokeLinejoin="round">
          {anim}
        </path>
      </g>
      <path d={d} fill={`url(#${id})`} fillRule="evenodd" stroke={shade(color, 0.1)} strokeWidth={3} strokeLinejoin="round">
        {anim}
      </path>
      <circle cx={cx} cy={cy} r={r * 0.4} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />
    </g>
  );
}

/** Soft contact shadow under floating objects */
export function ContactShadow({ cx, cy, rx, ry, opacity = 0.18 }: { cx: number; cy: number; rx: number; ry: number; opacity?: number }) {
  const id = useSvgId("shadow");
  return (
    <g>
      <defs>
        <radialGradient id={id}>
          <stop offset="0%" stopColor="#1e1b2e" stopOpacity={opacity} />
          <stop offset="100%" stopColor="#1e1b2e" stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id})`} />
    </g>
  );
}
