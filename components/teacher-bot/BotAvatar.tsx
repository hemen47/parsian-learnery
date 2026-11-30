"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useState } from "react";

export type BotMood =
  | "idle"
  | "happy"
  | "talking"
  | "thinking"
  | "listening"
  | "surprised"
  | "sad"
  | "wink"
  | "sleepy";

/*
 * The body comes straight from /public/bot.svg. Its visor screen is re-painted on
 * top (clipped to the visor's own outline) so the baked-in face disappears and an
 * animated, mood-driven face can be drawn instead. Coordinates are in bot.svg's
 * 602×712 user space; the viewBox crops off the baked floor shadow.
 */
const VISOR_MAIN =
  "m267.75 109.57c24.08-1.02 48.21-.34 72.25 1.29 9.57 1.39 19.54 1.44 28.78 4.27l.97.23c-.49 2.07.37 4.12 1.36 6.21 1.07 4.46 3.64 8.67 4.49 13.55 2.88 11.13 3.49 22.68 5.35 33.82-.02.67-.07 2.12-.09 2.79-.02.46-.35.86-.8.95-3.52.72-6.37-1.74-8.44.14-.21.19-.49.28-.77.25-13.49-1.35-26.68 7.95-30.46 20.91-1.42 4.15-1.6 8.5-1.04 12.89.65 2.34 1.78 4.48 3.99 5.06 2.93 1.07 6.16.44 9.49.08.34-.03.69.12.9.4.77 1.02 3 1.22 3 .01 0-.45.3-.85.74-.97.99-.26 2.03-.45 3.05-.57.32-.03.63.09.85.32 1.4 1.54 3.88.32 6.57.46 3.4-.45 6.6 1.19 8.85-.52.2-.15.45-.22.7-.2l.59.06c.14.02.27.06.39.13 1 .55 1.8 1.54 2.14 2.63.04.12.05.25.04.39-.26 2.89-.19 6.13-2.18 8.88-1.94 8.01-6.82 14.5-10.66 21.34-4.18 5.67-9.37 10.8-15.84 13.94-4.31 4.11-9.99 5.73-14.93 8.18-9.38 2.88-18.89 6.78-29.05 7.16-5.76.46-11.53.96-17.21 1.89-6.3.43-12.65-.11-18.78.45-17.07-1.15-34.42-2.34-51.25-6.03-5.54-1.6-11.67-1.4-17.44-3.57-11.66-3.93-23.72-6.76-35.08-11.89-5.21-1.52-9.86-4.28-14.38-6.98-2.18-1.43-5.15-1.73-7.73-3.44l.28-.42c-1.21-.79-3.84-.04-4.57-2.51l.47-.14c-.4-1.98-.66-3.99-.66-6.01.01-23-.05-46 .06-69-.03-3.12.54-6.19.85-9.28.31-3.02 2.22-5.52 2.76-8.49 2.18-3.12 4.54-6.11 6.64-9.28 2.72-3.04 6.35-5.07 9.67-7.37 19.89-10.74 42.38-15.17 64.59-18.03 13.66-2.8 27.68-2.69 41.54-3.98z";
const VISOR_SHADE =
  "m368.78 115.13c7.9-.12 15.55 2.55 23.24 4.14 14.45 3.66 29.3 8.02 41 17.67 7.96 7.72 13.66 18.75 12.08 30.06-.18 25-.21 50.01.04 75.01-2 11.15-8.51 22.15-19.11 27.04-4.13 3.41-9.7 3.85-14.09 6.76-8.46 3.26-17.43 4.96-25.96 8.01-5.68.78-11.28 2.15-17.01 2.64-4.61.34-9.02 2.1-13.68 1.97-9.79.56-19.43 2.87-29.28 2.7-7.31.78-14.67.58-22.01.81-21.46-.49-42.93-.36-64.3-2.48-11.22-1.73-22.54-2.98-33.68-5.11-5.05.02-9.52-2.62-14.39-3.61-6.16-.93-11.85-3.58-17.73-5.51-6.02-3.03-12.87-4.63-17.92-9.3-5.4-3.69-8.42-9.67-12.07-14.89-.54-3.32-2.51-6.67-1.61-10.03.6 2 2.97 1.32 4.37 2.24 2.37 1.57 5.32 1.86 7.71 3.42 4.52 2.7 9.11 5.41 14.2 6.89 11.27 5.09 23.36 7.95 35.06 11.89 5.59 2.1 11.66 1.89 17.35 3.54 16.76 3.68 33.92 4.84 51 6 6.21-.57 12.46-.02 18.68-.45 5.71-.93 11.5-1.43 17.27-1.89 9.98-.37 19.3-4.2 28.73-7.09 5.01-2.49 10.59-4.14 14.73-8.08 6.32-3.07 11.44-8.05 15.57-13.65 3.87-6.9 8.69-13.41 10.57-21.23 1.81-2.49 1.85-5.61 2.12-8.54-.29-.91-.85-1.6-1.68-2.06l.25-.97c.49.12 1.44.36 1.94.48 1.16.21 2.29.3 3.49.31 4.28.25 8.7 1.74 12.01-.54.21-.14.51-.35.72-.49 3.53-3.99 2.86-9.93 1.46-14.99-1.78-8.69-8.02-16.01-15.93-19.94-3.56-1.61-7.14-2.9-10.94-2.78l-.03-1c2.72-2.47 5.87.24 8.91-.38.02-.67.07-2.02.09-2.69-1.88-11.2-2.47-22.64-5.32-33.68-.82-4.69-3.36-8.81-4.47-13.42-.99-2.12-1.95-4.4-1.38-6.78z";
