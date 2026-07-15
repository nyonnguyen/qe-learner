"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { en, vi, type TranslationKey } from "./dictionaries";

// Lightweight hand-rolled i18n context (docs/DESIGN.md §50.3) — deliberately
// NOT next-intl / route-based `[locale]`. Locale persists in `localStorage`
// (read in a `useEffect` after mount, per §50.3 — a 1-frame flash of the
// default locale on reload is acceptable, unlike the dark/light theme flash
// `theme-script.ts` exists to prevent).

export type Locale = "vi" | "en";

export const LOCALE_STORAGE_KEY = "qe-locale";

const DICTIONARIES: Record<Locale, Record<TranslationKey, string>> = { vi, en };

/**
 * Pure lookup used by `useT()`'s `t()` — exported separately so it's trivial
 * to unit-test the fallback rules without rendering React:
 * - Unknown/garbled `locale` (should never happen via `setLocale`, which only
 *   accepts `Locale`, but defensive against corrupted `localStorage` values
 *   read elsewhere) falls back to the `vi` dictionary.
 * - A key missing from the current locale's dictionary falls back to `vi`.
 * - A key missing from `vi` too (only possible by bypassing the `TranslationKey`
 *   type, e.g. in a test) resolves to `""` — never the raw key string, so the
 *   UI never shows a raw dictionary key.
 */
export function translate(locale: Locale, key: TranslationKey): string {
  const dict = DICTIONARIES[locale] ?? vi;
  return dict[key] ?? vi[key] ?? "";
}

interface LanguageContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // Default "vi" on the server and before the effect below runs (§50.3).
  const [locale, setLocaleState] = useState<Locale>("vi");

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (stored === "vi" || stored === "en") {
        setLocaleState(stored);
      }
    } catch {
      // localStorage unavailable (e.g. disabled/private mode) — stay "vi".
    }
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore — locale still updates for the current session's state.
    }
    // Mirror into a cookie (docs/DESIGN.md §51.1) — `localStorage` alone is
    // invisible to server components, which load learning content BEFORE
    // hydration (`getRequestLocale()` in `src/lib/i18n/server.ts` reads this
    // cookie via `next/headers`). ~1 year max-age, same value/key as the
    // `localStorage` copy above — the two are deliberately kept in sync but
    // serve different readers (client vs. server), not a replacement for
    // either (§50.3 client behavior is unchanged).
    try {
      document.cookie = `${LOCALE_STORAGE_KEY}=${next}; path=/; max-age=31536000`;
    } catch {
      // Ignore — same reasoning as the localStorage try/catch above.
    }
  }, []);

  const t = useCallback((key: TranslationKey) => translate(locale, key), [locale]);

  const value = useMemo<LanguageContextValue>(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** Reads the current locale/translator. Must be used within `LanguageProvider`
 * (mounted once in the root layout — see src/app/layout.tsx). */
export function useT(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useT() must be used within a <LanguageProvider>");
  }
  return ctx;
}
