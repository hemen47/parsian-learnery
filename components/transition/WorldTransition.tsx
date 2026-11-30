"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo } from "react";
import { CourseArt } from "@/components/clay/DisciplineArt";
import { radialTraces } from "@/lib/circuit";

const T = 3.1; // seconds
const REVEAL_AT = 2.25;

/**
 * Cinematic bridge from the soft clay world to the spatial circuit world:
 * the chosen object rushes toward the camera, the scene blurs, a navy aperture
 * opens from its core and circuit traces race outward to become the roadmap.
 */
export function WorldTransition({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const reduce = useReducedMotion();
  const traces = useMemo(() => radialTraces(0, 0, 26), []);

  useEffect(() => {
    const t1 = window.setTimeout(onReveal, (reduce ? 0.35 : REVEAL_AT) * 1000);
    const t2 = window.setTimeout(onDone, (reduce ? 0.8 : T) * 1000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (reduce) {
    return (
      <motion.div
        className="fixed inset-0 z-50 bg-void"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 0] }}
        transition={{ duration: 0.8, times: [0, 0.45, 1] }}
        aria-hidden="true"
      />
    );
  }

  const t = (s: number) => s / T; // seconds → normalised time

  return (
    <motion.div
      className="fixed inset-0 z-50 overflow-hidden"
      initial={{ opacity: 1 }}
      animate={{ opacity: [1, 1, 0] }}
      transition={{ duration: T, times: [0, t(REVEAL_AT + 0.05), 1], ease: "easeInOut" }}
      role="status"
      aria-label="در حال ورود به محیط یادگیری طراحی PCB"
    >
      {/* 1 — the clay world defocuses */}
      <motion.div
        className="absolute inset-0"
        initial={{ backdropFilter: "blur(0px)", backgroundColor: "rgba(251,248,244,0)" }}
        animate={{ backdropFilter: "blur(14px)", backgroundColor: "rgba(251,248,244,0.35)" }}
        transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
      />

      {/* 2 — navy aperture opens from the object's core */}
      <motion.div
        className="absolute inset-0 bg-void"
        initial={{ clipPath: "circle(0% at 50% 50%)" }}
        animate={{ clipPath: ["circle(0% at 50% 50%)", "circle(0% at 50% 50%)", "circle(9% at 50% 50%)", "circle(150% at 50% 50%)"] }}
        transition={{ duration: 1.9, times: [0, 0.32, 0.5, 1], ease: [0.76, 0, 0.24, 1] }}
      >
        <motion.div
          className="absolute inset-0"
          style={{ background: "radial-gradient(circle at 50% 50%, rgba(34,211,238,0.35), rgba(59,130,246,0.14) 30%, transparent 62%)" }}
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: [0.3, 1.4, 1], opacity: [0, 1, 0.8] }}
          transition={{ duration: 2, delay: 0.7, ease: "easeOut" }}
        />
        <svg viewBox="-500 -500 1000 1000" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
          <defs>
            <filter id="tr-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g filter="url(#tr-glow)">
            {traces.map((tr, i) => (
              <g key={i}>
                <motion.path
                  d={tr.d}
                  fill="none"
                  stroke={i % 3 === 0 ? "#e6f1ff" : i % 2 ? "#22d3ee" : "#3b82f6"}
                  strokeWidth={i % 4 === 0 ? 2.2 : 1.3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: [0, 1, 0.75] }}
                  transition={{ duration: 1.1, delay: 0.95 + tr.delay, ease: [0.22, 1, 0.36, 1] }}
                />
                <motion.circle
                  cx={tr.end[0]}
                  cy={tr.end[1]}
                  r={3.5}
                  fill="#fff"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: [0, 1.6, 1], opacity: 1 }}
                  transition={{ duration: 0.5, delay: 1.85 + tr.delay }}
                  style={{ transformBox: "fill-box", transformOrigin: "center" }}
                />
              </g>
            ))}
          </g>
        </svg>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(2,5,12,0.85))]" />
      </motion.div>

      {/* 3 — the chosen object rushes toward the camera and dissolves into light */}
      <div className="absolute inset-0 grid place-items-center">
        <motion.div
          className="size-[min(62vw,320px)]"
          initial={{ scale: 0.7, opacity: 0, rotate: 0 }}
          animate={{
            scale: [0.7, 1, 1.12, 5],
            opacity: [0, 1, 1, 0],
            rotate: [0, 0, -6, -18],
            filter: ["blur(0px)", "blur(0px)", "blur(0px)", "blur(18px)"],
          }}
          transition={{ duration: 1.7, times: [0, 0.22, 0.5, 1], ease: [0.7, 0, 0.3, 1] }}
        >
          <CourseArt icon="pcb" className="size-full" />
        </motion.div>
      </div>

      {/* 4 — caption */}
      <div className="absolute inset-x-0 bottom-[18%] flex flex-col items-center gap-2 text-center">
        <motion.p
          dir="ltr"
          className="font-mono text-[11px] tracking-[0.4em] text-circuit uppercase"
          initial={{ opacity: 0, y: 8, letterSpacing: "0.1em" }}
          animate={{ opacity: [0, 1, 1, 0], y: 0, letterSpacing: "0.4em" }}
          transition={{ duration: 1.5, delay: 1.0, times: [0, 0.2, 0.75, 1] }}
        >
          Booting · PCB-Design
        </motion.p>
        <motion.p
          className="text-lg font-bold text-signal"
          initial={{ opacity: 0, y: 12, filter: "blur(8px)" }}
          animate={{ opacity: [0, 1, 1, 0], y: 0, filter: "blur(0px)" }}
          transition={{ duration: 1.5, delay: 1.1, times: [0, 0.25, 0.75, 1] }}
        >
          ورود به دنیای طراحی مدار
        </motion.p>
      </div>
    </motion.div>
  );
}
