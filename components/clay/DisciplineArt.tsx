"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import type { CourseIcon, DisciplineId } from "@/lib/data";
import { Capsule, ContactShadow, Cylinder, Gear, IsoBox, Sphere, iso, shade, useSvgId } from "./primitives";

/** A small object orbiting the hero; only fully visible when the parent is focused. */
function Satellite({
  children,
  focus,
  delay = 0,
  amp = 7,
  dur = 4.2,
  spin = 0,
}: {
  children: ReactNode;
  focus: boolean;
  delay?: number;
  amp?: number;
  dur?: number;
  spin?: number;
}) {
  return (
    <motion.g
      initial={false}
      animate={{ opacity: focus ? 1 : 0, scale: focus ? 1 : 0.4 }}
      transition={{ type: "spring", stiffness: 160, damping: 18, delay: focus ? delay : 0 }}
      style={{ transformBox: "fill-box", transformOrigin: "center" }}
    >
      <motion.g
        animate={{ y: [0, -amp, 0], rotate: spin ? [0, spin, 0] : 0 }}
        transition={{ duration: dur, repeat: Infinity, ease: "easeInOut", delay }}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
      >
        {children}
      </motion.g>
    </motion.g>
  );
}

const line = (p: [number, number, number][], oy = 0) =>
  p.map(([x, y, z]) => iso(x, y, z)).map(([a, b]) => `${a.toFixed(1)},${(b + oy).toFixed(1)}`).join(" ");

/* ───────────── Electronics ───────────── */
function Electronics({ focus }: { focus: boolean }) {
  const oy = 14;
  const copper = "#f2c25b";
  return (
    <>
      <ContactShadow cx={0} cy={72} rx={84} ry={16} />
      <IsoBox x={-55} y={-45} w={110} d={90} h={8} color="#1b9a69" ox={0} oy={oy} topColor="#2cc488" />
      {/* copper traces */}
      <g fill="none" stroke={copper} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" opacity={0.95}>
        <polyline points={line([[-48, -38, 8.2], [-48, 0, 8.2], [-22, 0, 8.2]], oy)} />
        <polyline points={line([[22, -10, 8.2], [44, -10, 8.2], [44, 30, 8.2]], oy)} />
        <polyline points={line([[0, 22, 8.2], [0, 36, 8.2], [-30, 36, 8.2]], oy)} />
        <polyline points={line([[-10, -22, 8.2], [-10, -38, 8.2], [30, -38, 8.2]], oy)} />
      </g>
      {[[-48, -38], [-30, 36], [44, 30], [30, -38]].map(([x, y], i) => {
        const [sx, sy] = iso(x, y, 8.2);
        return <ellipse key={i} cx={sx} cy={sy + oy} rx={4.4} ry={2.6} fill={copper} stroke="#a77c22" strokeWidth={0.8} />;
      })}
      {/* chip */}
      {Array.from({ length: 4 }).map((_, i) => (
        <IsoBox key={`p${i}`} x={-16 + i * 9} y={19} z={8} w={4} d={6} h={3} color="#c9ced8" round={2} oy={oy} />
      ))}
      <IsoBox x={-20} y={-20} z={8} w={40} d={40} h={9} color="#2b2b3c" oy={oy} topColor="#3d3d55" />
      {(() => {
        const [sx, sy] = iso(-8, -8, 17.2);
        return <circle cx={sx} cy={sy + oy} r={2.4} fill="#6e6e8c" />;
      })()}
      {/* capacitor */}
      {(() => {
        const [sx, sy] = iso(36, 24, 8);
        return <Cylinder cx={sx} cy={sy + oy - 26} r={10} h={26} color="#3e86f5" />;
      })()}
      {/* LED */}
      {(() => {
        const [sx, sy] = iso(-36, 22, 8);
        return (
          <g>
            <Cylinder cx={sx} cy={sy + oy - 8} r={7} h={8} color="#e9e3da" />
            <Sphere cx={sx} cy={sy + oy - 15} r={9} color="#ff5d73" />
          </g>
        );
      })()}

      <Satellite focus={focus} delay={0.05} spin={-8}>
        <Capsule cx={-62} cy={-66} len={44} r={8} color="#f0d7a8" bands={["#7b4b2a", "#1e1b2e", "#e24b3b", "#d9a43a"]} angle={-24} leads="#b9bec9" />
      </Satellite>
      <Satellite focus={focus} delay={0.15} amp={9} dur={5}>
        <g transform="translate(66 -66) scale(0.42)">
          <IsoBox x={-30} y={-30} w={60} d={60} h={14} color="#2b2b3c" topColor="#45456a" />
          <IsoBox x={-14} y={-14} z={14} w={28} d={28} h={3} color="#f2c25b" />
        </g>
      </Satellite>
      <Satellite focus={focus} delay={0.25} amp={5} dur={3.6}>
        <Sphere cx={78} cy={18} r={6} color="#ffd35a" />
      </Satellite>
    </>
  );
}

