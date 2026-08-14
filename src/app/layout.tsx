import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

import { displayInitScript } from "@/components/game/display-script";
import { LanguageProvider } from "@/lib/i18n/context";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// "Dễ đọc hơn" font family option (docs/DESIGN.md §50.4) — opt-in via
// `data-font-family="accessible"` on <html>, see globals.css.
const atkinsonHyperlegible = Atkinson_Hyperlegible({
  variable: "--font-accessible",
  weight: ["400", "700"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "QE-Learner",
  description: "Vừa chơi vừa học Quality Engineering",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // `class="dark"` below is static, not toggled: the app is dark-only
  // (docs/DESIGN.md §60 — the board theme IS the theme). It stays on <html>
  // purely so the `dark:` utilities still present in a few components keep
  // resolving; there is no theme-init script and no flash-of-wrong-theme left to
  // avoid.
  return (
    <html lang="vi" className="dark" suppressHydrationWarning>
      <head>
        {/* Sets `data-font-scale`/`data-font-family` on <html> before first
            paint (default: "md"/"default", per docs/DESIGN.md §50.4) so
            picking a non-default size/font never flashes on reload. See
            src/components/game/display-quick-bar.tsx. */}
        <script dangerouslySetInnerHTML={{ __html: displayInitScript() }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${atkinsonHyperlegible.variable} antialiased`}
      >
        {/* Locale context (docs/DESIGN.md §50.3) — client boundary wrapping
            every page; reads `localStorage` in an effect (no FOUC-avoidance
            script needed here, unlike theme/display above — see §50.3). */}
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
