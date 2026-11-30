"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { SendHorizontal, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BotAvatar, type BotMood } from "./BotAvatar";
import { readPageContext } from "./page-context";

type Msg = { id: number; role: "user" | "bot"; text: string; typed?: boolean; meta?: "greeting" | "error" };

const INK = "#1d1f31";
const CHAR_MS = 22;
const TIP_KEY = "parsian.teacherBot.tipSeen";
const SLEEP_AFTER_MS = 45_000;

const GREETING = ["سلام! من «بیت» هستم، دستیار آموزشی تو 🤖", "سؤالت درباره‌ی این صفحه چیه؟ هر جایی که برات مبهمه رو بپرس."];
const SUGGESTIONS = ["این صفحه درباره‌ی چیه؟", "یه مثال ساده بزن", "از کجا شروع کنم؟"];
const ERRORS: Record<string, string> = {
  missing_key: "کلید سرویس هوش مصنوعی تنظیم نشده. لطفاً به پشتیبانی خبر بده.",
  network: "ارتباطم قطع شد! یه لحظه دیگه دوباره بپرس.",
  default: "ببخشید، الان نتونستم جواب بدم. دوباره امتحان کن 🙏",
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let nextId = 1;

/* ───────────────────────── Speech bubble ───────────────────────── */

function Bubble({ role, children, error }: { role: Msg["role"]; children: React.ReactNode; error?: boolean }) {
  const bot = role === "bot";
  const fill = bot ? (error ? "#fff1f2" : "#ffffff") : "#dff8fd";
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, scale: 0.6, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 24 }}
      style={{ transformOrigin: bot ? "bottom left" : "bottom right" }}
      className={`relative max-w-[86%] ${bot ? "mr-auto" : "ml-auto"}`}
    >
      <div
        className="rounded-[20px] border-[2.5px] px-3.5 py-2 text-[14px] leading-7 text-ink"
        style={{ background: fill, borderColor: INK, boxShadow: `3px 3px 0 ${INK}` }}
      >
        {children}
      </div>
      {/* Tail pointing at the speaker */}
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        aria-hidden="true"
        className={`absolute bottom-2.5 ${bot ? "-left-[12.5px]" : "-right-[12.5px] -scale-x-100"}`}
      >
        <path d="M16 1 L1 13 L16 11 Z" fill={fill} />
        <path d="M15.5 1.5 L1 13 L15.5 11" fill="none" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    </motion.div>
  );
}

function TypedText({ text, animate, onTick, onDone }: { text: string; animate: boolean; onTick?: () => void; onDone?: () => void }) {
  const [n, setN] = useState(animate ? 0 : text.length);
  const done = useRef(onDone);
  const tick = useRef(onTick);
  useEffect(() => {
    done.current = onDone;
    tick.current = onTick;
  });

  useEffect(() => {
    if (!animate) return;
    const id = setInterval(() => {
      setN((v) => {
        const next = Math.min(text.length, v + 1);
        if (next === text.length) clearInterval(id);
        return next;
      });
    }, CHAR_MS);
    return () => clearInterval(id);
  }, [animate, text]);

  useEffect(() => {
    tick.current?.();
    if (n >= text.length) done.current?.();
  }, [n, text.length]);

  return (
    <span>
      {text.slice(0, n)}
      {n < text.length && <span className="ms-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-ink/60" />}
    </span>
  );
}

function TypingDots() {
  return (
    <span className="flex h-7 items-center gap-1.5 px-1" aria-label="در حال فکر کردن">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-2 rounded-full bg-ink/70"
          animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </span>
  );
}

/* ───────────────────────── Teacher bot ───────────────────────── */