/* ───────────── Computer & IT ───────────── */
function Computer({ focus }: { focus: boolean }) {
  const oy = 8;
  return (
    <>
      <ContactShadow cx={0} cy={68} rx={86} ry={16} />
      {Array.from({ length: 6 }).map((_, i) => (
        <IsoBox key={`a${i}`} x={-40 + i * 15} y={-48} z={2} w={6} d={10} h={4} color="#c9ced8" round={2} oy={oy} />
      ))}
      {Array.from({ length: 6 }).map((_, i) => (
        <IsoBox key={`b${i}`} x={-48} y={-40 + i * 15} z={2} w={10} d={6} h={4} color="#c9ced8" round={2} oy={oy} />
      ))}
      <IsoBox x={-44} y={-44} w={88} d={88} h={14} color="#4b3ccf" topColor="#6e5ff0" oy={oy} />
      {Array.from({ length: 6 }).map((_, i) => (
        <IsoBox key={`c${i}`} x={-40 + i * 15} y={44} z={2} w={6} d={10} h={4} color="#c9ced8" round={2} oy={oy} />
      ))}
      {Array.from({ length: 6 }).map((_, i) => (
        <IsoBox key={`d${i}`} x={44} y={-40 + i * 15} z={2} w={10} d={6} h={4} color="#c9ced8" round={2} oy={oy} />
      ))}
      <IsoBox x={-22} y={-22} z={14} w={44} d={44} h={6} color="#a99cff" topColor="#cbc2ff" oy={oy} />
      {(() => {
        const c = [iso(-10, -10, 20.2), iso(10, -10, 20.2), iso(10, 10, 20.2), iso(-10, 10, 20.2)]
          .map(([a, b]) => `${a},${b + oy}`)
          .join(" ");
        return (
          <motion.polygon
            points={c}
            fill="#ffffff"
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          />
        );
      })()}

      <Satellite focus={focus} delay={0.05} amp={8} dur={4.6} spin={4}>
        <g transform="translate(-92 -92) rotate(-8)">
          <rect width={64} height={44} rx={10} fill="#1e1b2e" />
          <rect width={64} height={44} rx={10} fill="none" stroke="#fff" strokeOpacity={0.18} />
          {["#ff6b81", "#ffd35a", "#4ade80"].map((c, i) => (
            <circle key={c} cx={10 + i * 8} cy={9} r={2.4} fill={c} />
          ))}
          <text x={10} y={32} fill="#7cf0c4" fontFamily="var(--font-mono)" fontSize={15} direction="ltr">
            {">_"}
          </text>
        </g>
      </Satellite>
      <Satellite focus={focus} delay={0.18} amp={6} dur={5.2}>
        <g>
          <path d="M 58 -78 L 84 -52 L 60 -34" fill="none" stroke="#8b7dff" strokeWidth={2} strokeLinecap="round" />
          <Sphere cx={58} cy={-78} r={8} color="#8ec5ff" />
          <Sphere cx={84} cy={-52} r={6} color="#ffb6e0" />
          <Sphere cx={60} cy={-34} r={7} color="#a99cff" />
        </g>
      </Satellite>
    </>
  );
}

