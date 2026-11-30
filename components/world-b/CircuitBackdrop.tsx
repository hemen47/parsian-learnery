"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { rng } from "@/lib/circuit";

/**
 * Fixed atmospheric layer for the technical world: central radial glow,
 * drifting bokeh light (canvas) and a deep vignette.
 */
export function CircuitBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const r = rng(11);
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const count = window.innerWidth < 640 ? 18 : 32;
    const dots = Array.from({ length: count }, () => ({
      x: r(),
      y: r(),
      rad: 6 + r() * 34,
      a: 0.04 + r() * 0.12,
      vx: (r() - 0.5) * 0.004,
      vy: -0.002 - r() * 0.006,
      hue: r() < 0.6 ? "34,211,238" : r() < 0.5 ? "59,130,246" : "230,241,255",
      phase: r() * Math.PI * 2,
    }));

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(64, now - last) / 16.67;
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const d of dots) {
        if (!reduce) {
          d.x += d.vx * dt * 0.1;
          d.y += d.vy * dt * 0.1;
          d.phase += 0.01 * dt;
          if (d.y < -0.1) d.y = 1.1;
          if (d.x < -0.1) d.x = 1.1;
          if (d.x > 1.1) d.x = -0.1;
        }
        const px = d.x * w;
        const py = d.y * h;
        const alpha = d.a * (0.65 + 0.35 * Math.sin(d.phase));
        const g = ctx.createRadialGradient(px, py, 0, px, py, d.rad);
        g.addColorStop(0, `rgba(${d.hue},${alpha})`);
        g.addColorStop(0.6, `rgba(${d.hue},${alpha * 0.4})`);
        g.addColorStop(1, `rgba(${d.hue},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, d.rad, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduce) {
        last = performance.now();
        raf = requestAnimationFrame(draw);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [reduce]);

  return (
    <div className="pointer-events-none fixed inset-0 bg-void" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_45%,#0f2a5c_0%,#0a1630_45%,#040915_100%)]" />
      <div className="absolute top-1/2 left-1/2 h-[80vmin] w-[80vmin] -translate-1/2 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.16),transparent_65%)]" />
      <canvas ref={ref} className="absolute inset-0 size-full" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(2,5,12,0.75)_100%)]" />
    </div>
  );
}
