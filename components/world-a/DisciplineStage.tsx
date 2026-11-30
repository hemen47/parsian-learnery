"use client";

import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from "motion/react";
import { ArrowLeft, ChevronLeft, ChevronRight, Play, Sparkles } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { DisciplineArt, preloadScene, type SceneShadow } from "@/components/clay/DisciplineArt";
import { disciplines, type Discipline } from "@/lib/data";
import { SCENE_ASPECT, sceneItems } from "@/lib/discipline-items";
import { whenIdle } from "@/lib/idle";
import { Brand } from "./Brand";
import { ColorLayers } from "./ColorLayers";

/** was `drop-shadow-[0_24px_30px_rgba(30,27,46,0.12)]` on the scene */
const SCENE_SHADOW: SceneShadow = { y: 24, blur: 30, color: "#1e1b2e", opacity: 0.12 };
/** a scene further out than this (in slots) is fully hidden, so it is not mounted at all */
const HIDDEN_BEYOND = 1.85;

const N = disciplines.length;
const wrap = (v: number) => ((((v % N) + N + N / 2) % N) + N) % N - N / 2;
const mod = (v: number) => ((v % N) + N) % N;
// keeps SSR and client styles identical (no 0.8999999 vs 0.9)
const round = (v: number) => Math.round(v * 100) / 100;
const spring = { type: "spring", stiffness: 90, damping: 19, mass: 1 } as const;

/**
 * The carousel is a wide, flat wheel: scenes ride the bottom of a big circle
 * whose centre sits far above the stage. The centred scene rests at the lowest
 * point; the next one waits past the top-right corner and the previous one
 * leaves past the top-left.
 *   w, h   stage size
 *   sw, sh scene box
 *   R      wheel radius, step = angle between neighbours
 */
type Geo = { w: number; h: number; sw: number; sh: number; R: number; step: number };

function makeGeo(w: number, h: number): Geo {
  const sw = Math.max(240, Math.min(w * 0.9, h * 0.85 * SCENE_ASPECT, 660));
  const sh = sw / SCENE_ASPECT;
  // a neighbour sits just past the side of the screen and well up the stage
  const dx = w / 2 + sw * 0.34;
  const dy = Math.max(h * 0.6, sh * 0.95);
  const R = (dx * dx + dy * dy) / (2 * dy);
  return { w, h, sw, sh, R, step: Math.asin(Math.min(1, dx / R)) };
}

function WheelItem({
  i,
  rot,
  geo,
  d,
  focused,
  landed,
  leaving,
  onSelect,
}: {
  i: number;
  rot: MotionValue<number>;
  geo: Geo;
  d: Discipline;
  focused: boolean;
  /** the wheel has come to rest */
  landed: boolean;
  leaving: boolean;
  onSelect: (i: number) => void;
}) {
  // signed distance in slots: +1 = waiting at the top right, -1 = gone to the top left
  const off = useTransform(rot, (r) => wrap(i - r));
  const angle = useTransform(off, (v) => v * geo.step);
  const x = useTransform(angle, (a) => round(geo.R * Math.sin(a)));
  const y = useTransform(angle, (a) => round(-geo.R * (1 - Math.cos(a))));
  const rotate = useTransform(angle, (a) => round(((-a * 180) / Math.PI) * 0.35));
  const scale = useTransform(off, (v) => round(1 - Math.min(Math.abs(v), 1.5) * 0.16));
  const opacity = useTransform(off, (v) => round(Math.max(0, Math.min(1, 1.9 - Math.abs(v)))));
  const zIndex = useTransform(off, (v) => Math.round(100 - Math.abs(v) * 20));
  const visibility = useTransform(off, (v) => (Math.abs(v) > HIDDEN_BEYOND ? "hidden" : "visible"));
  // only scenes that can be seen keep their art mounted (3 of 5 at rest)
  const [shown, setShown] = useState(() => Math.abs(off.get()) <= HIDDEN_BEYOND);
  useMotionValueEvent(off, "change", (v) => {
    const s = Math.abs(v) <= HIDDEN_BEYOND;
    if (s !== shown) setShown(s);
  });

  return (
    <motion.div
      className="absolute top-1/2 left-1/2"
      style={{ x, y, rotate, scale, opacity, zIndex, visibility, width: geo.sw, height: geo.sh, marginLeft: -geo.sw / 2, marginTop: -geo.sh / 2 }}
    >
      <motion.button
        type="button"
        onClick={() => onSelect(i)}
        aria-label={`${d.title}${focused ? " — انتخاب‌شده" : ""}`}
        aria-current={focused ? "true" : undefined}
        tabIndex={focused ? 0 : -1}
        className="relative block size-full rounded-[2rem] outline-offset-4"
        initial={false}
        animate={
          leaving
            ? focused
              ? { scale: 1.1, y: -geo.sh * 0.1 }
              : { scale: 0.5, opacity: 0 }
            : { scale: 1, opacity: 1, y: 0 }
        }
        transition={{ type: "spring", stiffness: 140, damping: 18 }}
        whileTap={{ scale: 0.97 }}
      >
        {shown && (
          <DisciplineArt
            id={d.id}
            focus={focused && !leaving}
            stacked={focused && landed}
            travel={off}
            shadow={SCENE_SHADOW}
            className="size-full"
          />
        )}
      </motion.button>
    </motion.div>
  );
}

