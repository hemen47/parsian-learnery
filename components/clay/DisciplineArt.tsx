"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import type { CourseIcon, DisciplineId } from "@/lib/data";
import { Capsule, ContactShadow, Cylinder, IsoBox, Sphere, iso } from "./primitives";

const sceneCache = new Map<DisciplineId, Promise<string>>();
const SCENE_IDS: DisciplineId[] = ["electronics", "computer", "mechanical", "civil", "other"];

/** Fetches one split scene from /public/disciplines (built by scripts/split-disciplines.mjs). */
function loadScene(id: DisciplineId) {
  let p = sceneCache.get(id);
  if (!p) {
    p = fetch(`/disciplines/${id}.svg`).then((r) => (r.ok ? r.text() : ""));
    sceneCache.set(id, p);
  }
  return p;
}

/**
 * A discipline illustration. The SVG is inlined so its own CSS animations
 * (LED glow, crane hook swing, wifi ping, …) can be paused when the scene
 * is not focused; it blurs into view once loaded.
 */
export function DisciplineArt({ id, focus = false, className }: { id: DisciplineId; focus?: boolean; className?: string }) {
  const [svg, setSvg] = useState<{ id: DisciplineId; markup: string } | null>(null);

  useEffect(() => {
    let alive = true;
    loadScene(id).then((markup) => alive && setSvg({ id, markup }));
    // warm the other scenes so swiping never shows an empty slot
    SCENE_IDS.forEach(loadScene);
    return () => {
      alive = false;
    };
  }, [id]);

  const ready = svg?.id === id && svg.markup !== "";
  return (
    <motion.div
      className={`disc-art ${className ?? ""}`}
      data-focus={focus}
      aria-hidden="true"
      initial={false}
      animate={ready ? { opacity: 1, scale: 1, filter: "blur(0px)" } : { opacity: 0, scale: 0.94, filter: "blur(12px)" }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      dangerouslySetInnerHTML={ready ? { __html: svg.markup } : undefined}
    />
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
