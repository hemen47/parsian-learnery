"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Check,
  Captions,
  Gauge,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { faNum, type LessonVideo } from "@/lib/data";

const RATES = [1, 1.25, 1.5, 2, 0.75];
const SKIP = 10;
const HIDE_AFTER = 2600;

/** Persian clock: 1:05 → ۱:۰۵ */
const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s || 0));
  return `${faNum(Math.floor(t / 60))}:${faNum(t % 60, { minimumIntegerDigits: 2, useGrouping: false })}`;
};

/* ───────── watched-seconds memory (per lesson, per browser) ───────── */

const watchKey = (id: string) => `parsian-learnery:watched:${id}`;

function loadWatched(id: string, n: number): boolean[] {
  try {
    const raw = window.localStorage.getItem(watchKey(id));
    if (raw && raw.length === n) return [...raw].map((c) => c === "1");
  } catch {
    /* storage unavailable */
  }
  return Array.from({ length: n }, () => false);
}

function saveWatched(id: string, w: boolean[]) {
  try {
    window.localStorage.setItem(watchKey(id), w.map((b) => (b ? "1" : "0")).join(""));
  } catch {
    /* storage unavailable */
  }
}

type Flash = { id: number; kind: "play" | "pause" | "fwd" | "back" };

export function VideoUnit({
  lessonId,
  video,
  onWatchedChange,
  onEnded,
}: {
  lessonId: string;
  video: LessonVideo;
  /** Fraction (0‒1) of distinct seconds actually watched */
  onWatchedChange?: (fraction: number) => void;
  onEnded?: () => void;
}) {
  const reduce = useReducedMotion();
  const shellRef = useRef<HTMLDivElement>(null);
  const vidRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<number | undefined>(undefined);
  const clickTimer = useRef<number | undefined>(undefined);

  const [duration, setDuration] = useState(video.duration);
  const [time, setTime] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const retries = useRef(0);

  /** Reload the source and resume from where we were (network hiccups, range-request drops). */
  const recover = useCallback((resume: boolean) => {
    const v = vidRef.current;
    if (!v) return;
    const at = v.currentTime;
    setFailed(false);
    v.load();
    v.addEventListener(
      "loadedmetadata",
      () => {
        v.currentTime = at;
        if (resume) v.play().catch(() => {});
      },
      { once: true },
    );
  }, []);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [rateIdx, setRateIdx] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [scrub, setScrub] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [flash, setFlash] = useState<Flash | null>(null);

  const buckets = Math.max(1, Math.ceil(video.duration));
  const [watched, setWatched] = useState<boolean[]>(() => Array.from({ length: buckets }, () => false));

  // restore watched memory after mount (localStorage is client-only)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWatched(loadWatched(lessonId, buckets));
  }, [lessonId, buckets]);

  const watchedFraction = watched.filter(Boolean).length / buckets;
  const onWatchedRef = useRef(onWatchedChange);
  useEffect(() => {
    onWatchedRef.current = onWatchedChange;
  });
  useEffect(() => {
    onWatchedRef.current?.(watchedFraction);
  }, [watchedFraction]);

  const shown = scrub ?? time;
  const frac = duration ? Math.min(1, shown / duration) : 0;
  const chapters = video.chapters;
  const chapterAt = useCallback(
    (t: number) => {
      let i = 0;
      chapters.forEach((c, k) => t >= c.t && (i = k));
      return i;
    },
    [chapters],
  );
  const chapterIdx = chapterAt(shown);
  const chapterEnd = (i: number) => chapters[i + 1]?.t ?? duration;

  /* ───────── chrome auto-hide ───────── */
  const poke = useCallback(() => {
    setChrome(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (vidRef.current && !vidRef.current.paused) setChrome(false);
    }, HIDE_AFTER);
  }, []);
  useEffect(() => () => window.clearTimeout(hideTimer.current), []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!playing) setChrome(true);
    else poke();
  }, [playing, poke]);

  /* ───────── actions ───────── */
  const showFlash = (kind: Flash["kind"]) => setFlash({ id: Date.now(), kind });

  const toggle = useCallback(() => {
    const v = vidRef.current;
    if (!v) return;
    if (v.paused || v.ended) {
      v.play().catch(() => {});
      showFlash("play");
    } else {
      v.pause();
      showFlash("pause");
    }
  }, []);

  const seekTo = useCallback(
    (t: number, play = false) => {
      const v = vidRef.current;
      if (!v) return;
      v.currentTime = Math.max(0, Math.min(duration - 0.05, t));
      setTime(v.currentTime);
      if (play && v.paused) v.play().catch(() => {});
      poke();
    },
    [duration, poke],
  );

  const skip = useCallback(
    (d: number) => {
      const v = vidRef.current;
      if (!v) return;
      seekTo(v.currentTime + d);
      showFlash(d > 0 ? "fwd" : "back");
    },
    [seekTo],
  );

  const toggleMute = () => {
    const v = vidRef.current;
    if (!v) return;
    v.muted = !v.muted;
    if (!v.muted && v.volume === 0) v.volume = 0.6;
  };

  const cycleRate = () => {
    const next = (rateIdx + 1) % RATES.length;
    setRateIdx(next);
    if (vidRef.current) vidRef.current.playbackRate = RATES[next];
  };

  const toggleFullscreen = () => {
    const el = shellRef.current;
    const v = vidRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (el?.requestFullscreen) void el.requestFullscreen();
    else v?.webkitEnterFullscreen?.();
  };

  const togglePip = async () => {
    const v = vidRef.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await v.requestPictureInPicture();
    } catch {
      /* PiP unsupported */
    }
  };
  const [pipOk, setPipOk] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPipOk(typeof document !== "undefined" && "pictureInPictureEnabled" in document && document.pictureInPictureEnabled);
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  /* ───────── media events ───────── */
  const onTime = () => {
    const v = vidRef.current;
    if (!v) return;
    setTime(v.currentTime);
    if (!v.paused && scrub === null) {
      const b = Math.min(buckets - 1, Math.floor(v.currentTime));
      setWatched((w) => {
        if (w[b]) return w;
        const n = w.slice();
        n[b] = true;
        saveWatched(lessonId, n);
        return n;
      });
    }
  };
  const onProgress = () => {
    const v = vidRef.current;
    if (!v || !v.buffered.length || !v.duration) return;
    setBuffered(v.buffered.end(v.buffered.length - 1) / v.duration);
  };

  /* ───────── timeline (RTL: time flows right → left) ───────── */
  const fracFromX = (clientX: number) => {
    const r = trackRef.current?.getBoundingClientRect();
    if (!r) return 0;
    return Math.min(1, Math.max(0, (r.right - clientX) / r.width));
  };
  const wasPlaying = useRef(false);
  const onTrackDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const v = vidRef.current;
    wasPlaying.current = !!v && !v.paused;
    v?.pause();
    setScrub(fracFromX(e.clientX) * duration);
  };
  const onTrackMove = (e: React.PointerEvent) => {
    const f = fracFromX(e.clientX);
    setHover(f);
    if (scrub !== null) setScrub(f * duration);
    poke();
  };
  const onTrackUp = (e: React.PointerEvent) => {
    if (scrub === null) return;
    seekTo(fracFromX(e.clientX) * duration);
    setScrub(null);
    if (wasPlaying.current) vidRef.current?.play().catch(() => {});
  };
  const onTrackKey = (e: React.KeyboardEvent) => {
    const map: Record<string, number> = { ArrowLeft: 5, ArrowRight: -5, ArrowUp: 5, ArrowDown: -5, PageUp: SKIP, PageDown: -SKIP };
    if (e.key in map) {
      e.preventDefault();
      seekTo(time + map[e.key]);
    } else if (e.key === "Home") {
      e.preventDefault();
      seekTo(0);
    } else if (e.key === "End") {
      e.preventDefault();
      seekTo(duration);
    }
  };

  /* ───────── surface: single tap = play/pause, double tap on a side = skip ───────── */
  const onSurfaceClick = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    if (clickTimer.current) {
      window.clearTimeout(clickTimer.current);
      clickTimer.current = undefined;
      if (x < 0.35) skip(SKIP); // RTL: left edge = forward
      else if (x > 0.65) skip(-SKIP);
      else toggleFullscreen();
      return;
    }
    clickTimer.current = window.setTimeout(() => {
      clickTimer.current = undefined;
      toggle();
    }, 220);
  };

  /* ───────── keyboard shortcuts while the player has focus ───────── */
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("[role=slider]")) return;
    const k = e.key.toLowerCase();
    if (k === " " || k === "k") {
      if ((e.target as HTMLElement).tagName === "BUTTON" && k === " ") return;
      e.preventDefault();
      toggle();
    } else if (k === "arrowleft" || k === "l") {
      e.preventDefault();
      skip(SKIP);
    } else if (k === "arrowright" || k === "j") {
      e.preventDefault();
      skip(-SKIP);
    } else if (k === "m") toggleMute();
    else if (k === "f") toggleFullscreen();
    poke();
  };

  const portrait = video.orientation === "portrait";
  const required = video.requiredWatch;
  const reached = watchedFraction >= required;

  // watched segments, merged into runs for the timeline overlay
  const runs = useMemo(() => {
    const out: [number, number][] = [];
    watched.forEach((w, i) => {
      if (!w) return;
      const last = out[out.length - 1];
      if (last && last[1] === i) last[1] = i + 1;
      else out.push([i, i + 1]);
    });
    return out;
  }, [watched]);

  const hideUi = (playing && !chrome && scrub === null) || !started;

  return (
    <section aria-label="ویدیوی درس" className="grid items-start gap-5 md:grid-cols-[minmax(0,360px)_1fr]">
      {/* ─────────────── player ─────────────── */}
      <div className="relative mx-auto w-full max-w-[360px]">
        {/* signal halo that breathes with playback */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-6 rounded-[48px] bg-[radial-gradient(closest-side,rgba(34,211,238,0.28),transparent)] blur-2xl"
          animate={reduce ? undefined : { opacity: playing ? [0.55, 1, 0.55] : 0.35 }}
          transition={playing ? { duration: 3.2, repeat: Infinity, ease: "easeInOut" } : { duration: 0.6 }}
        />

        <div
          ref={shellRef}
          tabIndex={0}
          onKeyDown={onKey}
          onPointerMove={poke}
          onMouseLeave={() => playing && setChrome(false)}
          className={`group/player relative overflow-hidden rounded-[30px] border border-white/10 bg-black shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] outline-none focus-visible:ring-2 focus-visible:ring-circuit ${
            fullscreen ? "grid place-items-center rounded-none border-0" : ""
          } ${hideUi ? "cursor-none" : ""}`}
          aria-label="پخش‌کننده‌ی ویدیو — فاصله برای پخش/توقف، فلش‌ها برای جلو و عقب"
        >
          {/* corner brackets — the "camera viewfinder" frame */}
          {!fullscreen &&
            (["top-3 right-3 border-t border-r rounded-tr-xl", "top-3 left-3 border-t border-l rounded-tl-xl", "bottom-3 right-3 border-b border-r rounded-br-xl", "bottom-3 left-3 border-b border-l rounded-bl-xl"] as const).map((c) => (
              <span key={c} aria-hidden="true" className={`pointer-events-none absolute z-20 size-5 border-circuit/60 transition-opacity duration-300 ${c} ${hideUi ? "opacity-0" : "opacity-100"}`} />
            ))}

          <div className={`relative ${portrait ? "aspect-[9/16]" : "aspect-video"} ${fullscreen ? "h-dvh max-w-full" : "w-full"}`}>
            <video
              ref={vidRef}
              src={video.src}
              className="absolute inset-0 size-full object-cover"
              playsInline
              preload="auto"
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || video.duration)}
              onTimeUpdate={onTime}
              onProgress={onProgress}
              onPlay={() => {
                setPlaying(true);
                setStarted(true);
                setEnded(false);
              }}
              onPause={() => setPlaying(false)}
              onWaiting={() => setWaiting(true)}
              onError={() => {
                if (retries.current < 2) {
                  retries.current += 1;
                  recover(started);
                  return;
                }
                setFailed(true);
                setPlaying(false);
              }}
              onPlaying={() => {
                setWaiting(false);
                retries.current = 0;
              }}
              onCanPlay={() => setWaiting(false)}
              onEnded={() => {
                setEnded(true);
                setPlaying(false);
                onEnded?.();
              }}
              onVolumeChange={(e) => {
                setMuted(e.currentTarget.muted);
                setVolume(e.currentTarget.volume);
              }}
            />

            {/* tap surface */}
            <div className="absolute inset-0 z-10" onClick={onSurfaceClick} aria-hidden="true" />

            {/* top + bottom scrims */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-linear-to-b from-black/70 to-transparent transition-opacity duration-300 ${hideUi ? "opacity-0" : "opacity-100"}`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 h-44 bg-linear-to-t from-void via-void/70 to-transparent transition-opacity duration-300 ${hideUi ? "opacity-0" : "opacity-100"}`}
            />

            {/* top HUD: chapter chip + live readout */}
            <div className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-5 transition-opacity duration-300 ${hideUi ? "opacity-0" : "opacity-100"}`}>
              <AnimatePresence mode="wait">
                <motion.span
                  key={chapterIdx}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  className="max-w-[70%] truncate rounded-full border border-white/10 bg-black/45 px-3 py-1 text-xs font-bold text-signal backdrop-blur-md"
                >
                  <span className="num text-circuit">{faNum(chapterIdx + 1)}</span> · {chapters[chapterIdx].title}
                </motion.span>
              </AnimatePresence>
              <span dir="ltr" className="flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 font-mono text-[10px] tracking-[0.2em] text-signal-muted backdrop-blur-md">
                <span className={`size-1.5 rounded-full ${playing ? "animate-pulse bg-[#f43f5e]" : "bg-signal-muted"}`} />
                {playing ? "LIVE" : "READY"}
              </span>
            </div>

            {/* poster / big play (before first play) */}
            <AnimatePresence>
              {!started && (
                <motion.button
                  type="button"
                  onClick={toggle}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 1.1, transition: { duration: 0.35 } }}
                  className="absolute inset-0 z-30 grid place-items-center bg-linear-to-t from-void/90 via-void/30 to-void/20"
                  aria-label="پخش ویدیو"
                >
                  <span className="relative grid size-28 place-items-center">
                    <svg viewBox="0 0 120 120" className={`absolute inset-0 size-full ${reduce ? "" : "animate-[spin_14s_linear_infinite]"}`} aria-hidden="true">
                      <circle cx="60" cy="60" r="56" fill="none" stroke="#22d3ee" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="3 9" />
                      {[0, 60, 120, 180, 240, 300].map((a) => (
                        <circle key={a} cx={60 + 56 * Math.cos((a * Math.PI) / 180)} cy={60 + 56 * Math.sin((a * Math.PI) / 180)} r="3" fill="#22d3ee" />
                      ))}
                    </svg>
                    <span className="grid size-20 place-items-center rounded-full bg-circuit text-void shadow-[0_0_50px_rgba(34,211,238,0.75)]">
                      <Play className="size-8 translate-x-0.5 fill-current" aria-hidden="true" />
                    </span>
                  </span>
                  <span className="absolute bottom-24 flex flex-col items-center gap-1 text-center">
                    <span className="text-sm font-extrabold text-signal">ویدیوی معرفی مسیر</span>
                    <span className="flex items-center gap-1.5 text-xs text-signal-muted">
                      <Captions className="size-3.5" aria-hidden="true" />
                      {video.language} · <span className="num">{clock(duration)}</span>
                    </span>
                  </span>
                </motion.button>
              )}
            </AnimatePresence>

            {/* center flash (play/pause/skip ripple) */}
            <AnimatePresence>
              {flash && (
                <motion.span
                  key={flash.id}
                  aria-hidden="true"
                  initial={{ opacity: 0.9, scale: 0.6 }}
                  animate={{ opacity: 0, scale: 1.5 }}
                  transition={{ duration: 0.55, ease: "easeOut" }}
                  onAnimationComplete={() => setFlash(null)}
                  className={`pointer-events-none absolute top-1/2 z-20 grid size-20 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-signal backdrop-blur ${
                    flash.kind === "fwd" ? "left-8" : flash.kind === "back" ? "right-8" : "left-1/2 -translate-x-1/2"
                  }`}
                >
                  {flash.kind === "play" && <Play className="size-8 fill-current" />}
                  {flash.kind === "pause" && <Pause className="size-8 fill-current" />}
                  {(flash.kind === "fwd" || flash.kind === "back") && (
                    <span className="flex flex-col items-center text-xs font-bold">
                      {flash.kind === "fwd" ? <RotateCcw className="size-6" /> : <RotateCw className="size-6" />}
                      <span className="num mt-0.5">{faNum(SKIP)} ثانیه</span>
                    </span>
                  )}
                </motion.span>
              )}
            </AnimatePresence>

            {/* buffering ring */}
            {waiting && playing && (
              <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 z-20 size-14 -translate-1/2 animate-spin rounded-full border-2 border-circuit/20 border-t-circuit" />
            )}

            {/* load / network error */}
            {failed && (
              <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-void/85 p-6 text-center" role="alert">
                <p className="font-extrabold text-signal">پخش ویدیو قطع شد</p>
                <p className="text-sm leading-6 text-signal-muted">اتصال را بررسی کن و دوباره تلاش کن؛ از همان‌جا ادامه می‌دهیم.</p>
                <button
                  type="button"
                  onClick={() => {
                    retries.current = 0;
                    recover(true);
                  }}
                  className="flex h-11 items-center gap-2 rounded-full bg-circuit px-5 text-sm font-extrabold text-void"
                >
                  <RotateCw className="size-4" aria-hidden="true" />
                  تلاش دوباره
                </button>
              </div>
            )}

            {/* end card */}
            <AnimatePresence>
              {ended && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-void/75 p-6 text-center backdrop-blur-sm"
                >
                  <motion.span
                    initial={{ scale: 0, rotate: -90 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 220, damping: 14 }}
                    className={`grid size-16 place-items-center rounded-full ${reached ? "bg-circuit text-void shadow-[0_0_40px_rgba(34,211,238,0.7)]" : "bg-white/10 text-signal"}`}
                  >
                    {reached ? <Check className="size-8" strokeWidth={3} aria-hidden="true" /> : <Play className="size-7 fill-current" aria-hidden="true" />}
                  </motion.span>
                  <p className="text-lg font-extrabold text-signal">{reached ? "مسیر را دیدی!" : "بخش‌هایی را جا انداختی"}</p>
                  <p className="text-sm leading-6 text-signal-muted">
                    {reached ? "حالا با پرسش‌های پایین، دانسته‌هایت را محک بزن." : "قسمت‌های روشن‌نشده‌ی نوار پیشرفت را هم ببین تا درس باز شود."}
                  </p>
                  <button
                    type="button"
                    onClick={() => seekTo(0, true)}
                    className="flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 text-sm font-bold text-signal hover:bg-white/10"
                  >
                    <RotateCw className="size-4" aria-hidden="true" />
                    دوباره ببین
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ───── bottom controls ───── */}
            <motion.div
              className="absolute inset-x-0 bottom-0 z-20 px-4 pt-6 pb-3"
              animate={{ opacity: hideUi ? 0 : 1, y: hideUi ? 12 : 0 }}
              transition={{ duration: 0.25 }}
              style={{ pointerEvents: hideUi ? "none" : "auto" }}
            >
              {/* time readout: elapsed on the start side, remaining on the end side */}
              <div className="num flex items-center justify-between px-0.5 font-mono text-[11px] whitespace-nowrap tabular-nums" aria-hidden="true">
                <span className="text-signal">{clock(shown)}</span>
                <span dir="ltr" className="text-signal-muted">−{clock(duration - shown)}</span>
              </div>

              {/* timeline: a copper trace with vias at chapter starts */}
              <div
                ref={trackRef}
                role="slider"
                tabIndex={0}
                aria-label="نوار زمان ویدیو"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={Math.round(shown)}
                aria-valuetext={`${clock(shown)} از ${clock(duration)} — ${chapters[chapterIdx].title}`}
                onPointerDown={onTrackDown}
                onPointerMove={onTrackMove}
                onPointerUp={onTrackUp}
                onPointerLeave={() => setHover(null)}
                onKeyDown={onTrackKey}
                className="group/track relative flex h-7 cursor-pointer touch-none items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-circuit/70"
              >
                {/* hover tooltip */}
                <AnimatePresence>
                  {hover !== null && (
                    <motion.span
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="pointer-events-none absolute bottom-8 z-10 -translate-x-1/2 rounded-lg border border-white/10 bg-navy/95 px-2 py-1 text-center text-[11px] whitespace-nowrap text-signal shadow-lg"
                      style={{ left: `${(1 - hover) * 100}%` }}
                    >
                      <span className="num block font-mono text-circuit">{clock(hover * duration)}</span>
                      {chapters[chapterAt(hover * duration)].title}
                    </motion.span>
                  )}
                </AnimatePresence>

                <div className="relative h-1.5 w-full overflow-visible rounded-full bg-white/12 transition-[height] group-hover/track:h-2">
                  {/* buffered */}
                  <div className="absolute inset-y-0 right-0 rounded-full bg-white/15" style={{ width: `${buffered * 100}%` }} />
                  {/* watched runs (persisted) */}
                  {runs.map(([a, b]) => (
                    <div
                      key={a}
                      className="absolute inset-y-0 bg-circuit-blue/45"
                      style={{ right: `${(a / buckets) * 100}%`, width: `${((b - a) / buckets) * 100}%` }}
                    />
                  ))}
                  {/* played */}
                  <div
                    className="absolute inset-y-0 right-0 rounded-full bg-linear-to-l from-circuit-blue to-circuit shadow-[0_0_12px_rgba(34,211,238,0.8)]"
                    style={{ width: `${frac * 100}%` }}
                  />
                  {/* chapter vias */}
                  {chapters.slice(1).map((c) => {
                    const passed = shown >= c.t;
                    return (
                      <span
                        key={c.t}
                        aria-hidden="true"
                        className={`absolute top-1/2 size-2.5 translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${passed ? "border-void bg-signal" : "border-void bg-white/40"}`}
                        style={{ right: `${(c.t / duration) * 100}%` }}
                      />
                    );
                  })}
                  {/* the electron — scrubber head */}
                  <span
                    aria-hidden="true"
                    className="absolute top-1/2 grid size-4 translate-x-1/2 -translate-y-1/2 place-items-center"
                    style={{ right: `${frac * 100}%` }}
                  >
                    {playing && !reduce && <span className="absolute inset-0 animate-ping rounded-full bg-circuit/60" />}
                    <span className="relative size-3.5 rounded-full bg-signal shadow-[0_0_14px_#22d3ee,0_0_4px_#fff] transition-transform group-hover/track:scale-125" />
                  </span>
                </div>
              </div>

              {/* buttons */}
              <div className="mt-1 flex items-center gap-0.5 text-signal">
                <CtrlButton label={playing ? "توقف" : "پخش"} onClick={toggle} primary>
                  {playing ? <Pause className="size-5 fill-current" /> : <Play className="size-5 translate-x-px fill-current" />}
                </CtrlButton>
                <CtrlButton label={`${faNum(SKIP)} ثانیه عقب`} onClick={() => skip(-SKIP)}>
                  <RotateCw className="size-[18px]" />
                </CtrlButton>
                <CtrlButton label={`${faNum(SKIP)} ثانیه جلو`} onClick={() => skip(SKIP)}>
                  <RotateCcw className="size-[18px]" />
                </CtrlButton>

                <span className="flex-1" />

                <div className="group/vol flex items-center">
                  <CtrlButton label={muted || volume === 0 ? "صدا روشن" : "بی‌صدا"} onClick={toggleMute}>
                    {muted || volume === 0 ? <VolumeX className="size-[18px]" /> : <Equalizer active={playing && !reduce} />}
                  </CtrlButton>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    onChange={(e) => {
                      const v = vidRef.current;
                      if (!v) return;
                      v.volume = Number(e.target.value);
                      v.muted = v.volume === 0;
                    }}
                    aria-label="بلندی صدا"
                    className="vol-range hidden w-0 opacity-0 transition-all duration-300 group-focus-within/vol:w-16 group-focus-within/vol:opacity-100 group-hover/vol:w-16 group-hover/vol:opacity-100 md:block"
                  />
                </div>
                <button
                  type="button"
                  onClick={cycleRate}
                  aria-label={`سرعت پخش: ${faNum(RATES[rateIdx])} برابر`}
                  className="flex h-9 min-w-11 items-center justify-center gap-1 rounded-full px-2 font-mono text-[11px] font-bold hover:bg-white/10"
                >
                  <Gauge className="size-3.5" aria-hidden="true" />
                  <span className="num">{faNum(RATES[rateIdx])}×</span>
                </button>
                {pipOk && (
                  <CtrlButton label="تصویر در تصویر" onClick={togglePip} className="hidden sm:grid">
                    <PictureInPicture2 className="size-[18px]" />
                  </CtrlButton>
                )}
                <CtrlButton label={fullscreen ? "خروج از تمام‌صفحه" : "تمام‌صفحه"} onClick={toggleFullscreen}>
                  {fullscreen ? <Minimize className="size-[18px]" /> : <Maximize className="size-[18px]" />}
                </CtrlButton>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* ─────────────── chapter rail: a vertical trace with vias ─────────────── */}
      <div className="rounded-[28px] border border-white/10 bg-navy/50 p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-extrabold">فصل‌های ویدیو</h3>
          <p dir="ltr" className="font-mono text-[10px] tracking-[0.25em] text-circuit/80 uppercase">
            {faNum(chapters.length)} · chapters
          </p>
        </div>

        <ol className="relative mt-4">
          {chapters.map((c, i) => {
            const end = chapterEnd(i);
            const local = Math.min(1, Math.max(0, (shown - c.t) / Math.max(0.01, end - c.t)));
            const from = Math.floor(c.t);
            const to = Math.min(buckets, Math.ceil(end));
            const seen = to > from ? watched.slice(from, to).filter(Boolean).length / (to - from) : 0;
            const current = i === chapterIdx && (started || shown > 0);
            const done = seen >= 0.8;
            return (
              <li key={c.t} className="relative ps-9">
                {/* trace segment to next via */}
                {i < chapters.length - 1 && (
                  <span aria-hidden="true" className="absolute top-6 bottom-0 start-[13px] w-0.5 rounded-full bg-white/10">
                    <span
                      className="absolute inset-x-0 top-0 rounded-full bg-circuit shadow-[0_0_8px_rgba(34,211,238,0.8)] transition-[height] duration-300"
                      style={{ height: `${(i < chapterIdx ? 1 : i === chapterIdx ? local : 0) * 100}%` }}
                    />
                  </span>
                )}
                {/* via */}
                <span
                  aria-hidden="true"
                  className={`absolute top-2.5 start-1.5 grid size-4 place-items-center rounded-full border-2 transition-colors ${
                    current ? "border-circuit bg-void" : done ? "border-circuit bg-circuit" : "border-white/25 bg-void"
                  }`}
                >
                  {current && <span className={`size-1.5 rounded-full bg-circuit ${playing && !reduce ? "animate-pulse" : ""}`} />}
                  {!current && done && <Check className="size-2.5 text-void" strokeWidth={4} />}
                </span>

                <button
                  type="button"
                  onClick={() => seekTo(c.t + 0.01, true)}
                  aria-current={current ? "true" : undefined}
                  className={`mb-1.5 flex w-full items-start gap-3 rounded-2xl px-3 py-2 text-start transition-colors ${
                    current ? "bg-circuit/10" : "hover:bg-white/5"
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] font-bold ${current ? "text-signal" : "text-signal/85"}`}>{c.title}</span>
                    <span className="block text-xs leading-5 text-signal-muted">{c.note}</span>
                  </span>
                  <span className={`num mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] ${current ? "bg-circuit text-void" : "bg-white/5 text-signal-muted"}`}>
                    {clock(c.t)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        {/* watch meter */}
        <div className="mt-3 rounded-2xl border border-white/5 bg-void/50 p-3" role="status">
          <div className="flex items-center justify-between text-xs">
            <span className="text-signal-muted">میزان تماشا</span>
            <span className={`num font-bold ${reached ? "text-circuit" : "text-signal"}`}>
              {faNum(Math.round(watchedFraction * 100))}٪
            </span>
          </div>
          <div className="relative mt-2 h-1.5 rounded-full bg-white/10">
            <motion.div
              className={`absolute inset-y-0 right-0 rounded-full ${reached ? "bg-circuit shadow-[0_0_10px_rgba(34,211,238,0.7)]" : "bg-circuit-blue"}`}
              animate={{ width: `${watchedFraction * 100}%` }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
            />
            <span aria-hidden="true" className="absolute -top-1 bottom-[-4px] w-0.5 rounded-full bg-warn" style={{ right: `${required * 100}%` }} />
          </div>
          <p className="mt-2 text-[11px] leading-5 text-signal-muted">
            {reached ? (
              <span className="flex items-center gap-1 text-circuit">
                <Check className="size-3.5" aria-hidden="true" />
                شرط تماشا برای تکمیل درس برقرار شد.
              </span>
            ) : (
              <>
                برای تکمیل درس دست‌کم <span className="num">{faNum(Math.round(required * 100))}٪</span> ویدیو را ببین — پرش جلو حساب نمی‌شود.
              </>
            )}
          </p>
        </div>

        <p className="mt-3 hidden text-[11px] leading-5 text-signal-muted md:block">
          میان‌برها: <Kbd>Space</Kbd> پخش/توقف · <Kbd>←</Kbd>/<Kbd>→</Kbd> ده ثانیه · <Kbd>M</Kbd> صدا · <Kbd>F</Kbd> تمام‌صفحه · دو ضربه روی لبه‌ها برای پرش
        </p>
      </div>
    </section>
  );
}

function CtrlButton({
  label,
  onClick,
  children,
  primary,
  className = "grid",
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  primary?: boolean;
  className?: string;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      whileTap={{ scale: 0.88 }}
      className={`${className} size-9 shrink-0 place-items-center rounded-full transition-colors ${
        primary ? "bg-signal text-void shadow-[0_0_18px_rgba(230,241,255,0.45)] hover:bg-white" : "hover:bg-white/10"
      }`}
    >
      <span aria-hidden="true" className="contents">
        {children}
      </span>
    </motion.button>
  );
}

/** Volume glyph that becomes a tiny live equalizer while sound is playing. */
function Equalizer({ active }: { active: boolean }) {
  if (!active) return <Volume2 className="size-[18px]" />;
  return (
    <span className="flex h-4 items-end gap-[2px]">
      {[0.9, 0.5, 1, 0.7].map((h, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-circuit"
          animate={{ height: [`${h * 30}%`, `${h * 100}%`, `${h * 45}%`, `${h * 85}%`, `${h * 30}%`] }}
          transition={{ duration: 0.9 + i * 0.13, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-white/15 bg-white/5 px-1 font-mono text-[10px] text-signal">{children}</kbd>;
}
