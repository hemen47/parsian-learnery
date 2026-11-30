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
import { DisciplineArt } from "@/components/clay/DisciplineArt";
import { disciplines, type Discipline } from "@/lib/data";
import { Brand } from "./Brand";

const N = disciplines.length;
const TAU = Math.PI * 2;
const wrap = (v: number) => ((((v % N) + N + N / 2) % N) + N) % N - N / 2;
const mod = (v: number) => ((v % N) + N) % N;
const spring = { type: "spring", stiffness: 120, damping: 20, mass: 1 } as const;

type Geo = { rx: number; ry: number; size: number; w: number; h: number };

function OrbitItem({
  i,
  rot,
  geo,
  d,
  focused,
  leaving,
  onSelect,
}: {
  i: number;
  rot: MotionValue<number>;
  geo: Geo;
  d: Discipline;
  focused: boolean;
  leaving: boolean;
  onSelect: (i: number) => void;
}) {
  const off = useTransform(rot, (r) => wrap(i - r));
  const depth = useTransform(off, (v) => (Math.cos((v * TAU) / N) + 1) / 2); // 1 = front
  const x = useTransform(off, (v) => -Math.sin((v * TAU) / N) * geo.rx);
  const y = useTransform(depth, (z) => -(1 - z) * 2 * geo.ry);
  const scale = useTransform(depth, (z) => 0.36 + 0.64 * Math.pow(z, 1.5));
  const opacity = useTransform(depth, (z) => 0.32 + 0.68 * z);
  const filter = useTransform(depth, (z) => `blur(${((1 - z) * 3.2).toFixed(2)}px) saturate(${(0.7 + 0.3 * z).toFixed(2)})`);
  const zIndex = useTransform(depth, (z) => Math.round(z * 100));

  return (
    <motion.div
      className="absolute top-1/2 left-1/2"
      style={{ x, y, scale, opacity, filter, zIndex, width: geo.size, height: geo.size, marginLeft: -geo.size / 2, marginTop: -geo.size / 2 }}
    >
      <motion.button
        type="button"
        onClick={() => onSelect(i)}
        aria-label={`${d.title}${focused ? " — انتخاب‌شده" : ""}`}
        aria-current={focused ? "true" : undefined}
        tabIndex={focused ? 0 : -1}
        className="relative block size-full rounded-full outline-offset-[-12px]"
        initial={false}
        animate={
          leaving
            ? focused
              ? { scale: 1.12, y: -geo.size * 0.12 }
              : { scale: 0.4, opacity: 0, y: 40 }
            : { scale: 1, opacity: 1, y: 0 }
        }
        transition={{ type: "spring", stiffness: 140, damping: 18 }}
        whileTap={{ scale: 0.95 }}
      >
        <motion.div
          className="size-full"
          animate={{ y: [0, -10, 0], rotate: [-1.5, 1.5, -1.5] }}
          transition={{ duration: 5 + i * 0.7, repeat: Infinity, ease: "easeInOut" }}
        >
          <DisciplineArt id={d.id} focus={focused && !leaving} className="size-full drop-shadow-[0_24px_30px_rgba(30,27,46,0.12)]" />
        </motion.div>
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
  const [geo, setGeo] = useState<Geo>({ rx: 150, ry: 40, size: 230, w: 390, h: 400 });
  const [leaving, setLeaving] = useState(false);
  const d = disciplines[index];

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width;
      const h = e.contentRect.height;
      const size = Math.max(190, Math.min(w * 0.66, h * 0.62, 360));
      const rx = Math.min(w * 0.4, 420);
      setGeo({ rx, ry: Math.min(rx * 0.2, h * 0.12), size, w, h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useMotionValueEvent(rot, "change", (v) => {
    const k = mod(Math.round(v));
    if (k !== index) onIndex(k);
  });

  const goTo = (target: number) => {
    anim.current?.stop();
    anim.current = animate(rot, target, spring);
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

  const pxPerItem = geo.rx * 0.85;

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),20px)] md:px-10">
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
        className="px-6 pt-6 text-center md:pt-10"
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
        className="relative min-h-[260px] flex-1 touch-pan-y select-none"
        onPanStart={() => {
          panned.current = true;
          anim.current?.stop();
        }}
        onPan={(_, info) => rot.set(rot.get() + info.delta.x / pxPerItem)}
        onPanEnd={(_, info) => {
          const projected = rot.get() + (info.velocity.x / pxPerItem) * 0.22;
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
        {/* orbit platter */}
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
          <g transform={`translate(${geo.w / 2} ${geo.h / 2 + geo.size * 0.36 - geo.ry})`}>
            <ellipse rx={geo.rx + geo.size * 0.15} ry={geo.ry + geo.size * 0.08} fill="none" stroke="#1e1b2e" strokeOpacity={0.08} strokeWidth={1.5} strokeDasharray="2 8" strokeLinecap="round" />
            <ellipse rx={geo.rx * 0.72} ry={geo.ry * 0.72 + 8} fill="none" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.5} />
          </g>
        </svg>
        <motion.div
          className="pointer-events-none absolute top-1/2 left-1/2 rounded-[50%] blur-2xl"
          style={{ width: geo.size * 1.1, height: geo.size * 0.3, x: "-50%", y: geo.size * 0.3 }}
          animate={{ backgroundColor: d.palette.accent, opacity: leaving ? 0.6 : 0.32 }}
          transition={{ duration: 0.8 }}
        />
        {disciplines.map((disc, i) => (
          <OrbitItem key={disc.id} i={i} rot={rot} geo={geo} d={disc} focused={i === index} leaving={leaving} onSelect={select} />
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
