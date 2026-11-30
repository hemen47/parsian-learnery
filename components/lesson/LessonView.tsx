"use client";

import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import { ArrowLeft, ArrowRight, BookOpen, Check, Clapperboard, Clock, Lock, Map as MapIcon, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { faNum, pad2, pcbCourse } from "@/lib/data";
import type { LessonStatus } from "@/lib/progress";
import { OhmLab } from "./OhmLab";
import { Quiz } from "./Quiz";
import { VideoUnit } from "./VideoUnit";

const reveal = {
  initial: { opacity: 0, y: 24, filter: "blur(6px)" },
  whileInView: { opacity: 1, y: 0, filter: "blur(0px)" },
  viewport: { once: true, margin: "-40px" },
  transition: { type: "spring", stiffness: 90, damping: 18 },
} as const;

/** Animated schematic used as the lesson hero: battery → resistor → LED with current flow. */
function SchematicHero({ seed }: { seed: number }) {
  const zig = "M 150 60 l 8 -14 l 14 28 l 14 -28 l 14 28 l 14 -28 l 8 14";
  const loop = "M 60 60 H 150 M 230 60 H 320 V 150 M 320 190 V 220 H 60 V 140 M 60 100 V 60";
  return (
    <svg viewBox="0 0 380 260" className="w-full max-w-[420px]" aria-hidden="true">
      <defs>
        <filter id="sch-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g fill="none" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" filter="url(#sch-glow)">
        <motion.path d={loop} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }} />
        <motion.path d={zig} stroke="#e6f1ff" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8, delay: 0.9 }} />
        {/* battery */}
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }}>
          <path d="M 40 100 H 80 M 48 112 H 72 M 40 124 H 80 M 48 136 H 72" stroke="#e6f1ff" />
        </motion.g>
        {/* LED */}
        <motion.g initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.3, type: "spring" }} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
          <path d="M 304 150 H 336 L 320 190 Z M 304 190 H 336" stroke="#e6f1ff" />
          <path d="M 342 160 l 14 -10 M 346 174 l 14 -10" stroke="#4ade80" />
        </motion.g>
      </g>
      <path d={loop} fill="none" stroke="#fff" strokeWidth="2" className="trace-flow" style={{ animationDelay: `${-seed}s` }} />
      <text x="190" y="104" textAnchor="middle" fill="#93a9cc" fontFamily="var(--font-mono)" fontSize="12">R1</text>
      <text x="24" y="122" textAnchor="middle" fill="#93a9cc" fontFamily="var(--font-mono)" fontSize="12">V1</text>
      <text x="350" y="206" textAnchor="middle" fill="#93a9cc" fontFamily="var(--font-mono)" fontSize="12">D1</text>
    </svg>
  );
}

