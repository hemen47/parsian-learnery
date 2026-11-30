"use client";

import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
  type TargetAndTransition,
  type Transition,
} from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CourseIcon, DisciplineId } from "@/lib/data";
import { SCENE_ASPECT, sceneItems, type SceneItem } from "@/lib/discipline-items";
import { Capsule, ContactShadow, Cylinder, IsoBox, Sphere, iso } from "./primitives";

/** Gentle loops an item plays while its scene is centred and stacked. */
const IDLE: Record<SceneItem["idle"], { to: TargetAndTransition; origin: string; duration: number }> = {
  float: { to: { y: ["0%", "-4%", "0%"] }, origin: "50% 50%", duration: 5.2 },
  bob: { to: { y: ["0%", "-6%", "0%"], rotate: [-1, 1, -1] }, origin: "50% 80%", duration: 4.2 },
  tilt: { to: { rotate: [-3, 3, -3] }, origin: "50% 60%", duration: 4.8 },
  swing: { to: { rotate: [-7, 7, -7] }, origin: "50% 0%", duration: 3.6 },
  spin: { to: { rotate: [0, 18, 0] }, origin: "50% 50%", duration: 6 },
  none: { to: {}, origin: "50% 50%", duration: 1 },
};

/**
 * How far items are pulled towards the scene's centre once stacked (0 = sheet
 * layout, 1 = all on one point). Civil stays close to the sheet layout: its
 * building was drawn partly hidden behind the blueprint and helmet.
 */
const STACK: Record<DisciplineId, number> = { electronics: 0.36, computer: 0.34, mechanical: 0.36, civil: 0.12, other: 0.34 };
/** How far items fly apart while their scene is travelling along the wheel. */
const SPREAD = 0.6;

const clamp1 = (v: number) => Math.min(Math.abs(v), 1.6);

/** A soft shadow under the whole scene (replaces a CSS drop-shadow on the scene box). */
export type SceneShadow = { y: number; blur: number; color: string; opacity: number };

/** Warm the browser cache for a scene's bitmaps so a scene entering the wheel shows at once. */
export function preloadScene(id: DisciplineId) {
  for (const it of sceneItems[id]) {
    const img = new Image();
    img.decoding = "async";
    img.src = it.src;
    img.decode?.().catch(() => {});
    if (it.parts) new Image().src = it.parts;
  }
}

/**
 * One object of a scene, driven by two values:
 *  - travel: distance of the scene from the carousel centre, in slots. Items
 *    spread apart along their distance from the scene's centre, back items lag
 *    (parallax) and blur harder the further out they are.
 *  - stack:  0 → 1 once the scene has landed. Items slide together and overlap
 *    into one composition, the farthest ones landing last.
 * Back items stay softly blurred even when stacked.
 *
 * Layering, outside in: position (x/y/scale) → idle loop → blur → bitmap.
 * The blur sits *inside* the idle loop so, while the scene rests, the loop only
 * moves an already-blurred layer instead of re-blurring it every frame.
 * With `shadow`, the same object is drawn as a blurred silhouette instead.
 */