const SCREEN_SHADE =
  "M366 100C381 140 388 185 380 222C370 256 330 272 288 276C228 278 170 266 128 236L128 320L470 320L470 100Z";

const EYE = "#5de5fc";
const L = 218; // left eye centre x
const R = 370; // right eye centre x
const EY = 212; // eye baseline y
const MX = 294; // mouth centre x
const MY = 240; // mouth top y

/** Dome eye (flat bottom with soft corners) — the bot's signature look. */
const dome = (cx: number, by = EY, w = 30) =>
  `M${cx - w} ${by - 1}a${w} ${w * 0.98} 0 0 1 ${w * 2} 0q0 6-6 6h${-(w * 2 - 12)}q-6 0-6-6z`;
/** Upward arc (^) used for happy / closed eyes. */
const arcUp = (cx: number, by = EY, w = 26) => `M${cx - w} ${by}q${w} ${-w * 1.25} ${w * 2} 0`;
/** Downward arc (‿) used for sleepy eyes. */
const arcDown = (cx: number, by = EY - 10, w = 24) => `M${cx - w} ${by}q${w} ${w * 0.8} ${w * 2} 0`;

const stroke = { fill: "none", stroke: EYE, strokeWidth: 11, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const centred = { transformBox: "fill-box" as const, transformOrigin: "center" };

function useBlink(enabled: boolean) {
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => {
        setClosed(true);
        t = setTimeout(() => {
          setClosed(false);
          loop();
        }, 140);
      }, 2200 + Math.random() * 3200);
    };
    loop();
    return () => clearTimeout(t);
  }, [enabled]);
  return enabled && closed;
}

