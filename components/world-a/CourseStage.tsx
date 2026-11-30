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
import { ArrowLeft, ArrowRight, Clock, Layers, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CourseArt, DisciplineArt } from "@/components/clay/DisciplineArt";
import { electronicsCourses, faNum, type Course, type Discipline } from "@/lib/data";

const ITEM_H = 92;
const STEP_DEG = 26;
const RADIUS = ITEM_H / 2 / Math.tan(((STEP_DEG / 2) * Math.PI) / 180);
const spring = { type: "spring", stiffness: 150, damping: 22 } as const;
const clampIdx = (v: number) => Math.max(0, Math.min(electronicsCourses.length - 1, v));

function DrumItem({
  i,
  rot,
  course,
  focused,
  accent,
  onSelect,
}: {
  i: number;
  rot: MotionValue<number>;
  course: Course;
  focused: boolean;
  accent: string;
  onSelect: (i: number) => void;
}) {
  const off = useTransform(rot, (r) => i - r);
  const transform = useTransform(off, (o) => `rotateX(${(-o * STEP_DEG).toFixed(2)}deg) translateZ(${RADIUS.toFixed(1)}px)`);
  const opacity = useTransform(off, (o) => Math.max(0, 1 - Math.abs(o) * 0.32));
  const filter = useTransform(off, (o) => `blur(${Math.min(4, Math.abs(o) * 1.6).toFixed(2)}px)`);
  const visibility = useTransform(off, (o) => (Math.abs(o) > 3.2 ? "hidden" : "visible"));

  return (
    <motion.div
      className="absolute inset-x-0 top-1/2 px-1"
      style={{ transform, opacity, filter, visibility, height: ITEM_H, marginTop: -ITEM_H / 2, backfaceVisibility: "hidden" }}
    >
      <button
        type="button"
        onClick={() => onSelect(i)}
        tabIndex={focused ? 0 : -1}
        aria-current={focused ? "true" : undefined}
        aria-label={`${course.title}${course.available ? "" : " — به‌زودی"}`}
        className={`relative flex size-full items-center gap-3 rounded-[28px] px-3 text-start transition-[background-color,box-shadow] duration-300 ${
          focused ? "bg-white shadow-[0_24px_50px_-20px_rgba(30,27,46,0.35)]" : "bg-white/45"
        }`}
      >
        <span className="relative grid size-[68px] shrink-0 place-items-center rounded-[22px] bg-paper-2">
          <motion.span
            className="block size-[64px]"
            animate={focused ? { y: [0, -4, 0], rotate: [-3, 3, -3] } : { y: 0, rotate: 0 }}
            transition={{ duration: 3.6, repeat: focused ? Infinity : 0, ease: "easeInOut" }}
          >
            <CourseArt icon={course.icon} className="size-full" />
          </motion.span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold text-ink">{course.title}</span>
          <span className="block truncate text-sm text-ink-soft">{course.subtitle}</span>
        </span>
        {course.available ? (
          <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ backgroundColor: accent }}>
            فعال
          </span>
        ) : (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-ink/5 px-2.5 py-1 text-xs font-medium text-ink-soft">
            <Lock className="size-3" aria-hidden="true" />
            به‌زودی
          </span>
        )}
      </button>
    </motion.div>
  );
}

