import type { Metadata, Viewport } from "next";
import { Estedad, Vazirmatn, JetBrains_Mono } from "next/font/google";
import { TeacherBot } from "@/components/teacher-bot/TeacherBot";
import "./globals.css";

// Display: Estedad — crisp geometric Persian sans for headings, numbers and UI accents.
const estedad = Estedad({
  variable: "--font-estedad",
  subsets: ["arabic", "latin"],
  display: "swap",
  // Next has no fallback metrics for Estedad; skip the auto-generated fallback.
  adjustFontFallback: false,
});

// Text: Vazirmatn — highly legible Persian sans for body copy and long-form lessons.
const vazirmatn = Vazirmatn({
  variable: "--font-vazirmatn",
  subsets: ["arabic", "latin"],
  display: "swap",
});

const mono = JetBrains_Mono({
  variable: "--font-mono-tech",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "آموزشکده پارسیان | Parsian Learnery",
  description:
    "تجربه‌ای تعاملی برای یادگیری مهارت‌های فنی؛ از انتخاب مسیر تا نقشه‌ی یادگیری روی یک برد مدار چاپی زنده.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FBF8F4",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`${estedad.variable} ${vazirmatn.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-dvh">
        {children}
        <TeacherBot />
      </body>
    </html>
  );
}