/* ───────────── Mechanical ───────────── */
function Mechanical({ focus }: { focus: boolean }) {
  const ring = useSvgId("ring");
  return (
    <>
      <ContactShadow cx={0} cy={74} rx={80} ry={15} />
      <Gear cx={-14} cy={10} r={50} teeth={12} color="#f2703a" duration={16} />
      <Gear cx={50} cy={-44} r={30} teeth={8} color="#ffcf6e" spin={-1} duration={9.6} depth={7} />
      <Satellite focus={focus} delay={0.1} amp={7} dur={4.4}>
        <g>
          <defs>
            <linearGradient id={ring} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor="#c9ced8" />
              <stop offset="100%" stopColor="#7d8495" />
            </linearGradient>
          </defs>
          <circle cx={58} cy={48} r={18} fill="none" stroke="#7d8495" strokeWidth={11} transform="translate(0 4)" />
          <circle cx={58} cy={48} r={18} fill="none" stroke={`url(#${ring})`} strokeWidth={11} />
          {Array.from({ length: 8 }).map((_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return <circle key={i} cx={58 + Math.cos(a) * 18} cy={48 + Math.sin(a) * 18} r={3.2} fill="#f6f7fa" />;
          })}
        </g>
      </Satellite>
      <Satellite focus={focus} delay={0.2} amp={9} dur={5} spin={20}>
        <g transform="translate(-74 -70)">
          <polygon points="0,-14 12,-7 12,7 0,14 -12,7 -12,-7" fill={shade("#ffb4a3", -0.25)} transform="translate(0 4)" />
          <polygon points="0,-14 12,-7 12,7 0,14 -12,7 -12,-7" fill="#ffb4a3" />
          <circle r={5} fill={shade("#ffb4a3", -0.3)} />
        </g>
      </Satellite>
    </>
  );
}

/* ───────────── Civil & Architecture ───────────── */
function Civil({ focus }: { focus: boolean }) {
  const oy = 26;
  const windows = (x: number, y: number, w: number, h: number, z0: number, rows: number) =>
    Array.from({ length: rows }).map((_, r) =>
      [0, 1].map((c) => {
        const wx = x + 5 + c * (w / 2);
        const wz = z0 + 8 + r * 13;
        const p = [iso(wx, y, wz + 7), iso(wx + w / 2 - 9, y, wz + 7), iso(wx + w / 2 - 9, y, wz), iso(wx, y, wz)]
          .map(([a, b]) => `${a},${b + oy}`)
          .join(" ");
        return <polygon key={`${r}${c}`} points={p} fill="#ffffff" opacity={0.7} />;
      }),
    );
  return (
    <>
      <ContactShadow cx={0} cy={80} rx={88} ry={15} />
      <IsoBox x={-58} y={-48} w={116} d={96} h={6} color="#e3c9a0" oy={oy} />
      <IsoBox x={-48} y={-40} z={6} w={30} d={30} h={74} color="#5aa6ff" oy={oy} />
      {windows(-48, -10, 30, 74, 6, 5)}
      <IsoBox x={-6} y={-40} z={6} w={36} d={28} h={44} color="#f3efe8" topColor="#ffffff" oy={oy} />
      <IsoBox x={-44} y={6} z={6} w={40} d={30} h={26} color="#ffae85" oy={oy} />
      {(() => {
        const [sx, sy] = iso(30, 24, 6);
        return (
          <g>
            <Cylinder cx={sx} cy={sy + oy - 12} r={3} h={12} color="#a77b52" />
            <Sphere cx={sx} cy={sy + oy - 22} r={13} color="#5fd39a" />
          </g>
        );
      })()}
      <Satellite focus={focus} delay={0.08} amp={8} dur={4.8} spin={-5}>
        <g transform="translate(-96 -96) rotate(-10)">
          <rect width={58} height={44} rx={8} fill="#2f7fd8" />
          {Array.from({ length: 5 }).map((_, i) => (
            <line key={`v${i}`} x1={10 + i * 10} y1={6} x2={10 + i * 10} y2={38} stroke="#fff" strokeOpacity={0.25} />
          ))}
          <path d="M 12 32 L 12 14 L 30 14 L 30 24 L 46 24 L 46 32 Z" fill="none" stroke="#fff" strokeWidth={2} strokeLinejoin="round" />
        </g>
      </Satellite>
      <Satellite focus={focus} delay={0.2} amp={6} dur={4}>
        <g transform="translate(70 -62)">
          <polygon points="0,-20 16,10 -16,10" fill="#ffd35a" />
          <polygon points="0,-20 16,10 0,10" fill={shade("#ffd35a", -0.2)} />
        </g>
      </Satellite>
    </>
  );
}