export function CourseStage({
  discipline,
  onBack,
  onEnter,
}: {
  discipline: Discipline;
  onBack: () => void;
  onEnter: (course: Course) => void;
}) {
  const start = electronicsCourses.findIndex((c) => c.available);
  const rot = useMotionValue(start);
  const [index, setIndex] = useState(start);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const panned = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const course = electronicsCourses[index];

  useMotionValueEvent(rot, "change", (v) => {
    const k = clampIdx(Math.round(v));
    if (k !== index) setIndex(k);
  });

  const goTo = (t: number) => {
    anim.current?.stop();
    anim.current = animate(rot, clampIdx(t), spring);
  };
  const select = (i: number) => {
    if (panned.current) return;
    if (i === index && electronicsCourses[i].available) return enter();
    goTo(i);
  };
  const enter = () => {
    if (!course.available || leaving) return;
    setLeaving(true);
    window.setTimeout(() => onEnter(course), 380);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") goTo(Math.round(rot.get()) + 1);
      if (e.key === "ArrowUp") goTo(Math.round(rot.get()) - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),20px)] md:px-10">
        <button
          type="button"
          onClick={onBack}
          className="flex h-11 items-center gap-2 rounded-full bg-white/70 ps-3 pe-4 text-sm font-medium text-ink shadow-[0_6px_20px_-8px_rgba(30,27,46,0.25)] backdrop-blur-md active:scale-95"
        >
          <ArrowRight className="size-4" aria-hidden="true" />
          تغییر رشته
        </button>
        <span className="rounded-full bg-white/60 px-3 py-1.5 text-xs font-medium text-ink-soft backdrop-blur-md">
          گام <span className="num">۲</span> از <span className="num">۲</span>
        </span>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col md:flex-row md:items-center md:gap-10 md:px-10">
        {/* Discipline hero — continues from the orbit */}
        <motion.div
          className="flex flex-col items-center px-6 pt-2 text-center md:w-[44%] md:items-start md:text-start"
          animate={leaving ? { opacity: 0, y: -30, filter: "blur(8px)" } : { opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.35 }}
        >
          <motion.div
            className="size-[min(40vw,170px)] md:size-[300px]"
            initial={{ scale: 1.5, y: 140, opacity: 0.6 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 80, damping: 15 }}
          >
            <motion.div
              className="size-full"
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            >
              <DisciplineArt id={discipline.id} focus shadow={{ y: 24, blur: 30, color: "#1e1b2e", opacity: 0.14 }} className="size-full" />
            </motion.div>
          </motion.div>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="mt-1 text-sm font-bold"
            style={{ color: discipline.palette.accentInk }}
          >
            {discipline.title}
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.32, type: "spring", stiffness: 90, damping: 16 }}
            className="mt-1 text-[clamp(1.5rem,6vw,2.75rem)] leading-tight font-extrabold text-balance text-ink"
          >
            کدام مهارت را می‌خواهی بسازی؟
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.42 }}
            className="mt-2 hidden text-ink-soft md:block"
          >
            {discipline.description}
          </motion.p>
        </motion.div>

        {/* Drum */}
        <motion.div
          className="relative mx-auto mt-2 h-[340px] w-full max-w-[440px] flex-1 touch-none select-none md:h-[460px] md:flex-none"
          style={{
            perspective: 900,
            maskImage: "linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)",
            WebkitMaskImage: "linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)",
          }}
          initial={{ opacity: 0, y: 60 }}
          animate={leaving ? { opacity: 0, scale: 0.9, filter: "blur(6px)" } : { opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 90, damping: 18, delay: leaving ? 0 : 0.15 }}
          onPanStart={() => {
            panned.current = true;
            anim.current?.stop();
          }}
          onPan={(_, info) => rot.set(rot.get() - info.delta.y / ITEM_H)}
          onPanEnd={(_, info) => {
            goTo(Math.round(rot.get() - (info.velocity.y / ITEM_H) * 0.18));
            window.setTimeout(() => (panned.current = false), 40);
          }}
          onWheel={(e) => goTo(Math.round(rot.get()) + Math.sign(e.deltaY))}
          role="group"
          aria-roledescription="انتخابگر دوره"
          aria-label="دوره‌های برق و الکترونیک — برای جابه‌جایی بکشید یا از کلیدهای بالا و پایین استفاده کنید"
        >
          {/* selection lens */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 -mt-[52px] h-[104px] rounded-[34px] border-2"
            style={{ borderColor: `${discipline.palette.accent}55`, boxShadow: `0 0 0 6px ${discipline.palette.accent}14` }}
          />
          <div
            className="absolute inset-0 px-4"
            style={{ transformStyle: "preserve-3d" }}
          >
            <div className="relative size-full" style={{ transformStyle: "preserve-3d", transform: `translateZ(${-RADIUS}px)` }}>
              {electronicsCourses.map((c, i) => (
                <DrumItem key={c.id} i={i} rot={rot} course={c} focused={i === index} accent={discipline.palette.accentInk} onSelect={select} />
              ))}
            </div>
          </div>
        </motion.div>
      </div>

      <motion.div
        className="px-6 pt-3 pb-[max(env(safe-area-inset-bottom),24px)]"
        animate={leaving ? { opacity: 0, y: 30 } : { opacity: 1, y: 0 }}
      >
        <div className="mx-auto max-w-sm">
          <div className="mb-3 flex h-6 items-center justify-center gap-4 text-sm text-ink-soft" aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={course.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex items-center gap-4"
              >
                <span className="flex items-center gap-1.5">
                  <Layers className="size-4" aria-hidden="true" />
                  <span className="num">{faNum(course.lessons)}</span> درس
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="size-4" aria-hidden="true" />
                  <span className="num">{faNum(course.hours)}</span> ساعت
                </span>
              </motion.div>
            </AnimatePresence>
          </div>
          <motion.button
            type="button"
            onClick={enter}
            disabled={!course.available}
            whileHover={course.available ? { scale: 1.03 } : undefined}
            whileTap={course.available ? { scale: 0.97 } : undefined}
            className="group relative flex h-14 w-full items-center justify-center gap-3 overflow-hidden rounded-full text-base font-bold disabled:cursor-not-allowed"
            initial={false}
            animate={{
              backgroundColor: course.available ? "#1e1b2e" : "rgba(255,255,255,0.5)",
              color: course.available ? "#ffffff" : "rgba(30,27,46,0.55)",
            }}
            style={{ boxShadow: course.available ? `0 18px 40px -14px ${discipline.palette.accent}` : "none" }}
          >
            {course.available ? (
              <>
                <span>ورود به دنیای {course.title}</span>
                <span className="grid size-8 place-items-center rounded-full bg-white/15 transition-transform group-hover:-translate-x-1">
                  <ArrowLeft className="size-4" aria-hidden="true" />
                </span>
              </>
            ) : (
              <span>این دوره به‌زودی منتشر می‌شود</span>
            )}
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}