function Face({ mood, look }: { mood: BotMood; look: number }) {
  const blinks = mood === "idle" || mood === "talking" || mood === "listening" || mood === "thinking";
  const closed = useBlink(blinks);
  const blink = { scaleY: closed ? 0.12 : 1 };
  const blinkT = { duration: 0.09 };

  switch (mood) {
    case "happy":
      return (
        <g>
          <path d={arcUp(L)} {...stroke} />
          <path d={arcUp(R)} {...stroke} />
          <motion.path
            d={`M${MX - 24} ${MY - 4}h48a24 24 0 0 1-48 0z`}
            fill={EYE}
            style={centred}
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
          />
        </g>
      );
    case "wink":
      return (
        <g>
          <path d={dome(L)} fill={EYE} />
          <path d={`M${R - 26} ${EY - 8}h52`} {...stroke} />
          <path d={`M${MX - 22} ${MY}q22 22 44 0`} {...stroke} strokeWidth={9} />
        </g>
      );
    case "surprised":
      return (
        <g>
          <motion.g style={centred} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 14 }}>
            <circle cx={L} cy={EY - 14} r={21} fill={EYE} />
            <circle cx={R} cy={EY - 14} r={21} fill={EYE} />
          </motion.g>
          <motion.ellipse
            cx={MX}
            cy={MY + 12}
            rx={11}
            ry={13}
            {...stroke}
            strokeWidth={8}
            style={centred}
            animate={{ scaleY: [1, 1.15, 1] }}
            transition={{ duration: 1.2, repeat: Infinity }}
          />
        </g>
      );
    case "sad":
      return (
        <g>
          <path d={`M${L - 28} ${EY - 26}l22 8`} {...stroke} strokeWidth={8} />
          <path d={`M${R + 28} ${EY - 26}l-22 8`} {...stroke} strokeWidth={8} />
          <path d={`M${L - 24} ${EY - 10}a24 22 0 0 0 48 0z`} fill={EYE} />
          <path d={`M${R - 24} ${EY - 10}a24 22 0 0 0 48 0z`} fill={EYE} />
          <path d={`M${MX - 20} ${MY + 18}q20 -18 40 0`} {...stroke} strokeWidth={8} />
        </g>
      );
    case "sleepy":
      return (
        <g>
          <path d={arcDown(L)} {...stroke} strokeWidth={9} />
          <path d={arcDown(R)} {...stroke} strokeWidth={9} />
          <motion.ellipse
            cx={MX}
            cy={MY + 10}
            rx={7}
            ry={6}
            fill={EYE}
            style={centred}
            animate={{ scale: [0.8, 1.25, 0.8] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          />
          {[0, 1].map((i) => (
            <motion.text
              key={i}
              x={R + 34}
              y={150}
              fill={EYE}
              fontSize={i ? 22 : 30}
              fontWeight={800}
              fontFamily="ui-sans-serif, system-ui"
              initial={{ opacity: 0, x: 0, y: 0 }}
              animate={{ opacity: [0, 1, 0], x: [0, 14, 26], y: [10, -12, -30] }}
              transition={{ duration: 2.6, repeat: Infinity, delay: i * 1.3, ease: "easeOut" }}
            >
              z
            </motion.text>
          ))}
        </g>
      );
    case "thinking":
      return (
        <g>
          <motion.g animate={{ x: [-6, 12, 12, -6], y: [-8, -10, -10, -8] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}>
            <motion.path d={dome(L, EY, 24)} fill={EYE} style={centred} animate={blink} transition={blinkT} />
            <motion.path d={dome(R, EY, 24)} fill={EYE} style={centred} animate={blink} transition={blinkT} />
          </motion.g>
          <path d={`M${MX - 18} ${MY + 10}q9 -8 18 0t18 0`} {...stroke} strokeWidth={7} />
        </g>
      );
    case "talking":
    case "listening":
    case "idle":
    default:
      return (
        <g>
          <motion.g animate={{ x: look * 10 }} transition={{ type: "spring", stiffness: 120, damping: 14 }}>
            <motion.path d={dome(L)} fill={EYE} style={centred} animate={blink} transition={blinkT} />
            <motion.path d={dome(R)} fill={EYE} style={centred} animate={blink} transition={blinkT} />
          </motion.g>
          {mood === "talking" ? (
            <motion.path
              d={`M${MX - 18} ${MY - 2}h36a18 18 0 0 1-36 0z`}
              fill={EYE}
              style={{ transformBox: "fill-box", transformOrigin: "top" }}
              animate={{ scaleY: [0.35, 1.15, 0.5, 1, 0.3] }}
              transition={{ duration: 0.75, repeat: Infinity, ease: "easeInOut" }}
            />
          ) : (
            <path d={`M${MX - 18} ${MY - 2}h36a18 18 0 0 1-36 0z`} fill={EYE} />
          )}
        </g>
      );
  }
}

type Props = {
  mood?: BotMood;
  /** -1 … 1 — horizontal gaze direction for idle/listening faces. */
  look?: number;
  /** Gentle hover bob with a breathing shadow. */
  float?: boolean;
  className?: string;
};

export function BotAvatar({ mood = "idle", look = 0, float = true, className }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const clip = `bot-visor-${uid}`;
  const glow = `bot-glow-${uid}`;

  return (
    <div className={`relative ${className ?? ""}`}>
      <motion.div
        className="relative"
        animate={float ? { y: [0, -9, 0], rotate: [-1.5, 1.5, -1.5] } : { y: 0, rotate: 0 }}
        transition={float ? { duration: 3.6, repeat: Infinity, ease: "easeInOut" } : { duration: 0.3 }}
      >
        <svg viewBox="70 30 462 590" className="block h-auto w-full overflow-visible" aria-hidden="true">
          <defs>
            <clipPath id={clip}>
              <path d={VISOR_MAIN} />
              <path d={VISOR_SHADE} />
              <ellipse cx={369} cy={193} rx={36} ry={26} />
            </clipPath>
            <filter id={glow} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <image href="/bot.svg" x={0} y={0} width={602} height={712} />

          {/* Re-painted screen */}
          <g clipPath={`url(#${clip})`}>
            <rect x={100} y={90} width={400} height={230} fill="#1b4561" />
            <path d={SCREEN_SHADE} fill="#133549" />
            {/* Occasional glass glint sweeping across the screen */}
            <motion.rect
              x={0}
              y={60}
              width={36}
              height={300}
              fill="#ffffff"
              opacity={0.08}
              transform="skewX(-20)"
              animate={{ x: [60, 60, 560] }}
              transition={{ duration: 5, times: [0, 0.75, 1], repeat: Infinity, ease: "easeInOut" }}
            />
            <g filter={`url(#${glow})`}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.g
                  key={mood === "listening" || mood === "talking" ? "idle" : mood}
                  style={{ transformBox: "view-box", transformOrigin: "294px 210px" }}
                  initial={{ opacity: 0, scaleY: 0.3 }}
                  animate={{ opacity: 1, scaleY: 1 }}
                  exit={{ opacity: 0, scaleY: 0.3 }}
                  transition={{ duration: 0.14 }}
                >
                  <Face mood={mood} look={look} />
                </motion.g>
              </AnimatePresence>
            </g>
          </g>
        </svg>
      </motion.div>

      {/* Floor shadow that breathes with the hover */}
      <motion.div
        aria-hidden="true"
        className="mx-auto mt-[2%] h-[5%] w-[42%] rounded-[50%] bg-[#1d1f31]/20 blur-[2px]"
        animate={float ? { scaleX: [1, 0.78, 1], opacity: [0.9, 0.5, 0.9] } : { scaleX: 1, opacity: 0.9 }}
        transition={float ? { duration: 3.6, repeat: Infinity, ease: "easeInOut" } : { duration: 0.3 }}
      />
    </div>
  );
}
