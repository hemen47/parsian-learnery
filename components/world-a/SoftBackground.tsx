"use client";

import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { useEffect } from "react";
import type { Palette } from "@/lib/data";
import { ColorLayers } from "./ColorLayers";

const colorT = { duration: 1.1, ease: [0.22, 1, 0.36, 1] } as const;

/**
 * Pastel organic blobs that re-tint to the focused discipline and drift
 * with a soft pointer parallax. Pure CSS blur + transform — cheap on mobile.
 */
export function SoftBackground({ palette }: { palette: Palette }) {
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 40, damping: 18 });
  const sy = useSpring(py, { stiffness: 40, damping: 18 });
  const farX = useTransform(sx, (v) => v * -18);
  const farY = useTransform(sy, (v) => v * -18);
  const nearX = useTransform(sx, (v) => v * 30);
  const nearY = useTransform(sy, (v) => v * 30);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      px.set(e.clientX / window.innerWidth - 0.5);
      py.set(e.clientY / window.innerHeight - 0.5);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [px, py]);

  // Each blob: an outer layer that moves (rotate / drift, its own compositor layer so the
  // motion never re-draws the blur) holding blurred colour layers that cross-fade on re-tint.
  return (
    <div className="grain pointer-events-none absolute inset-0 overflow-hidden bg-paper" aria-hidden="true">
      <motion.div className="absolute inset-0 will-change-transform" style={{ x: farX, y: farY }}>
        <motion.div
          className="absolute -top-[18%] -right-[30%] h-[70vmax] w-[70vmax] will-change-transform"
          animate={{ rotate: [0, 40, 0] }}
          transition={{ duration: 38, repeat: Infinity, ease: "easeInOut" }}
          style={{ opacity: 0.85 }}
        >
          <ColorLayers color={palette.blobA} transition={colorT} className="rounded-[42%_58%_63%_37%/44%_38%_62%_56%] blur-3xl" />
        </motion.div>
        <motion.div
          className="absolute -bottom-[25%] -left-[30%] h-[75vmax] w-[75vmax] will-change-transform"
          animate={{ rotate: [0, -30, 0] }}
          transition={{ duration: 44, repeat: Infinity, ease: "easeInOut" }}
          style={{ opacity: 0.8 }}
        >
          <ColorLayers color={palette.blobB} transition={colorT} className="rounded-[58%_42%_38%_62%/52%_60%_40%_48%] blur-3xl" />
        </motion.div>
      </motion.div>
      <motion.div className="absolute inset-0 will-change-transform" style={{ x: nearX, y: nearY }}>
        <motion.div
          className="absolute top-[38%] left-[8%] h-[38vmax] w-[38vmax] will-change-transform"
          animate={{ y: [0, -30, 0], x: [0, 20, 0] }}
          transition={{
            y: { duration: 16, repeat: Infinity, ease: "easeInOut" },
            x: { duration: 21, repeat: Infinity, ease: "easeInOut" },
          }}
          style={{ opacity: 0.7 }}
        >
          <ColorLayers color={palette.blobC} transition={colorT} className="rounded-[63%_37%_54%_46%/55%_48%_52%_45%] blur-2xl" />
        </motion.div>
        {/* crisp floating confetti shapes for depth */}
        <motion.div
          className="absolute top-[14%] left-[12%] size-5 rounded-full"
          animate={{ backgroundColor: palette.accent, y: [0, -14, 0] }}
          transition={{ backgroundColor: colorT, y: { duration: 6, repeat: Infinity, ease: "easeInOut" } }}
          style={{ opacity: 0.55 }}
        />
        <motion.div
          className="absolute top-[64%] right-[8%] size-3 rounded-full bg-ink/20"
          animate={{ y: [0, 12, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute top-[24%] right-[16%] h-3 w-8 rounded-full"
          animate={{ backgroundColor: palette.blobB, rotate: [20, 60, 20] }}
          transition={{ backgroundColor: colorT, rotate: { duration: 12, repeat: Infinity, ease: "easeInOut" } }}
          style={{ opacity: 0.9 }}
        />
      </motion.div>
      {/* soft studio light from top */}
      <div className="absolute inset-x-0 top-0 h-1/2 bg-linear-to-b from-white/70 to-transparent" />
    </div>
  );
}