function Item({
  item,
  index,
  travel,
  stacked,
  pull,
  frame,
  focus,
  shadow,
}: {
  item: SceneItem;
  index: number;
  travel: MotionValue<number>;
  stacked: boolean;
  pull: number;
  frame: { w: number; h: number };
  focus: boolean;
  shadow?: SceneShadow;
}) {
  const reduce = useReducedMotion();
  const cx = item.x + item.w / 2 - 0.5;
  const cy = item.y + item.h / 2 - 0.5;
  const back = item.depth;
  const dist = Math.hypot(cx, cy);

  const stack = useMotionValue(stacked ? 1 : 0);
  useEffect(() => {
    const c = animate(
      stack,
      stacked ? 1 : 0,
      stacked
        ? { type: "spring", stiffness: 150, damping: 18, delay: reduce ? 0 : dist * 0.12 + back * 0.04 }
        : { type: "spring", stiffness: 200, damping: 26 },
    );
    return () => c.stop();
  }, [stacked, stack, dist, back, reduce]);

  const x = useTransform([travel, stack], ([t, s]: number[]) => {
    const a = clamp1(t);
    return (cx * (a * SPREAD - s * pull) + t * (back - 0.4) * 0.3) * frame.w;
  });
  const y = useTransform([travel, stack], ([t, s]: number[]) => {
    const a = clamp1(t);
    // stacked items settle slightly up the pile the further back they sit
    return (cy * (a * SPREAD * 0.8 - s * pull) - a * back * 0.12 - s * back * 0.05) * frame.h;
  });
  const scale = useTransform([travel, stack], ([t, s]: number[]) => 1 - clamp1(t) * back * 0.14 + s * (0.06 - back * 0.1));
  const filter = useTransform([travel, stack], ([t, s]: number[]) => {
    const rest = Math.max(0, back - 0.4) * (3 + s * 2); // back items: soft when stacked, softer still on the way
    const b = rest + clamp1(t) * (0.5 + back * 6);
    // 0.1 px steps: invisible, but the layer is only re-blurred when the value really changes
    return b < 0.05 ? "none" : `blur(${b.toFixed(1)}px)`;
  });

  const idle = IDLE[item.idle];
  const live = focus && stacked && !reduce && item.idle !== "none";

  return (
    <motion.div
      className="absolute"
      style={{ left: `${item.x * 100}%`, top: `${item.y * 100}%`, width: `${item.w * 100}%`, height: `${item.h * 100}%`, x, y, scale }}
    >
      <motion.div
        className="size-full"
        // a layer of its own only while the loop runs (scene centred, at rest, full scale),
        // so its content is drawn once and the loop just moves it
        style={{ transformOrigin: idle.origin, willChange: live ? "transform" : undefined }}
        initial={false}
        animate={live ? idle.to : { y: "0%", rotate: 0 }}
        transition={(live ? { duration: idle.duration + index * 0.35, repeat: Infinity, ease: "easeInOut", delay: 0.3 + index * 0.12 } : { duration: 0.5 }) as Transition}
      >
        {shadow ? (
          <div
            className="size-full"
            style={{
              backgroundColor: shadow.color,
              maskImage: `url(${item.src})`,
              maskSize: "100% 100%",
              maskRepeat: "no-repeat",
              WebkitMaskImage: `url(${item.src})`,
              WebkitMaskSize: "100% 100%",
              WebkitMaskRepeat: "no-repeat",
              // CSS drop-shadow's blur value is twice the standard deviation that blur() takes
              filter: `blur(${shadow.blur / 2}px)`,
            }}
          />
        ) : (
          <motion.div className="relative size-full" style={{ filter }}>
            <img src={item.src} alt="" draggable={false} decoding="async" className="pointer-events-none block size-full select-none" />
            {item.parts && (
              <img src={item.parts} alt="" draggable={false} decoding="async" className="pointer-events-none absolute inset-0 block size-full select-none" />
            )}
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  );
}

/**
 * A discipline illustration, composed from its separate objects
 * (public/disciplines/<id>/*.svg, built by scripts/split-items.mjs).
 * The art keeps SCENE_ASPECT and is contained in the box it is given.
 */
export function DisciplineArt({
  id,
  focus = false,
  stacked = true,
  travel,
  shadow,
  className,
}: {
  id: DisciplineId;
  /** the centred scene: plays its idle loops */
  focus?: boolean;
  /** items gathered into one overlapping pile; false = spread out */
  stacked?: boolean;
  /** distance from the carousel centre in slots; omitted = resting in place */
  travel?: MotionValue<number>;
  /** soft shadow under the scene; drawn from pre-blurred silhouettes that move with the items */
  shadow?: SceneShadow;
  className?: string;
}) {
  const still = useMotionValue(0);
  const ref = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // measure before the first paint (a remounted scene must not flash empty)
    setFrame({ w: el.offsetWidth, h: el.offsetHeight });
    const ro = new ResizeObserver(([e]) => setFrame({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const items = sceneItems[id];
  const common = { travel: travel ?? still, stacked, pull: STACK[id], frame, focus };

  return (
    <div className={`grid place-items-center [container-type:size] ${className ?? ""}`} aria-hidden="true">
      <div ref={ref} className="relative" style={{ width: `min(100cqw, ${SCENE_ASPECT} * 100cqh)`, aspectRatio: SCENE_ASPECT }}>
        {frame.w > 0 && (
          <>
            {shadow && (
              <div className="absolute inset-0" style={{ opacity: shadow.opacity, transform: `translateY(${shadow.y}px)` }}>
                {items.map((item, i) => (
                  <Item key={item.id} item={item} index={i} shadow={shadow} {...common} />
                ))}
              </div>
            )}
            {items.map((item, i) => (
              <Item key={item.id} item={item} index={i} {...common} />
            ))}
          </>
        )}
      </div>
    </div>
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