/* ───────────── Other ───────────── */
function Other({ focus }: { focus: boolean }) {
  const tor = useSvgId("tor");
  return (
    <>
      <ContactShadow cx={0} cy={72} rx={80} ry={15} />
      <IsoBox x={-26} y={-6} w={46} d={46} h={46} color="#ffb08f" oy={4} />
      <Sphere cx={-48} cy={-14} r={26} color="#c3a8ff" />
      <defs>
        <linearGradient id={tor} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffd6ea" />
          <stop offset="100%" stopColor="#e0559a" />
        </linearGradient>
      </defs>
      <ellipse cx={46} cy={-24} rx={30} ry={30} fill="none" stroke="#b83c78" strokeWidth={16} transform="translate(0 4)" />
      <ellipse cx={46} cy={-24} rx={30} ry={30} fill="none" stroke={`url(#${tor})`} strokeWidth={16} />
      <Satellite focus={focus} delay={0.1} amp={8} dur={4.4}>
        <Sphere cx={-70} cy={-78} r={9} color="#ffd35a" />
      </Satellite>
      <Satellite focus={focus} delay={0.2} amp={6} dur={5} spin={12}>
        <g transform="translate(72 52)">
          <polygon points="0,-18 16,12 -16,12" fill="#7cc8ff" />
          <polygon points="0,-18 16,12 0,12" fill={shade("#7cc8ff", -0.22)} />
        </g>
      </Satellite>
    </>
  );
}

const ART: Record<DisciplineId, (p: { focus: boolean }) => ReactNode> = {
  electronics: Electronics,
  computer: Computer,
  mechanical: Mechanical,
  civil: Civil,
  other: Other,
};

export function DisciplineArt({ id, focus = false, className }: { id: DisciplineId; focus?: boolean; className?: string }) {
  const Art = ART[id];
  return (
    <svg viewBox="-110 -110 220 220" className={className} aria-hidden="true" overflow="visible">
      <Art focus={focus} />
    </svg>
  );
}

/* ───────────── Course icons (smaller, single-object) ───────────── */
export function CourseArt({ icon, className }: { icon: CourseIcon; className?: string }) {
  return (
    <svg viewBox="-60 -60 120 120" className={className} aria-hidden="true" overflow="visible">
      <ContactShadow cx={0} cy={40} rx={44} ry={9} />
      {icon === "basics" && (
        <g>
          <Cylinder cx={-12} cy={-30} r={18} h={56} color="#ffcf4d" />
          <Cylinder cx={-12} cy={-36} r={6} h={6} color="#c9ced8" />
          <Sphere cx={30} cy={8} r={13} color="#ff5d73" />
        </g>
      )}
      {icon === "circuit" && (
        <g>
          <Capsule cx={0} cy={-6} len={60} r={12} color="#f0d7a8" bands={["#7b4b2a", "#1e1b2e", "#e24b3b", "#d9a43a"]} angle={-20} leads="#b9bec9" />
        </g>
      )}
      {icon === "pcb" && (
        <g transform="scale(0.55) translate(0 -6)">
          <IsoBox x={-55} y={-45} w={110} d={90} h={10} color="#1b9a69" topColor="#2cc488" />
          <IsoBox x={-20} y={-20} z={10} w={40} d={40} h={10} color="#2b2b3c" topColor="#3d3d55" />
          {(() => {
            const [sx, sy] = iso(34, 22, 10);
            return <Cylinder cx={sx} cy={sy - 26} r={10} h={26} color="#3e86f5" />;
          })()}
        </g>
      )}
      {icon === "mcu" && (
        <g transform="scale(0.6) translate(0 6)">
          {Array.from({ length: 5 }).map((_, i) => (
            <IsoBox key={i} x={-34 + i * 15} y={36} z={2} w={6} d={10} h={4} color="#c9ced8" round={2} />
          ))}
          <IsoBox x={-40} y={-36} w={80} d={72} h={14} color="#2b2b3c" topColor="#45456a" />
          {Array.from({ length: 5 }).map((_, i) => (
            <IsoBox key={`b${i}`} x={40} y={-30 + i * 14} z={2} w={10} d={6} h={4} color="#c9ced8" round={2} />
          ))}
          {(() => {
            const [sx, sy] = iso(-20, -20, 14.2);
            return <circle cx={sx} cy={sy} r={4} fill="#6e6e8c" />;
          })()}
        </g>
      )}
      {icon === "digital" && (
        <g transform="scale(0.62) translate(0 10)">
          <IsoBox x={-40} y={-10} w={26} d={26} h={26} color="#6d5df6" />
          <IsoBox x={-8} y={-10} w={26} d={26} h={46} color="#3ec7c1" />
          <IsoBox x={24} y={-10} w={26} d={26} h={16} color="#ff8fb1" />
        </g>
      )}
    </svg>
  );
}