export function LessonView({
  lessonId,
  statusOf,
  onComplete,
  onBack,
  onNavigate,
}: {
  lessonId: string;
  statusOf: (id: string) => LessonStatus;
  onComplete: (id: string) => void;
  onBack: () => void;
  onNavigate: (id: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ container: scrollRef });
  const bar = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });
  const [quizDoneFor, setQuizDoneFor] = useState<string | null>(null);
  const [completedFor, setCompletedFor] = useState<string | null>(null);
  const [watch, setWatch] = useState<{ id: string; f: number }>({ id: "", f: 0 });
  const quizDone = quizDoneFor === lessonId;
  const justCompleted = completedFor === lessonId;

  const mi = pcbCourse.modules.findIndex((m) => m.lessons.some((l) => l.id === lessonId));
  const mod = pcbCourse.modules[mi];
  const li = mod.lessons.findIndex((l) => l.id === lessonId);
  const lesson = mod.lessons[li];
  const flat = pcbCourse.modules.flatMap((m) => m.lessons);
  const gi = flat.findIndex((l) => l.id === lessonId);
  const prev = flat[gi - 1];
  const next = flat[gi + 1];
  const status = statusOf(lessonId);
  const completed = status === "completed";
  const video = lesson.video;
  const watchedEnough = !video || (watch.id === lessonId && watch.f >= video.requiredWatch);
  const canFinish = quizDone && watchedEnough;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [lessonId]);

  const finish = () => {
    onComplete(lessonId);
    setCompletedFor(lessonId);
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 bg-void text-signal"
      initial={{ opacity: 0, scale: 1.06, filter: "blur(12px)" }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, scale: 1.04, filter: "blur(10px)", transition: { duration: 0.3 } }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_40%_at_50%_0%,rgba(59,130,246,0.18),transparent_70%)]" aria-hidden="true" />

      <div ref={scrollRef} className="relative h-full overflow-y-auto overscroll-contain">
        {/* header */}
        <header className="sticky top-0 z-20 border-b border-white/5 bg-void/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pt-[max(env(safe-area-inset-top),12px)] pb-3">
            <button
              type="button"
              onClick={onBack}
              className="flex h-11 shrink-0 items-center gap-2 rounded-full border border-white/10 bg-navy/70 ps-3 pe-4 text-sm font-bold hover:bg-navy-2"
            >
              <ArrowRight className="size-4" aria-hidden="true" />
              <MapIcon className="size-4" aria-hidden="true" />
              نقشه
            </button>
            <nav aria-label="مسیر" className="min-w-0 flex-1 text-xs text-signal-muted">
              <p className="truncate">
                طراحی PCB › ماژول {pad2(mi + 1)} — {mod.title}
              </p>
              <p className="truncate text-sm font-bold text-signal">{lesson.title}</p>
            </nav>
          </div>
          <div className="mx-auto flex max-w-3xl gap-1 px-4 pb-3" aria-label={`درس ${faNum(li + 1)} از ${faNum(mod.lessons.length)}`}>
            {mod.lessons.map((l) => {
              const st = statusOf(l.id);
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => st !== "locked" && onNavigate(l.id)}
                  disabled={st === "locked"}
                  aria-label={l.title}
                  aria-current={l.id === lessonId ? "step" : undefined}
                  className="flex h-4 flex-1 items-center disabled:cursor-not-allowed"
                >
                  <span
                    className={`block h-1 w-full rounded-full ${
                      l.id === lessonId ? "bg-signal shadow-[0_0_10px_#e6f1ff]" : st === "completed" ? "bg-circuit" : "bg-white/10"
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <motion.div className="absolute inset-x-0 bottom-0 h-px origin-right bg-circuit" style={{ scaleX: bar }} aria-hidden="true" />
        </header>

        <AnimatePresence mode="wait">
          <motion.article
            key={lessonId}
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 30 }}
            transition={{ type: "spring", stiffness: 140, damping: 22 }}
            className="mx-auto max-w-3xl px-5 pt-8 pb-40"
          >
            {/* hero */}
            <div className={`grid items-center gap-6 ${video ? "" : "md:grid-cols-[1fr_auto]"}`}>
              <div>
                <p dir="ltr" className="text-end font-mono text-[11px] tracking-[0.3em] text-circuit uppercase">
                  {mod.code} · Lesson {String(li + 1).padStart(2, "0")}
                </p>
                <h1 className="mt-2 text-[clamp(1.75rem,6vw,2.6rem)] leading-tight font-extrabold text-balance">{lesson.title}</h1>
                <p className="mt-3 text-[17px] leading-8 text-signal-muted">{lesson.summary}</p>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5">
                    <Clock className="size-3.5" aria-hidden="true" />
                    <span className="num">{faNum(lesson.minutes)}</span> دقیقه
                  </span>
                  <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5">
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    ماژول {pad2(mi + 1)} · درس {pad2(li + 1)}
                  </span>
                  {video && (
                    <span className="flex items-center gap-1.5 rounded-full bg-circuit-blue/20 px-3 py-1.5 font-bold text-circuit">
                      <Clapperboard className="size-3.5" aria-hidden="true" />
                      واحد ویدیویی
                    </span>
                  )}
                  {completed && (
                    <span className="flex items-center gap-1.5 rounded-full bg-circuit/15 px-3 py-1.5 font-bold text-circuit">
                      <Check className="size-3.5" aria-hidden="true" />
                      تکمیل‌شده
                    </span>
                  )}
                </div>
              </div>
              {!video && (
                <div className="flex justify-center rounded-[28px] border border-white/5 bg-[#071027] p-4">
                  <SchematicHero seed={gi} />
                </div>
              )}
            </div>

            {video && (
              <motion.div {...reveal} className="mt-8">
                <VideoUnit key={lessonId} lessonId={lessonId} video={video} onWatchedChange={(f) => setWatch({ id: lessonId, f })} />
              </motion.div>
            )}

            {/* body */}
            <div className="prose-fa mt-8 text-[17px] text-signal/90">
              {lesson.body.map((p, i) => (
                <motion.p key={i} {...reveal}>
                  {p}
                </motion.p>
              ))}
            </div>

            <motion.ul {...reveal} className="mt-6 flex flex-wrap gap-2" aria-label="نکته‌های کلیدی">
              {lesson.keyPoints.map((k) => (
                <li key={k} className="flex items-center gap-2 rounded-2xl border border-circuit/25 bg-circuit/5 px-3.5 py-2 text-sm font-bold">
                  <Sparkles className="size-3.5 text-circuit" aria-hidden="true" />
                  {k}
                </li>
              ))}
            </motion.ul>

            {lesson.lab === "ohm" && (
              <motion.div {...reveal} className="mt-10">
                <OhmLab />
              </motion.div>
            )}

            <motion.div {...reveal} className="mt-10">
              <Quiz key={lessonId} questions={lesson.quiz} onComplete={() => setQuizDoneFor(lessonId)} />
            </motion.div>

            {/* completion */}
            <motion.div {...reveal} className="relative mt-10 overflow-hidden rounded-[28px] border border-white/10 bg-navy/60 p-5">
              <AnimatePresence mode="wait">
                {completed || justCompleted ? (
                  <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-3 text-center" role="status">
                    <motion.span
                      className="grid size-16 place-items-center rounded-full bg-circuit text-void shadow-[0_0_40px_rgba(34,211,238,0.7)]"
                      initial={{ scale: 0, rotate: -90 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 220, damping: 14 }}
                    >
                      <Check className="size-8" strokeWidth={3} aria-hidden="true" />
                    </motion.span>
                    <p className="text-lg font-extrabold">این درس کامل شد؛ مسیر بعدی روی برد روشن شد.</p>
                    {next && statusOf(next.id) !== "locked" && (
                      <button
                        type="button"
                        onClick={() => onNavigate(next.id)}
                        className="mt-1 flex h-12 items-center gap-2 rounded-full bg-circuit px-5 font-extrabold text-void shadow-[0_0_30px_-4px_rgba(34,211,238,0.7)]"
                      >
                        درس بعدی: {next.title}
                        <ArrowLeft className="size-4" aria-hidden="true" />
                      </button>
                    )}
                  </motion.div>
                ) : (
                  <motion.div key="todo" exit={{ opacity: 0 }} className="flex flex-col items-center gap-3 text-center">
                    <p className="text-signal-muted">{canFinish
                        ? "عالی! حالا می‌توانی این درس را تکمیل کنی."
                        : video && !watchedEnough
                          ? quizDone
                            ? "پرسش‌ها را جواب دادی؛ حالا ویدیو را تا انتها تماشا کن."
                            : "برای تکمیل درس، ویدیو را تماشا کن و به پرسش‌های بالا پاسخ بده."
                          : "برای تکمیل درس، به پرسش‌های بالا پاسخ بده."}</p>
                    <motion.button
                      type="button"
                      onClick={finish}
                      disabled={!canFinish || status === "locked"}
                      whileTap={{ scale: 0.97 }}
                      className="flex h-14 w-full max-w-sm items-center justify-center gap-2 rounded-2xl bg-circuit text-base font-extrabold text-void shadow-[0_0_40px_-6px_rgba(34,211,238,0.7)] transition-opacity disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                    >
                      {status === "locked" ? <Lock className="size-4" aria-hidden="true" /> : <Check className="size-5" aria-hidden="true" />}
                      تکمیل درس
                    </motion.button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* prev / next */}
            <nav aria-label="درس‌های مجاور" className="mt-8 grid grid-cols-2 gap-3">
              {prev ? (
                <button
                  type="button"
                  onClick={() => onNavigate(prev.id)}
                  className="flex min-h-16 items-center gap-2 rounded-2xl border border-white/10 p-3 text-start hover:bg-white/5"
                >
                  <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-xs text-signal-muted">درس قبلی</span>
                    <span className="block truncate text-sm font-bold">{prev.title}</span>
                  </span>
                </button>
              ) : (
                <span />
              )}
              {next && (
                <button
                  type="button"
                  onClick={() => onNavigate(next.id)}
                  disabled={statusOf(next.id) === "locked"}
                  className="flex min-h-16 items-center justify-end gap-2 rounded-2xl border border-white/10 p-3 text-end hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="min-w-0">
                    <span className="block text-xs text-signal-muted">{statusOf(next.id) === "locked" ? "قفل — ابتدا این ماژول را کامل کن" : "درس بعدی"}</span>
                    <span className="block truncate text-sm font-bold">{next.title}</span>
                  </span>
                  <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                </button>
              )}
            </nav>
          </motion.article>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
