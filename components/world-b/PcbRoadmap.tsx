"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { ArrowRight, Check, LocateFixed, Lock, Minus, Play, Plus } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/world-a/Brand";
import { backgroundTraces } from "@/lib/circuit";
import { faNum, pad2, pcbCourse } from "@/lib/data";
import type { LessonStatus } from "@/lib/progress";
import { IC_H, IC_W, buildLayout } from "@/lib/roadmap-layout";
import { UnitSheet } from "./UnitSheet";

type Progress = {
  statusOf: (id: string) => LessonStatus;
  percent: number;
  active: { id: string; moduleId: string } | null;
};

const camSpring = { type: "spring", stiffness: 60, damping: 18, mass: 1 } as const;
const MAX_S = 2.6;
const PANEL_W = 436;

const traceStyle = (st: LessonStatus) =>
  st === "completed"
    ? { stroke: "#22d3ee", opacity: 0.95, width: 3 }
    : st === "active"
      ? { stroke: "#7dd3fc", opacity: 0.9, width: 3 }
      : st === "available"
        ? { stroke: "#3b82f6", opacity: 0.5, width: 2.4 }
        : { stroke: "#1f2d4d", opacity: 1, width: 2.2 };

export function PcbRoadmap({
  progress,
  visible,
  onOpenLesson,
  onExit,
}: {
  progress: Progress;
  visible: boolean;
  onOpenLesson: (id: string) => void;
  onExit: () => void;
}) {
  const reduce = useReducedMotion();
  const L = useMemo(() => buildLayout(), []);
  const bg = useMemo(() => backgroundTraces(L.width, L.height, 70, 21), [L]);
  const { statusOf } = progress;

  const vpRef = useRef<HTMLDivElement>(null);
  const vp = useRef({ w: 390, h: 800 });
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const s = useMotionValue(0.6);
  const [ready, setReady] = useState(false);
  const [openModule, setOpenModule] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [zoomPct, setZoomPct] = useState(100);

  /* ───── camera maths ───── */
  const fitScale = () => Math.min((vp.current.w - 24) / L.width, 1.15);
  const isWide = () => vp.current.w >= 768;
  const bounds = useCallback(
    (scale: number) => {
      const { w, h } = vp.current;
      const bw = L.width * scale;
      const bh = L.height * scale;
      const m = 80;
      const bx: [number, number] = bw + 2 * m < w ? [(w - bw) / 2, (w - bw) / 2] : [w - bw - m, m];
      const by: [number, number] = bh + 2 * m < h ? [(h - bh) / 2, (h - bh) / 2] : [h - bh - m - 40, m + 40];
      return { bx, by };
    },
    [L],
  );
  const clamp = (v: number, [a, b]: [number, number]) => Math.min(b, Math.max(a, v));

  const flyTo = useCallback(
    (bx: number, by: number, scale: number, anchor?: [number, number], instant = false) => {
      const { w, h } = vp.current;
      const [ax, ay] = anchor ?? [w / 2, h / 2];
      const sc = Math.min(MAX_S, Math.max(fitScale() * 0.8, scale));
      const b = bounds(sc);
      const tx = clamp(ax - bx * sc, b.bx);
      const ty = clamp(ay - by * sc, b.by);
      const opts = reduce || instant ? { duration: 0 } : camSpring;
      animate(x, tx, opts);
      animate(y, ty, opts);
      animate(s, sc, opts);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bounds, reduce],
  );

  const focusAnchor = (): [number, number] => {
    const { w, h } = vp.current;
    return isWide() ? [PANEL_W + 16 + (w - PANEL_W - 16) / 2, h / 2] : [w / 2, Math.max(150, h * 0.27)];
  };

  const focusModule = useCallback(
    (id: string, lessonId: string | null = null) => {
      const m = L.modules.find((mm) => mm.id === id)!;
      const lesson = lessonId ? m.lessons.find((l) => l.id === lessonId) : null;
      const scale = isWide() ? 1.15 : Math.min(1.05, vp.current.w / (IC_W + 150));
      if (lesson) flyTo(lesson.x, lesson.y + 20, scale * 1.15, focusAnchor());
      else flyTo(m.x, m.y + 120, scale, focusAnchor());
      setOpenModule(id);
      setHighlight(lessonId);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [L, flyTo],
  );

  const overview = useCallback(() => {
    const active = progress.active;
    const m = L.modules.find((mm) => mm.id === active?.moduleId) ?? L.modules[0];
    flyTo(L.width / 2, m.y + 140, fitScale());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L, flyTo, progress.active]);

  const closeSheet = useCallback(() => {
    setOpenModule(null);
    setHighlight(null);
    const m = L.modules.find((mm) => mm.id === openModule);
    if (m) flyTo(m.x, m.y + 140, fitScale());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L, flyTo, openModule]);

  const zoomBy = (f: number) => {
    const { w, h } = vp.current;
    const sc = s.get();
    flyTo((w / 2 - x.get()) / sc, (h / 2 - y.get()) / sc, sc * f);
  };

  useMotionValueChange(s, (v) => setZoomPct(Math.round((v / fitScale()) * 100)));

  /* ───── viewport size + intro camera move ───── */
  useLayoutEffect(() => {
    const el = vpRef.current;
    if (!el) return;
    const measure = () => {
      vp.current = { w: el.clientWidth, h: el.clientHeight };
    };
    measure();
    const fs = fitScale();
    const am = L.modules.find((mm) => mm.id === progress.active?.moduleId) ?? L.modules[0];
    // start pulled back & low, then settle — continues the transition's forward motion
    x.set((vp.current.w - L.width * fs * 0.55) / 2);
    y.set(vp.current.h * 0.55 - (am.y + 140) * fs * 0.55);
    s.set(fs * 0.55);
    setReady(true);
    const t = window.setTimeout(() => flyTo(L.width / 2, am.y + 140, fs), 60);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* when returning from a lesson, pull the camera back out of the node */
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (visible && !wasVisible.current && openModule) focusModule(openModule, highlight);
    wasVisible.current = visible;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  /* ───── gestures: pan, inertia, pinch, wheel ───── */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dragging: boolean; sx: number; sy: number; pinch?: { d: number; mx: number; my: number; s0: number; x0: number; y0: number } }>({
    dragging: false,
    sx: 0,
    sy: 0,
  });
  const suppressClick = useRef(false);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = vpRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    x.stop();
    y.stop();
    s.stop();
    if (pointers.current.size === 1) {
      gesture.current = { dragging: false, sx: p.x, sy: p.y };
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.pinch = {
        d: Math.hypot(a.x - b.x, a.y - b.y),
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
        s0: s.get(),
        x0: x.get(),
        y0: y.get(),
      };
      gesture.current.dragging = true;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    const g = gesture.current;
    if (pointers.current.size >= 2 && g.pinch) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const sc = Math.min(MAX_S, Math.max(fitScale() * 0.7, (g.pinch.s0 * d) / g.pinch.d));
      const bx = (g.pinch.mx - g.pinch.x0) / g.pinch.s0;
      const by = (g.pinch.my - g.pinch.y0) / g.pinch.s0;
      s.set(sc);
      x.set(mx - bx * sc);
      y.set(my - by * sc);
      return;
    }
    if (!g.dragging && Math.hypot(p.x - g.sx, p.y - g.sy) > 6) {
      g.dragging = true;
      vpRef.current?.setPointerCapture(e.pointerId);
    }
    if (g.dragging) {
      const b = bounds(s.get());
      const rub = (v: number, [lo, hi]: [number, number]) => (v < lo ? lo - (lo - v) * 0.35 : v > hi ? hi + (v - hi) * 0.35 : v);
      x.set(rub(x.get() + (p.x - prev.x), b.bx));
      y.set(rub(y.get() + (p.y - prev.y), b.by));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (pointers.current.size === 1 && g.pinch) {
      // finishing a pinch → continue as a pan from the remaining finger
      const [rest] = [...pointers.current.values()];
      gesture.current = { dragging: true, sx: rest.x, sy: rest.y };
      return;
    }
    if (pointers.current.size === 0) {
      if (g.dragging) {
        suppressClick.current = true;
        window.setTimeout(() => (suppressClick.current = false), 0);
        const b = bounds(s.get());
        const inertia = (mv: typeof x, [min, max]: [number, number]) =>
          animate(mv, mv.get(), {
            type: "inertia",
            velocity: reduce ? 0 : mv.getVelocity(),
            min,
            max,
            power: 0.35,
            timeConstant: 320,
            bounceStiffness: 220,
            bounceDamping: 30,
          });
        inertia(x, b.bx);
        inertia(y, b.by);
        if (g.pinch) {
          const sc = s.get();
          if (sc < fitScale() * 0.8) zoomBy(1);
        }
      }
      gesture.current = { dragging: false, sx: 0, sy: 0 };
    }
  };

  useEffect(() => {
    const el = vpRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      x.stop();
      y.stop();
      s.stop();
      const p = local(e);
      if (e.ctrlKey || e.metaKey) {
        const sc0 = s.get();
        const sc = Math.min(MAX_S, Math.max(fitScale() * 0.7, sc0 * Math.exp(-e.deltaY * 0.01)));
        const bx = (p.x - x.get()) / sc0;
        const by = (p.y - y.get()) / sc0;
        s.set(sc);
        x.set(p.x - bx * sc);
        y.set(p.y - by * sc);
      } else {
        const b = bounds(s.get());
        x.set(clamp(x.get() - e.deltaX, b.bx));
        y.set(clamp(y.get() - e.deltaY, b.by));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bounds]);

  /* ───── derived state ───── */
  const moduleStatus = (id: string): LessonStatus => {
    const m = pcbCourse.modules.find((mm) => mm.id === id)!;
    const sts = m.lessons.map((l) => statusOf(l.id));
    if (sts.every((x) => x === "completed")) return "completed";
    if (sts.includes("active")) return "active";
    if (sts.every((x) => x === "locked")) return "locked";
    return "available";
  };
  const allDone = pcbCourse.modules.every((m) => moduleStatus(m.id) === "completed");
  const sheetModule = pcbCourse.modules.find((m) => m.id === openModule) ?? null;

  const openLesson = (id: string) => {
    const m = L.modules.find((mm) => mm.lessons.some((l) => l.id === id))!;
    const l = m.lessons.find((ll) => ll.id === id)!;
    setHighlight(id);
    flyTo(l.x, l.y, 2.4, [vp.current.w / 2, vp.current.h / 2]);
    window.setTimeout(() => onOpenLesson(id), reduce ? 0 : 380);
  };

  const onNodeClick = (fn: () => void) => {
    if (suppressClick.current) return;
    fn();
  };

  const labelOpacity = useTransform(s, (v) => Math.min(1, Math.max(0.0, (v - 0.3) / 0.25)));

  return (
    <div className="fixed inset-0 overflow-hidden text-signal">
      {/* ───── board viewport ───── */}
      <div
        ref={vpRef}
        className="absolute inset-0 touch-none select-none"
        style={{ cursor: "grab" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        aria-label="نقشه‌ی یادگیری دوره به شکل برد مدار چاپی. با کشیدن جابه‌جا کنید و با دو انگشت یا دکمه‌ها بزرگ‌نمایی کنید."
        role="region"
      >
        <motion.div
          className="absolute top-0 left-0"
          style={{ x, y, scale: s, originX: 0, originY: 0, width: L.width, height: L.height, opacity: ready ? 1 : 0 }}
        >
          <svg width={L.width} height={L.height} viewBox={`0 0 ${L.width} ${L.height}`} className="absolute inset-0 overflow-visible" aria-hidden="true">
            <defs>
              <pattern id="pcb-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="12" cy="12" r="0.9" fill="#3b82f6" opacity="0.22" />
              </pattern>
              <linearGradient id="board-sheen" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#0d1f45" stopOpacity="0.85" />
                <stop offset="0.5" stopColor="#081430" stopOpacity="0.75" />
                <stop offset="1" stopColor="#0d1f45" stopOpacity="0.85" />
              </linearGradient>
              <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="4" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <radialGradient id="ic-core" cx="50%" cy="0%" r="100%">
                <stop offset="0" stopColor="#173470" />
                <stop offset="1" stopColor="#0a1733" />
              </radialGradient>
            </defs>

            {/* substrate */}
            <rect x="-30" y="-30" width={L.width + 60} height={L.height + 60} rx="44" fill="url(#board-sheen)" stroke="#22d3ee" strokeOpacity="0.18" strokeWidth="1.5" />
            <rect x="-30" y="-30" width={L.width + 60} height={L.height + 60} rx="44" fill="url(#pcb-grid)" />
            {[[-6, -6], [L.width + 6, -6], [-6, L.height + 6], [L.width + 6, L.height + 6]].map(([cx, cy], i) => (
              <g key={i}>
                <circle cx={cx} cy={cy} r="11" fill="none" stroke="#94a3b8" strokeOpacity="0.35" strokeWidth="3" />
                <circle cx={cx} cy={cy} r="5" fill="#040915" />
              </g>
            ))}

            {/* ambient traces */}
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {bg.map((t, i) => (
                <g key={i} opacity={0.5}>
                  <path d={t.d} stroke="#1d4ed8" strokeOpacity={0.35} strokeWidth={t.width} />
                  {t.flow && !reduce && <path d={t.d} stroke="#22d3ee" strokeOpacity={0.6} strokeWidth={t.width} className="trace-flow" style={{ animationDelay: `${-i * 0.37}s` }} />}
                  <circle cx={t.end[0]} cy={t.end[1]} r={3.2} fill="#040915" stroke="#3b82f6" strokeOpacity={0.5} strokeWidth={1.4} />
                </g>
              ))}
            </g>

            {/* power entry */}
            <path d={L.power} stroke="#22d3ee" strokeWidth={4} fill="none" filter="url(#glow)" />
            {!reduce && <path d={L.power} stroke="#fff" strokeWidth={2} fill="none" className="trace-flow-fast" />}

            {/* buses between modules */}
            {L.buses.map((b, i) => {
              const done = moduleStatus(b.from) === "completed";
              const live = done && moduleStatus(b.to) !== "locked";
              return (
                <g key={b.from} fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <path d={b.d} stroke="#0f1d3a" strokeWidth={14} />
                  <motion.path
                    d={b.d}
                    stroke={done ? "#22d3ee" : "#24365e"}
                    strokeWidth={5}
                    filter={done ? "url(#glow)" : undefined}
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.4, delay: 0.5 + i * 0.25, ease: [0.22, 1, 0.36, 1] }}
                  />
                  {live && !reduce && <path d={b.d} stroke="#fff" strokeWidth={2.4} className="trace-flow" />}
                </g>
              );
            })}

            {/* lesson traces */}
            {L.modules.map((m, mi) =>
              m.lessons.map((l, li) => {
                const st = statusOf(l.id);
                const ts = traceStyle(st);
                const hl = highlight === l.id || (openModule === m.id && !highlight);
                return (
                  <g key={l.id} fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <motion.path
                      d={l.trace}
                      stroke={ts.stroke}
                      strokeOpacity={ts.opacity}
                      strokeWidth={ts.width}
                      filter={st === "completed" ? "url(#glow)" : undefined}
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.9, delay: 0.4 + mi * 0.2 + li * 0.06, ease: [0.22, 1, 0.36, 1] }}
                    />
                    {st === "active" && !reduce && <path d={l.trace} stroke="#fff" strokeWidth={2.2} className="trace-flow-fast" />}
                    {hl && st !== "locked" && (
                      <motion.path
                        d={l.trace}
                        stroke="#e6f1ff"
                        strokeWidth={3.4}
                        filter="url(#glow)"
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                      />
                    )}
                    <circle cx={l.pin[0]} cy={l.pin[1] + 6} r={3.4} fill={st === "locked" ? "#24365e" : ts.stroke} />
                  </g>
                );
              }),
            )}

            {/* finish traces */}
            {L.finishTraces.map((d, i) => (
              <path key={i} d={d} fill="none" stroke={allDone ? "#22d3ee" : "#1f2d4d"} strokeWidth={2.2} strokeLinejoin="round" />
            ))}

            {/* IC packages */}
            {L.modules.map((m, mi) => {
              const st = moduleStatus(m.id);
              const lit = st === "completed" || st === "active";
              const selected = openModule === m.id;
              const mod = pcbCourse.modules[mi];
              const done = mod.lessons.filter((l) => statusOf(l.id) === "completed").length;
              const x0 = m.x - IC_W / 2;
              const y0 = m.y - IC_H / 2;
              return (
                <g key={m.id}>
                  {selected && (
                    <motion.rect
                      x={x0 - 14}
                      y={y0 - 14}
                      width={IC_W + 28}
                      height={IC_H + 28}
                      rx={24}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth={2}
                      strokeDasharray="6 8"
                      initial={{ opacity: 0, scale: 1.08 }}
                      animate={{ opacity: 1, scale: 1 }}
                      style={{ transformBox: "fill-box", transformOrigin: "center" }}
                    />
                  )}
                  {Array.from({ length: 14 }).map((_, k) => (
                    <g key={k}>
                      <rect x={x0 + 20 + k * 19.5} y={y0 - 12} width={8} height={14} rx={2} fill={lit ? "#7dd3fc" : "#3b4a6b"} opacity={0.8} />
                      <rect x={x0 + 20 + k * 19.5} y={y0 + IC_H - 2} width={8} height={14} rx={2} fill={lit ? "#7dd3fc" : "#3b4a6b"} opacity={0.8} />
                    </g>
                  ))}
                  <rect x={x0} y={y0} width={IC_W} height={IC_H} rx={14} fill="url(#ic-core)" stroke={lit ? "#22d3ee" : st === "available" ? "#3b82f6" : "#24365e"} strokeOpacity={lit ? 0.9 : 0.7} strokeWidth={1.6} filter={st === "active" ? "url(#glow)" : undefined} />
                  <rect x={x0 + 6} y={y0 + 6} width={IC_W - 12} height={IC_H - 12} rx={10} fill="none" stroke="#fff" strokeOpacity={0.05} />
                  <circle cx={x0 + IC_W - 18} cy={y0 + 18} r={4} fill={lit ? "#22d3ee" : "#3b4a6b"} />
                  <text x={x0 + 18} y={y0 + 26} fontFamily="var(--font-mono)" fontSize={12} letterSpacing={2} fill={lit ? "#7dd3fc" : "#5b6f96"} direction="ltr">
                    {mod.code} · {mod.part}
                  </text>
                  <rect x={x0 + 18} y={y0 + IC_H - 18} width={IC_W - 36} height={4} rx={2} fill="#ffffff" opacity={0.08} />
                  <motion.rect
                    x={x0 + 18}
                    y={y0 + IC_H - 18}
                    height={4}
                    rx={2}
                    fill="#22d3ee"
                    initial={{ width: 0 }}
                    animate={{ width: ((IC_W - 36) * done) / mod.lessons.length }}
                    transition={{ duration: 1, delay: 0.8 }}
                  />
                </g>
              );
            })}

            {/* lesson pads */}
            {L.modules.map((m) =>
              m.lessons.map((l) => {
                const st = statusOf(l.id);
                const ring = st === "completed" ? "#22d3ee" : st === "active" ? "#e6f1ff" : st === "available" ? "#3b82f6" : "#2a3a5f";
                return (
                  <g key={l.id}>
                    {st === "active" && !reduce && (
                      <>
                        <circle cx={l.x} cy={l.y} r={30} fill="none" stroke="#e6f1ff" strokeWidth={2} className="node-pulse" />
                        <circle cx={l.x} cy={l.y} r={30} fill="none" stroke="#22d3ee" strokeWidth={2} className="node-pulse" style={{ animationDelay: "1.2s" }} />
                      </>
                    )}
                    <circle cx={l.x} cy={l.y} r={30} fill="#071027" stroke={ring} strokeWidth={st === "locked" ? 2 : 3} filter={st === "completed" || st === "active" ? "url(#glow)" : undefined} />
                    <circle cx={l.x} cy={l.y} r={20} fill={st === "completed" ? "#22d3ee" : st === "active" ? "#e6f1ff" : "#0b1834"} />
                  </g>
                );
              }),
            )}

            {/* finish connector */}
            <g>
              <rect x={L.finish[0] - 90} y={L.finish[1] - 34} width={180} height={68} rx={16} fill="#0a1733" stroke={allDone ? "#22d3ee" : "#24365e"} strokeWidth={1.6} />
              {Array.from({ length: 6 }).map((_, k) => (
                <rect key={k} x={L.finish[0] - 66 + k * 24} y={L.finish[1] - 8} width={14} height={16} rx={3} fill={allDone ? "#22d3ee" : "#2a3a5f"} />
              ))}
            </g>
          </svg>

          {/* ───── interactive HTML layer (accessible, crisp Persian text) ───── */}
          {L.modules.map((m, mi) => {
            const mod = pcbCourse.modules[mi];
            const st = moduleStatus(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onNodeClick(() => focusModule(m.id))}
                className="absolute flex flex-col items-center justify-center rounded-[14px] text-center"
                style={{ left: m.x - IC_W / 2, top: m.y - IC_H / 2, width: IC_W, height: IC_H }}
                aria-label={`ماژول ${pad2(mi + 1)}: ${mod.title}${st === "locked" ? " (قفل)" : ""}`}
              >
                <span className="mt-2 flex items-center gap-2 text-[26px] leading-tight font-extrabold" style={{ color: st === "locked" ? "#6b7fa6" : "#e6f1ff" }}>
                  {st === "locked" && <Lock className="size-5" aria-hidden="true" />}
                  {mod.title}
                </span>
              </button>
            );
          })}

          {L.modules.map((m, mi) =>
            m.lessons.map((l, li) => {
              const lesson = pcbCourse.modules[mi].lessons[li];
              const st = statusOf(l.id);
              return (
                <div key={l.id} className="absolute" style={{ left: l.x - 56, top: l.y - 34, width: 112 }}>
                  <button
                    type="button"
                    onClick={() => onNodeClick(() => focusModule(m.id, l.id))}
                    className="relative mx-auto grid size-[68px] place-items-center rounded-full"
                    aria-label={`${lesson.video ? "ویدیو" : "درس"} ${lesson.title} — ${st === "completed" ? "تکمیل‌شده" : st === "active" ? "درس فعلی" : st === "locked" ? "قفل" : "در دسترس"}`}
                  >
                    <span className={st === "completed" || st === "active" ? "text-void" : "text-signal-muted"}>
                      {st === "completed" ? (
                        <Check className="size-6" strokeWidth={3} aria-hidden="true" />
                      ) : st === "locked" ? (
                        <Lock className="size-5" aria-hidden="true" />
                      ) : (
                        <span className="num text-[15px] font-bold">{faNum(li + 1)}</span>
                      )}
                    </span>
                    {lesson.video && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-1 -left-1 grid size-6 place-items-center rounded-full border-2 border-void bg-circuit text-void shadow-[0_0_12px_rgba(34,211,238,0.8)]"
                      >
                        <Play className="size-2.5 translate-x-px fill-current" strokeWidth={0} />
                      </span>
                    )}
                  </button>
                  <motion.p
                    style={{ opacity: labelOpacity }}
                    className={`mt-2 text-center text-[16px] leading-[1.45] font-bold text-balance ${st === "locked" ? "text-[#5b6f96]" : st === "active" ? "text-white" : "text-signal-muted"}`}
                  >
                    {lesson.title}
                  </motion.p>
                </div>
              );
            }),
          )}

          <div className="absolute text-center" style={{ left: L.finish[0] - 150, top: L.finish[1] + 46, width: 300 }}>
            <p className={`text-[22px] font-extrabold ${allDone ? "text-circuit" : "text-[#5b6f96]"}`}>پایان دوره و دریافت گواهی</p>
            <p dir="ltr" className="font-mono text-[12px] tracking-[0.3em] text-[#5b6f96]">
              J1 · OUTPUT
            </p>
          </div>
          <div className="absolute text-center" style={{ left: L.width / 2 - 120, top: -6, width: 240 }}>
            <p dir="ltr" className="font-mono text-[12px] tracking-[0.3em] text-circuit/80">
              VCC · START
            </p>
          </div>
        </motion.div>
      </div>

      {/* ───── HUD ───── */}
      <motion.header
        className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-3 bg-linear-to-b from-void via-void/70 to-transparent px-4 pt-[max(env(safe-area-inset-top),14px)] pb-8 md:px-8"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, type: "spring", stiffness: 120, damping: 20 }}
      >
        <div className="pointer-events-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            aria-label="بازگشت به انتخاب دوره"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-white/10 bg-navy/70 backdrop-blur-md transition-colors hover:bg-navy-2"
          >
            <ArrowRight className="size-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <nav aria-label="مسیر" className="flex items-center gap-1.5 text-xs text-signal-muted">
              <span>برق و الکترونیک</span>
              <span aria-hidden="true">›</span>
              <span className="truncate">طراحی PCB</span>
            </nav>
            <h1 className="truncate text-[17px] font-extrabold md:text-xl">{pcbCourse.title}</h1>
          </div>
          <ProgressRing value={progress.percent} />
          <span className="hidden md:block">
            <BrandMark className="size-9" />
          </span>
        </div>
        <div className="scrollbar-none pointer-events-auto -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {pcbCourse.modules.map((m, i) => {
            const st = moduleStatus(m.id);
            const on = openModule === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => focusModule(m.id)}
                aria-pressed={on}
                className={`flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-bold transition-colors ${
                  on ? "border-circuit/70 bg-circuit/15 text-signal" : "border-white/10 bg-navy/60 text-signal-muted backdrop-blur-md hover:text-signal"
                }`}
              >
                <span
                  className={`grid size-5 place-items-center rounded-full text-[10px] ${
                    st === "completed" ? "bg-circuit text-void" : st === "active" ? "bg-signal text-void" : "bg-white/10"
                  }`}
                  aria-hidden="true"
                >
                  {st === "completed" ? <Check className="size-3" strokeWidth={3} /> : st === "locked" ? <Lock className="size-2.5" /> : <span className="num">{faNum(i + 1)}</span>}
                </span>
                {m.title}
              </button>
            );
          })}
        </div>
      </motion.header>

      {/* camera controls */}
      <motion.div
        className={`absolute bottom-[max(env(safe-area-inset-bottom),20px)] z-30 flex flex-col items-center gap-2 transition-opacity md:left-auto ${openModule ? "pointer-events-none opacity-0 md:pointer-events-auto md:opacity-100" : ""} left-4 md:right-6`}
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.8 }}
      >
        <CamButton label="بزرگ‌نمایی" onClick={() => zoomBy(1.35)}>
          <Plus className="size-5" aria-hidden="true" />
        </CamButton>
        <span className="num rounded-full bg-navy/70 px-2 py-0.5 text-[11px] text-signal-muted backdrop-blur" aria-live="polite">
          {faNum(zoomPct)}٪
        </span>
        <CamButton label="کوچک‌نمایی" onClick={() => zoomBy(1 / 1.35)}>
          <Minus className="size-5" aria-hidden="true" />
        </CamButton>
        <CamButton label="رفتن به جایگاه فعلی من" onClick={overview}>
          <LocateFixed className="size-5" aria-hidden="true" />
        </CamButton>
      </motion.div>

      {/* legend (desktop) */}
      <div className="absolute right-6 bottom-6 z-20 hidden gap-4 rounded-full border border-white/10 bg-navy/70 px-4 py-2 text-xs text-signal-muted backdrop-blur-md lg:flex" style={{ right: "auto", left: openModule ? PANEL_W + 40 : 24 }}>
        <Legend dot="bg-circuit" label="تکمیل‌شده" />
        <Legend dot="bg-signal" label="درس فعلی" />
        <Legend dot="border-2 border-circuit-blue" label="در دسترس" />
        <Legend dot="bg-[#2a3a5f]" label="قفل" />
      </div>

      <UnitSheet module={sheetModule} highlight={highlight} statusOf={statusOf} onClose={closeSheet} onOpenLesson={openLesson} />
    </div>
  );
}