export function DisciplineStage({
  index,
  onIndex,
  onChoose,
  canResume,
  onResume,
}: {
  index: number;
  onIndex: (i: number) => void;
  onChoose: () => void;
  canResume: boolean;
  onResume: () => void;
}) {
  const rot = useMotionValue(index);
  const stageRef = useRef<HTMLDivElement>(null);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const panned = useRef(false);
  const [geo, setGeo] = useState<Geo>(() => makeGeo(390, 400));
  // false while the wheel turns or is dragged; the centred scene stacks once it is true
  const [landed, setLanded] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const d = disciplines[index];

  // the first scene's bitmaps go out with the page; the rest load once the page is idle
  for (const it of sceneItems[disciplines[0].id]) preload(it.src, { as: "image", fetchPriority: "high" });
  useEffect(() => whenIdle(() => disciplines.forEach((x) => preloadScene(x.id)), 2000, 600), []);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      setGeo(makeGeo(e.contentRect.width, e.contentRect.height));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useMotionValueEvent(rot, "change", (v) => {
    const k = mod(Math.round(v));
    if (k !== index) onIndex(k);
  });

  // land the first scene once the stage has faded in
  useEffect(() => {
    const t = window.setTimeout(() => setLanded(true), 350);
    return () => window.clearTimeout(t);
  }, []);

  const goTo = (target: number) => {
    anim.current?.stop();
    setLanded(false);
    // gather the stack as soon as the scene is nearly centred, not after the spring's long tail
    const a = animate(rot, target, {
      ...spring,
      onUpdate: (v) => {
        if (anim.current === a && Math.abs(v - target) < 0.12) setLanded(true);
      },
    });
    anim.current = a;
    a.then(() => anim.current === a && setLanded(true));
  };
  const step = (dir: 1 | -1) => goTo(Math.round(rot.get()) + dir);
  const select = (i: number) => {
    if (panned.current) return;
    if (i === index) return choose();
    const cur = rot.get();
    goTo(cur + wrap(i - cur));
  };

  const choose = () => {
    if (!d.available || leaving) return;
    setLeaving(true);
    window.setTimeout(onChoose, 480);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") step(1);
      if (e.key === "ArrowRight") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // dragging one slot's worth of the arc moves one scene
  const pxPerItem = Math.max(160, geo.R * Math.sin(geo.step) * 0.7);

  return (
    <div className="relative z-10 flex min-h-dvh flex-col overflow-x-clip">
      <header className="relative z-20 flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),20px)] md:px-10">
        <Brand />
        {canResume ? (
          <motion.button
            type="button"
            onClick={onResume}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            whileTap={{ scale: 0.96 }}
            className="flex h-11 items-center gap-2 rounded-full bg-white/70 px-4 text-sm font-medium text-ink shadow-[0_6px_20px_-8px_rgba(30,27,46,0.25)] backdrop-blur-md"
          >
            <Play className="size-4 fill-current" aria-hidden="true" />
            ادامه‌ی یادگیری
          </motion.button>
        ) : (
          <span className="rounded-full bg-white/60 px-3 py-1.5 text-xs font-medium text-ink-soft backdrop-blur-md">
            گام <span className="num">۱</span> از <span className="num">۲</span>
          </span>
        )}
      </header>

      <motion.div
        className="pointer-events-none relative z-20 px-6 pt-6 text-center md:pt-10"
        animate={leaving ? { opacity: 0, y: -20, filter: "blur(6px)" } : { opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ duration: 0.4 }}
      >
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/60 px-3 py-1 text-xs font-medium text-ink-soft backdrop-blur"
        >
          <Sparkles className="size-3.5" aria-hidden="true" />
          سفر یادگیری از اینجا شروع می‌شود
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, type: "spring", stiffness: 90, damping: 16 }}
          className="text-[clamp(1.75rem,7vw,3.5rem)] leading-[1.25] font-extrabold tracking-tight text-balance text-ink"
        >
          مسیر یادگیری خودت را انتخاب کن
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28 }}
          className="mt-2 text-base text-ink-soft md:text-lg"
        >
          از علاقه‌ات شروع کن و مهارتت را بساز.
        </motion.p>
      </motion.div>

      {/* Orbit */}
      <motion.div
        ref={stageRef}
        className="relative z-10 min-h-[260px] flex-1 touch-pan-y select-none"
        onPanStart={() => {
          panned.current = true;
          anim.current?.stop();
          setLanded(false);
        }}
        onPan={(_, info) => rot.set(rot.get() - info.delta.x / pxPerItem)}
        onPanEnd={(_, info) => {
          const projected = rot.get() - (info.velocity.x / pxPerItem) * 0.22;
          goTo(Math.round(projected));
          window.setTimeout(() => (panned.current = false), 40);
        }}
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        role="group"
        aria-roledescription="چرخ انتخاب"
        aria-label="رشته‌های آموزشی — برای جابه‌جایی بکشید یا از دکمه‌های فلش استفاده کنید"
      >
        {/* the wheel: only its lowest stretch shows, as a wide shallow arc */}
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
          <g transform={`translate(${geo.w / 2} ${geo.h / 2 + geo.sh * 0.5 - geo.R})`}>
            <circle r={geo.R + geo.sh * 0.06} fill="none" stroke="#1e1b2e" strokeOpacity={0.08} strokeWidth={1.5} strokeDasharray="2 9" strokeLinecap="round" />
            <circle r={geo.R - geo.sh * 0.04} fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth={1.5} />
          </g>
        </svg>
        <motion.div
          className="pointer-events-none absolute top-1/2 left-1/2"
          style={{ width: geo.sw * 0.8, height: geo.sh * 0.28, x: "-50%", y: geo.sh * 0.3 }}
          animate={{ opacity: leaving ? 0.6 : landed ? 0.34 : 0.18, scaleX: landed ? 0.8 : 1.1 }}
          transition={{ duration: 0.8 }}
        >
          <ColorLayers color={d.palette.accent} transition={{ duration: 0.8 }} className="rounded-[50%] blur-2xl" />
        </motion.div>
        {disciplines.map((disc, i) => (
          <WheelItem key={disc.id} i={i} rot={rot} geo={geo} d={disc} focused={i === index} landed={landed} leaving={leaving} onSelect={select} />
        ))}
      </motion.div>

      {/* Focus details + CTA */}
      <motion.div
        className="relative z-[120] px-6 pb-[max(env(safe-area-inset-bottom),24px)] text-center"
        animate={leaving ? { opacity: 0, y: 30 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="رشته‌ی قبلی"
            className="grid size-12 shrink-0 place-items-center rounded-full bg-white/70 text-ink shadow-[0_8px_24px_-10px_rgba(30,27,46,0.35)] backdrop-blur-md transition-transform active:scale-90"
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>

          <div className="relative h-[72px] flex-1 overflow-hidden" aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={d.id}
                initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -24, filter: "blur(6px)" }}
                transition={{ type: "spring", stiffness: 180, damping: 22 }}
                className="absolute inset-0 flex flex-col items-center justify-center"
              >
                <h2 className="text-xl font-extrabold text-ink md:text-2xl">{d.title}</h2>
                <p className="mt-0.5 text-sm" style={{ color: d.palette.accentInk }}>
                  {d.tagline}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => step(1)}
            aria-label="رشته‌ی بعدی"
            className="grid size-12 shrink-0 place-items-center rounded-full bg-white/70 text-ink shadow-[0_8px_24px_-10px_rgba(30,27,46,0.35)] backdrop-blur-md transition-transform active:scale-90"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex justify-center gap-1" role="tablist" aria-label="رشته‌ها">
          {disciplines.map((x, i) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={x.title}
              onClick={() => select(i)}
              className="grid h-6 w-6 place-items-center"
            >
              <motion.span
                className="block h-1.5 rounded-full"
                animate={{ width: i === index ? 22 : 6, backgroundColor: i === index ? d.palette.accentInk : "rgba(30,27,46,0.2)" }}
                transition={{ type: "spring", stiffness: 300, damping: 26 }}
              />
            </button>
          ))}
        </div>

        <div className="mx-auto mt-4 min-h-[88px] max-w-sm">
          {d.available ? (
            <motion.button
              type="button"
              onClick={choose}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="group relative flex h-14 w-full items-center justify-center gap-3 overflow-hidden rounded-full bg-ink text-base font-bold text-white"
              style={{ boxShadow: `0 18px 40px -14px ${d.palette.accent}` }}
            >
              <motion.span
                aria-hidden="true"
                className="absolute inset-y-0 w-1/3 -skew-x-12 bg-linear-to-l from-transparent via-white/25 to-transparent"
                animate={{ x: ["-260%", "360%"] }}
                transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 1.4, ease: "easeInOut" }}
              />
              <span className="relative">شروع مسیر {d.title}</span>
              <span className="relative grid size-8 place-items-center rounded-full bg-white/15 transition-transform group-hover:-translate-x-1">
                <ArrowLeft className="size-4" aria-hidden="true" />
              </span>
            </motion.button>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                disabled
                aria-describedby="soon-hint"
                className="flex h-14 w-full cursor-not-allowed items-center justify-center rounded-full border border-ink/10 bg-white/50 text-base font-bold text-ink/55"
              >
                به‌زودی
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
