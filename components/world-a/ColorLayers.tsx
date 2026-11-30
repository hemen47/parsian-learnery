"use client";

import { motion, type Transition } from "motion/react";
import { useState } from "react";

/**
 * A blurred shape that re-tints smoothly. Animating `background-color` on a
 * blurred element re-runs the blur on every frame; instead each new colour is
 * a layer of its own that fades in over the previous one (opacity runs on the
 * compositor), so the blur is drawn once per colour. Older layers are dropped
 * once the newest has fully faded in.
 *
 * `className` carries the shape and blur (e.g. "rounded-[50%] blur-2xl").
 */
export function ColorLayers({ color, className, transition }: { color: string; className?: string; transition: Transition }) {
  const [layers, setLayers] = useState([{ color, key: 0 }]);
  const last = layers[layers.length - 1];
  if (last.color !== color) {
    // derived state: queue the new colour during render (React re-renders right away)
    setLayers([...layers, { color, key: last.key + 1 }]);
  }

  return layers.map((l) => (
    <motion.div
      key={l.key}
      className={`absolute inset-0 ${className ?? ""}`}
      style={{ backgroundColor: l.color }}
      initial={l.key === 0 ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={transition}
      onAnimationComplete={() => setLayers((ls) => {
        const i = ls.findIndex((x) => x.key === l.key);
        return i > 0 ? ls.slice(i) : ls;
      })}
    />
  ));
}
