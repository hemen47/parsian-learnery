export function BrandMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="brand-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a3456" />
          <stop offset="1" stopColor="#1e1b2e" />
        </linearGradient>
      </defs>
      <rect x="2" y="4" width="36" height="34" rx="11" fill="#0c0a16" opacity="0.18" />
      <rect x="2" y="2" width="36" height="34" rx="11" fill="url(#brand-g)" />
      <path d="M14 27 V12 h7 a5 5 0 0 1 0 10 h-4 l5 5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="27" cy="27" r="3.2" fill="#5ef0b8" />
      <path d="M6 10 Q 14 4 24 5" stroke="#fff" strokeOpacity=".25" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <BrandMark />
      <div className="leading-tight">
        <p className={`text-[15px] font-bold ${dark ? "text-signal" : "text-ink"}`}>آموزشکده پارسیان</p>
        <p
          dir="ltr"
          className={`text-end font-mono text-[10px] tracking-[0.18em] uppercase ${dark ? "text-signal-muted" : "text-ink-soft"}`}
        >
          Parsian Learnery
        </p>
      </div>
    </div>
  );
}
