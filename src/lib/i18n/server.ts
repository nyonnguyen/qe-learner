import { cookies } from "next/headers";

// Server-only counterpart to `LanguageProvider` (docs/DESIGN.md §51.1/§51.4).
// Deliberately NOT `"use client"` — this reads the `qe-locale` cookie
// `setLocale()` (`context.tsx`) mirrors into `document.cookie` alongside
// `localStorage`, so server components (which load learning content BEFORE
// hydration) can know the user's chosen locale without waiting for a client
// round-trip. `localStorage` itself is invisible here on purpose — cookies
// are the only client-set state a server component can read.
//
// The cookie key (`"qe-locale"`) is duplicated as a literal here rather than
// importing `LOCALE_STORAGE_KEY` from `context.tsx` — same reasoning as the
// duplicated `Locale` union in `src/lib/content/loader.ts`: `context.tsx` is
// a `"use client"` module, and importing a value (not just a type) from it
// into a plain server module risks pulling client bundling concerns into a
// file that must stay usable from Server Components/Route Handlers.
const LOCALE_COOKIE_KEY = "qe-locale";

/**
 * Reads the `qe-locale` cookie (Next.js App Router `cookies()`, async per
 * Next 15+). Falls back to `"vi"` for anything that isn't exactly `"en"`
 * (missing cookie, garbled value, etc.) — same defensive fallback rule as
 * `translate()`/`LanguageProvider` on the client side (§50.3).
 */
export async function getRequestLocale(): Promise<"vi" | "en"> {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE_KEY)?.value;
  return value === "en" ? "en" : "vi";
}
