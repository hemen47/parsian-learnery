"use client";

import { AnimatePresence, motion, useDragControls } from "motion/react";
import { BookOpen, Check, CircleCheck, Clapperboard, Clock, Cpu, FlaskConical, Lock, Play, Target, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { faNum, pad2, pcbCourse, type LessonFormat, type Module } from "@/lib/data";
import type { LessonStatus } from "@/lib/progress";

const FORMAT: Record<LessonFormat, { label: string; Icon: typeof BookOpen }> = {
  text: { label: "متن", Icon: BookOpen },
  diagram: { label: "دیاگرام", Icon: Cpu },
  interactive: { label: "آزمایشگاه تعاملی", Icon: FlaskConical },
  quiz: { label: "آزمونک", Icon: Target },
  video: { label: "ویدیو", Icon: Clapperboard },
};

const STATUS_LABEL: Record<LessonStatus, string> = {
  completed: "تکمیل‌شده",
  active: "درس فعلی",
  available: "در دسترس",
  locked: "قفل",
};

export function StatusGlyph({ status, className = "size-4" }: { status: LessonStatus; className?: string }) {
  if (status === "completed") return <Check className={className} aria-hidden="true" />;
  if (status === "locked") return <Lock className={className} aria-hidden="true" />;
  if (status === "active") return <Play className={`${className} fill-current`} aria-hidden="true" />;
  return <span className="block size-2 rounded-full bg-current" aria-hidden="true" />;
}

export function UnitSheet({
  module,
  highlight,
  statusOf,
  onClose,
  onOpenLesson,
}: {
  module: Module | null;
  highlight: string | null;
  statusOf: (id: string) => LessonStatus;
  onClose: () => void;
  onOpenLesson: (id: string) => void;
}) {
  const controls = useDragControls();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!module) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    return () => window.removeEventListener("keydown", onKey);
  }, [module, onClose]);

  const idx = module ? pcbCourse.modules.findIndex((m) => m.id === module.id) : 0;
  const done = module ? module.lessons.filter((l) => statusOf(l.id) === "completed").length : 0;
  const next = module?.lessons.find((l) => statusOf(l.id) === "active") ?? module?.lessons.find((l) => statusOf(l.id) === "available");
  const locked = module ? module.lessons.every((l) => statusOf(l.id) === "locked") : false;

  return (
    <AnimatePresence>
      {module && (
        <motion.aside
          key={module.id}
          role="dialog"
          aria-modal="false"
          aria-labelledby="unit-title"
          className="fixed inset-x-0 bottom-0 z-40 flex max-h-[58dvh] flex-col rounded-t-[32px] border border-white/10 bg-navy/85 text-signal shadow-[0_-30px_80px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl md:inset-y-4 md:right-auto md:left-4 md:max-h-none md:w-[420px] md:rounded-[32px]"
          initial={{ y: "100%", opacity: 0.6 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0, transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } }}
          transition={{ type: "spring", stiffness: 210, damping: 28 }}
          drag="y"
          dragListener={false}
          dragControls={controls}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.7 }}
          onDragEnd={(_, info) => {
            if (info.offset.y > 110 || info.velocity.y > 600) onClose();
          }}
        >
          {/* luminous top edge */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-10 top-0 h-px bg-linear-to-l from-transparent via-circuit to-transparent" />

          <div
            className="flex shrink-0 touch-none justify-center pt-3 pb-1 md:hidden"
            onPointerDown={(e) => controls.start(e)}
            aria-hidden="true"
          >
            <span className="h-1.5 w-12 rounded-full bg-white/25" />
          </div>

          <div className="flex items-start justify-between gap-3 px-6 pt-2 md:pt-6">
            <div>
              <p dir="ltr" className="text-end font-mono text-[11px] tracking-[0.25em] text-circuit uppercase">
                {module.code} · {module.part}
              </p>
              <h2 id="unit-title" className="mt-1 text-2xl font-extrabold">
                <span className="text-signal-muted">ماژول {pad2(idx + 1)} — </span>
                {module.title}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="بستن و بازگشت به نقشه"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-white/5 text-signal-muted transition-colors hover:bg-white/10 hover:text-signal"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 px-6">
            <div className="flex items-center justify-between text-xs text-signal-muted">
              <span>پیشرفت ماژول</span>
              <span className="num">
                {faNum(done)} از {faNum(module.lessons.length)} درس
              </span>
            </div>
            <div className="mt-2 flex gap-1.5" aria-hidden="true">
              {module.lessons.map((l) => {
                const st = statusOf(l.id);
                return (
                  <motion.span
                    key={l.id}
                    className="h-1.5 flex-1 rounded-full"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    style={{
                      originX: 1,
                      background:
                        st === "completed" ? "#22d3ee" : st === "active" ? "linear-gradient(90deg,#3b82f6,#e6f1ff)" : "rgba(255,255,255,0.1)",
                      boxShadow: st === "completed" ? "0 0 10px rgba(34,211,238,0.6)" : "none",
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className="scrollbar-none mt-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-[max(env(safe-area-inset-bottom),20px)]">
            <section aria-labelledby="obj-h">
              <h3 id="obj-h" className="text-sm font-bold text-signal-muted">
                در این ماژول یاد می‌گیری
              </h3>
              <ul className="mt-2 space-y-2">
                {module.objectives.map((o, i) => (
                  <motion.li
                    key={o}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.12 + i * 0.05 }}
                    className="flex gap-2.5 text-[15px] leading-7"
                  >
                    <CircleCheck className="mt-1.5 size-4 shrink-0 text-circuit" aria-hidden="true" />
                    {o}
                  </motion.li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="lessons-h" className="mt-6">
              <h3 id="lessons-h" className="text-sm font-bold text-signal-muted">
                درس‌ها
              </h3>
              <ol className="mt-2 space-y-2">
                {module.lessons.map((l, i) => {
                  const st = statusOf(l.id);
                  const isLocked = st === "locked";
                  return (
                    <motion.li
                      key={l.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.18 + i * 0.05, type: "spring", stiffness: 200, damping: 24 }}
                    >
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => onOpenLesson(l.id)}
                        aria-describedby={isLocked ? "lock-reason" : undefined}
                        className={`group flex min-h-16 w-full items-center gap-3 rounded-2xl border p-3 text-start transition-colors ${
                          highlight === l.id
                            ? "border-circuit/60 bg-circuit/10"
                            : "border-white/5 bg-white/[0.03] hover:border-white/15 hover:bg-white/[0.06]"
                        } disabled:cursor-not-allowed disabled:opacity-55`}
                      >
                        <span
                          className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                            st === "completed"
                              ? "bg-circuit text-void"
                              : st === "active"
                                ? "bg-signal text-void shadow-[0_0_18px_rgba(230,241,255,0.5)]"
                                : st === "locked"
                                  ? "bg-white/5 text-signal-muted"
                                  : "bg-circuit-blue/20 text-circuit"
                          }`}
                        >
                          <StatusGlyph status={st} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-bold">
                            <span className="num text-signal-muted">{pad2(i + 1)}. </span>
                            {l.title}
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-signal-muted">
                            <span className="flex items-center gap-1">
                              <Clock className="size-3" aria-hidden="true" />
                              <span className="num">{faNum(l.minutes)}</span> دقیقه
                            </span>
                            {l.format.map((f) => {
                              const F = FORMAT[f];
                              return (
                                <span key={f} className="flex items-center gap-1">
                                  <F.Icon className="size-3" aria-hidden="true" />
                                  {F.label}
                                </span>
                              );
                            })}
                          </span>
                        </span>
                        <span className="sr-only">{STATUS_LABEL[st]}</span>
                      </button>
                    </motion.li>
                  );
                })}
              </ol>
              {locked && (
                <p id="lock-reason" className="mt-3 flex items-center gap-2 rounded-xl bg-warn/10 p-3 text-sm text-warn">
                  <Lock className="size-4 shrink-0" aria-hidden="true" />
                  برای باز شدن این ماژول، ابتدا درس‌های ماژول قبلی را کامل کن.
                </p>
              )}
            </section>

            {next && (
              <motion.button
                type="button"
                onClick={() => onOpenLesson(next.id)}
                whileTap={{ scale: 0.97 }}
                className="relative mt-6 flex h-14 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-circuit text-base font-extrabold text-void shadow-[0_0_40px_-6px_rgba(34,211,238,0.7)]"
              >
                <Play className="size-4 fill-current" aria-hidden="true" />
                {statusOf(next.id) === "active" ? "ادامه از" : "شروع"}: {next.title}
              </motion.button>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
