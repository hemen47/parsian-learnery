"use client";

import { motion, useAnimationFrame, useReducedMotion } from "motion/react";
import { TriangleAlert, Zap } from "lucide-react";
import { useId, useRef, useState } from "react";
import { faNum } from "@/lib/data";

const LOOP = "M 70 60 H 330 V 200 H 70 Z"; // clockwise circuit loop
const DOTS = 14;
const LED_MAX_MA = 20;

const fmt = (n: number, d = 1) => faNum(Number(n.toFixed(d)), { maximumFractionDigits: d });

/**
 * Interactive Ohm's-law bench: battery → resistor → LED.
 * Electron speed, LED glow and readouts respond live to V and R.
 */
export function OhmLab() {
  const [v, setV] = useState(9);
  const [r, setR] = useState(470);
  const reduce = useReducedMotion();
  const pathRef = useRef<SVGPathElement>(null);
  const dotRefs = useRef<(SVGCircleElement | null)[]>([]);
  const phase = useRef(0);
  const vId = useId();
  const rId = useId();

  const mA = (v / r) * 1000;
  const over = mA > LED_MAX_MA;
  const glow = Math.min(1, mA / LED_MAX_MA);

  useAnimationFrame((_, delta) => {
    const path = pathRef.current;
    if (!path) return;
    const len = path.getTotalLength();
    if (!reduce) phase.current = (phase.current + (delta / 1000) * mA * 7) % len;
    const gap = len / DOTS;
    dotRefs.current.forEach((c, i) => {
      if (!c) return;
      const p = path.getPointAtLength((phase.current + i * gap) % len);
      c.setAttribute("cx", p.x.toFixed(1));
      c.setAttribute("cy", p.y.toFixed(1));
    });
  });

  return (
    <section aria-labelledby="lab-h" className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#071027]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(34,211,238,0.14),transparent_60%)]" aria-hidden="true" />
      <div className="relative flex items-center justify-between gap-3 border-b border-white/5 px-5 py-4">
        <div>
          <p dir="ltr" className="text-end font-mono text-[10px] tracking-[0.3em] text-circuit uppercase">
            Lab · Ohm&apos;s law
          </p>
          <h3 id="lab-h" className="text-lg font-extrabold">
            آزمایشگاه قانون اهم
          </h3>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-circuit/10 px-3 py-1 text-xs font-bold text-circuit">
          <Zap className="size-3.5" aria-hidden="true" />
          زنده
        </span>
      </div>

      <div className="relative grid gap-5 p-5 md:grid-cols-[1.3fr_1fr]">
        {/* circuit visual */}
        <div dir="ltr">
          <svg viewBox="0 0 400 260" className="w-full" role="img" aria-label={`مدار: باتری ${fmt(v)} ولت، مقاومت ${faNum(r)} اهم، جریان ${fmt(mA)} میلی‌آمپر`}>
            <defs>
              <filter id="lab-glow" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="6" />
              </filter>
              <radialGradient id="led-g">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset="0.4" stopColor={over ? "#ff6b6b" : "#4ade80"} />
                <stop offset="1" stopColor={over ? "#ff6b6b" : "#4ade80"} stopOpacity="0" />
              </radialGradient>
            </defs>
            <path ref={pathRef} d={LOOP} fill="none" stroke="#1f3a6b" strokeWidth="6" strokeLinejoin="round" />
            <path d={LOOP} fill="none" stroke="#22d3ee" strokeOpacity={0.25 + glow * 0.5} strokeWidth="2" strokeLinejoin="round" />
            {Array.from({ length: DOTS }).map((_, i) => (
              <circle key={i} ref={(el) => void (dotRefs.current[i] = el)} r="3.2" fill="#e6f1ff" opacity={0.85} />
            ))}

            {/* battery (left) */}
            <g transform="translate(70 130)">
              <rect x="-26" y="-44" width="52" height="88" rx="10" fill="#0b1834" stroke="#3b82f6" strokeWidth="2" />
              <rect x="-10" y="-52" width="20" height="8" rx="2" fill="#3b82f6" />
              <motion.rect
                x="-18"
                width="36"
                rx="4"
                fill="#22d3ee"
                animate={{ height: (v / 12) * 70, y: 36 - (v / 12) * 70 }}
                transition={{ type: "spring", stiffness: 200, damping: 24 }}
                opacity={0.8}
              />
              <text y="70" textAnchor="middle" fill="#93a9cc" fontSize="13" fontFamily="var(--font-mono)">
                {v.toFixed(1)} V
              </text>
            </g>

            {/* resistor (top) */}
            <g transform="translate(200 60)">
              <rect x="-48" y="-14" width="96" height="28" rx="14" fill="#e9d5a8" />
              {["#facc15", "#7c3aed", "#78350f", "#d4a017"].map((c, i) => (
                <rect key={c} x={-30 + i * 16} y="-14" width="7" height="28" fill={c} />
              ))}
              <rect x="-40" y="-10" width="80" height="5" rx="2.5" fill="#fff" opacity="0.4" />
              <text y="-26" textAnchor="middle" fill="#93a9cc" fontSize="13" fontFamily="var(--font-mono)">
                {r} Ω
              </text>
            </g>

            {/* LED (right) */}
            <g transform="translate(330 130)">
              <motion.circle
                r="46"
                fill="url(#led-g)"
                filter="url(#lab-glow)"
                animate={over && !reduce ? { opacity: [0.9, 0.3, 1, 0.4, 0.9] } : { opacity: 0.15 + glow * 0.85 }}
                transition={over ? { duration: 0.5, repeat: Infinity } : { duration: 0.3 }}
              />
              <path d="M -16 6 V -12 A 16 16 0 0 1 16 -12 V 6 Z" fill={over ? "#ff8a8a" : "#86efac"} opacity={0.35 + glow * 0.65} />
              <rect x="-20" y="6" width="40" height="7" rx="2" fill="#cbd5e1" />
              <text y="40" textAnchor="middle" fill="#93a9cc" fontSize="13" fontFamily="var(--font-mono)">
                LED
              </text>
            </g>
          </svg>
        </div>

        {/* controls + readout */}
        <div className="flex flex-col gap-5">
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor={vId} className="text-sm font-bold">
                ولتاژ باتری
              </label>
              <span className="num text-lg font-extrabold text-circuit">
                {fmt(v)} <span className="text-xs text-signal-muted">V</span>
              </span>
            </div>
            <input id={vId} type="range" min={0} max={12} step={0.5} value={v} onChange={(e) => setV(+e.target.value)} className="mt-2 h-8 w-full accent-[#22d3ee]" />
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor={rId} className="text-sm font-bold">
                مقاومت
              </label>
              <span className="num text-lg font-extrabold text-circuit">
                {faNum(r)} <span className="text-xs text-signal-muted">Ω</span>
              </span>
            </div>
            <input id={rId} type="range" min={100} max={1000} step={10} value={r} onChange={(e) => setR(+e.target.value)} className="mt-2 h-8 w-full accent-[#22d3ee]" />
          </div>

          <div className={`rounded-2xl border p-4 transition-colors ${over ? "border-red-400/40 bg-red-500/10" : "border-white/10 bg-white/[0.03]"}`} aria-live="polite">
            <p className="text-xs text-signal-muted">جریان عبوری</p>
            <p className="num mt-1 text-3xl font-extrabold">
              {fmt(mA)} <span className="text-base text-signal-muted">mA</span>
            </p>
            <p dir="ltr" className="mt-2 text-end font-mono text-xs text-signal-muted">
              I = V / R = {v.toFixed(1)} / {r} = {mA.toFixed(1)} mA
            </p>
            {over ? (
              <p className="mt-3 flex items-start gap-2 text-sm font-bold text-red-300">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                جریان از {faNum(LED_MAX_MA)} میلی‌آمپر بیشتر است و LED می‌سوزد! مقاومت را بیشتر یا ولتاژ را کمتر کن.
              </p>
            ) : (
              <p className="mt-3 text-sm text-success">
                {mA < 2 ? "جریان خیلی کم است؛ LED تقریباً خاموش است." : "جریان در محدوده‌ی امن LED است."}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