function Legend({ dot, label }: { dot: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-2.5 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

function CamButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-12 place-items-center rounded-full border border-white/10 bg-navy/75 text-signal shadow-[0_10px_30px_-10px_rgba(0,0,0,0.8)] backdrop-blur-md transition-[transform,background-color] hover:bg-navy-2 active:scale-90"
    >
      {children}
    </button>
  );
}

function ProgressRing({ value }: { value: number }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid size-11 shrink-0 place-items-center" role="img" aria-label={`پیشرفت دوره: ${faNum(value)} درصد`}>
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="22" cy="22" r={r} fill="#0a1630" stroke="#ffffff1a" strokeWidth="3" />
        <motion.circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="#22d3ee"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - value / 100) }}
          transition={{ duration: 1.2, delay: 0.6, ease: [0.22, 1, 0.36, 1] }}
          style={{ filter: "drop-shadow(0 0 4px #22d3ee)" }}
        />
      </svg>
      <span className="num relative text-[11px] font-bold">{faNum(value)}٪</span>
    </div>
  );
}

/* subscribe to a motion value without re-rendering on every frame unless the value changes meaningfully */
function useMotionValueChange(mv: ReturnType<typeof useMotionValue<number>>, cb: (v: number) => void) {
  const ref = useRef(cb);
  useEffect(() => {
    ref.current = cb;
  });
  useEffect(() => {
    let last = -1;
    return mv.on("change", (v) => {
      const r = Math.round(v * 50);
      if (r !== last) {
        last = r;
        ref.current(v);
      }
    });
  }, [mv]);
}