export function TeacherBot() {
  const reduce = useReducedMotion() ?? false;
  const [open, setOpen] = useState(false);
  const [tip, setTip] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [mood, setMood] = useState<BotMood>("idle");
  const [btnMood, setBtnMood] = useState<BotMood>("idle");
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const run = useRef(0); // cancels in-flight speech when the bot is closed
  const lastActivity = useRef(0);

  const scrollDown = useCallback(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  const msPerChar = reduce ? 0 : CHAR_MS;

  /** Speak a sequence of bubbles, one after another, with a talking face. */
  const say = useCallback(
    async (texts: string[], meta?: Msg["meta"], finalMood: BotMood = "happy") => {
      const token = run.current;
      for (const text of texts) {
        if (token !== run.current) return;
        setMood("talking");
        setMessages((m) => [...m, { id: nextId++, role: "bot", text, typed: !reduce, meta }]);
        await wait(text.length * msPerChar + 380);
      }
      if (token !== run.current) return;
      setMood(finalMood);
      if (finalMood === "happy") {
        await wait(1400);
        if (token === run.current) setMood("idle");
      }
    },
    [msPerChar, reduce],
  );

  /* First-visit tip next to the summon button */
  useEffect(() => {
    lastActivity.current = Date.now();
    let seen = false;
    try {
      seen = sessionStorage.getItem(TIP_KEY) === "1";
    } catch {
      /* storage unavailable */
    }
    if (seen) return;
    const show = setTimeout(() => setTip(true), 2200);
    const hide = setTimeout(() => setTip(false), 12_000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  const dismissTip = useCallback(() => {
    setTip(false);
    try {
      sessionStorage.setItem(TIP_KEY, "1");
    } catch {
      /* storage unavailable */
    }
  }, []);

  /* Summon-button personality: occasional wink, dozes off when ignored */
  useEffect(() => {
    if (open) return;
    const id = setInterval(() => {
      if (Date.now() - lastActivity.current > SLEEP_AFTER_MS) {
        setBtnMood("sleepy");
      } else {
        setBtnMood("wink");
        setTimeout(() => setBtnMood((m) => (m === "wink" ? "idle" : m)), 900);
      }
    }, 8000);
    return () => clearInterval(id);
  }, [open]);

  const wake = () => {
    lastActivity.current = Date.now();
    setBtnMood((m) => (m === "sleepy" ? "surprised" : m));
    setTimeout(() => setBtnMood((m) => (m === "surprised" ? "idle" : m)), 700);
  };

  const openBot = () => {
    dismissTip();
    setOpen(true);
    setMood("surprised");
    const token = ++run.current;
    setTimeout(() => {
      if (token !== run.current) return;
      if (messages.length === 0) void say(GREETING, "greeting", "idle");
      else setMood("happy");
    }, 550);
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 700);
  };

  const closeBot = useCallback(() => {
    run.current++;
    setOpen(false);
    setBusy(false);
    setMood("idle");
    setBtnMood("idle");
    lastActivity.current = Date.now();
    // Make any half-typed bubble complete so history stays readable.
    setMessages((m) => m.map((x) => (x.typed ? { ...x, typed: false } : x)));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeBot();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeBot]);

  useEffect(scrollDown, [messages, busy, scrollDown]);

  const ask = async (raw: string) => {
    const question = raw.trim();
    if (!question || busy) return;
    setInput("");
    const history = messages
      .filter((m) => !m.meta)
      .slice(-6)
      .map(({ role, text }) => ({ role, text }));
    setMessages((m) => [...m.map((x) => ({ ...x, typed: false })), { id: nextId++, role: "user", text: question }]);
    setBusy(true);
    setMood("thinking");
    const token = ++run.current;

    try {
      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          history,
          pageTitle: document.title,
          pageContext: readPageContext(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { bubbles?: string[]; error?: string };
      if (token !== run.current) return;
      setBusy(false);
      if (!res.ok || !data.bubbles?.length) {
        setMood("sad");
        await say([ERRORS[data.error ?? ""] ?? ERRORS.default], "error", "sad");
        await wait(1800);
        if (token === run.current) setMood("idle");
        return;
      }
      await say(data.bubbles);
    } catch {
      if (token !== run.current) return;
      setBusy(false);
      await say([ERRORS.network], "error", "sad");
    }
  };

  const onlyGreeting = messages.length > 0 && messages.every((m) => m.meta === "greeting");

  return (
    <div data-teacher-bot="" dir="ltr" className="pointer-events-none fixed bottom-4 left-4 z-[90] sm:bottom-6 sm:left-6">
      <AnimatePresence mode="popLayout">
        {!open ? (
          /* ───────── Summon button + tip ───────── */
          <motion.div
            key="summon"
            className="pointer-events-auto relative"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.15 } }}
          >
            <motion.button
              type="button"
              onClick={openBot}
              onPointerEnter={wake}
              aria-label="فراخوانی دستیار آموزشی «بیت»"
              className="group relative grid size-[68px] place-items-center rounded-full border-[2.5px] bg-gradient-to-b from-white to-[#e6ecf5] shadow-[0_10px_30px_-8px_rgba(29,31,49,0.45)] sm:size-[76px]"
              style={{ borderColor: INK }}
              whileHover={{ scale: 1.08, y: -3 }}
              whileTap={{ scale: 0.94 }}
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 animate-ping rounded-full bg-circuit/30 [animation-duration:2.6s]"
              />
              <motion.div layoutId="bit-avatar" className="relative w-[50px] sm:w-[56px]">
                <BotAvatar mood={btnMood} float={!reduce} />
              </motion.div>
            </motion.button>

            <AnimatePresence>
              {tip && (
                <motion.div
                  dir="rtl"
                  role="status"
                  className="absolute bottom-3 left-[88px] w-[min(250px,calc(100vw-120px))] sm:left-[98px]"
                  initial={{ opacity: 0, x: -12, scale: 0.85 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -8, scale: 0.9 }}
                  transition={{ type: "spring", stiffness: 380, damping: 24 }}
                  style={{ transformOrigin: "bottom left" }}
                >
                  <Bubble role="bot">
                    <button type="button" onClick={openBot} className="block text-right">
                      <span className="font-display font-extrabold">سلام! من بیت‌ام 👋</span>
                      <span className="block text-[13px] leading-6 text-ink-soft">
                        هر جا توی یادگیری سؤال داشتی، روی من بزن تا کمکت کنم.
                      </span>
                    </button>
                  </Bubble>
                  <button
                    type="button"
                    onClick={dismissTip}
                    aria-label="بستن راهنما"
                    className="absolute -top-2 -left-2 grid size-6 place-items-center rounded-full border-2 bg-white text-ink"
                    style={{ borderColor: INK }}
                  >
                    <X className="size-3.5" strokeWidth={3} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ) : (
          /* ───────── Active bot + chat ───────── */
          <motion.div
            key="active"
            role="dialog"
            aria-label="گفتگو با دستیار آموزشی «بیت»"
            className="pointer-events-auto flex items-end gap-1 sm:gap-3"
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
          >
            <motion.div
              layoutId="bit-avatar"
              className="relative w-[92px] shrink-0 sm:w-[150px]"
              transition={{ type: "spring", stiffness: 160, damping: 20 }}
            >
              <BotAvatar mood={mood} float={!reduce} look={input ? 1 : 0} />
            </motion.div>

            <motion.div
              dir="rtl"
              className="mb-6 flex w-[min(360px,calc(100vw-128px))] flex-col overflow-hidden rounded-[26px] border-[2.5px] bg-white/80 shadow-[0_24px_60px_-20px_rgba(29,31,49,0.55)] backdrop-blur-xl sm:mb-10"
              style={{ borderColor: INK, transformOrigin: "bottom left" }}
              initial={{ opacity: 0, scale: 0.7, x: -24 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.8, x: -16 }}
              transition={{ type: "spring", stiffness: 300, damping: 26, delay: 0.12 }}
            >
              <header className="flex items-center gap-2 border-b-2 border-ink/10 px-4 py-2.5">
                <span className="relative flex size-2.5">
                  <span
                    className={`absolute inset-0 rounded-full ${busy ? "animate-ping bg-warn" : "bg-success"}`}
                  />
                  <span className={`relative size-2.5 rounded-full ${busy ? "bg-warn" : "bg-success"}`} />
                </span>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="font-display text-[15px] font-extrabold text-ink">بیت · دستیار آموزشی</p>
                  <p className="text-[11px] text-ink-soft">{busy ? "دارم فکر می‌کنم…" : "آماده‌ی جواب دادن"}</p>
                </div>
                <button
                  type="button"
                  onClick={closeBot}
                  aria-label="بستن دستیار"
                  className="grid size-8 place-items-center rounded-full text-ink transition-colors hover:bg-ink/10"
                >
                  <X className="size-4.5" strokeWidth={2.6} />
                </button>
              </header>

              <div
                ref={listRef}
                aria-live="polite"
                className="flex max-h-[min(46dvh,380px)] min-h-[140px] flex-col gap-3.5 overflow-y-auto px-4 py-4 [scrollbar-width:thin]"
              >
                {messages.map((m) => (
                  <Bubble key={m.id} role={m.role} error={m.meta === "error"}>
                    {m.role === "bot" ? <TypedText text={m.text} animate={!!m.typed} onTick={scrollDown} /> : m.text}
                  </Bubble>
                ))}
                {busy && (
                  <Bubble role="bot">
                    <TypingDots />
                  </Bubble>
                )}
              </div>

              <AnimatePresence>
                {onlyGreeting && !busy && mood !== "talking" && (
                  <motion.div
                    className="flex flex-wrap gap-1.5 px-4 pb-2"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0, paddingBottom: 0 }}
                  >
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => ask(s)}
                        className="rounded-full border-2 border-ink/15 bg-white px-3 py-1 text-[12px] font-medium text-ink transition-colors hover:border-circuit hover:bg-[#dff8fd]"
                      >
                        {s}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              <form
                className="flex items-center gap-2 border-t-2 border-ink/10 p-2.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  void ask(input);
                }}
              >
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={800}
                  placeholder="سؤالت رو بپرس…"
                  aria-label="سؤال از دستیار"
                  className="h-11 min-w-0 flex-1 rounded-full border-2 border-ink/15 bg-white px-4 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-soft/70 focus:border-circuit"
                />
                <motion.button
                  type="submit"
                  disabled={!input.trim() || busy}
                  aria-label="ارسال"
                  whileTap={{ scale: 0.9 }}
                  className="grid size-11 shrink-0 place-items-center rounded-full border-[2.5px] bg-circuit text-ink transition-opacity disabled:opacity-40"
                  style={{ borderColor: INK }}
                >
                  <SendHorizontal className="size-5 -scale-x-100" strokeWidth={2.4} />
                </motion.button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
