"use client";

import { useEffect, useState } from "react";

import {
  applyFontScale,
  FONT_FAMILY_STORAGE_KEY,
  FONT_SCALE_STORAGE_KEY,
  type FontFamilyChoice,
  type FontScale,
} from "./display-script";

/**
 * Shared read/write logic for the font-size/font-family display preferences
 * (docs/DESIGN.md §50.4), used by `DisplayQuickBar` (persistent bottom bar —
 * §50.6). `displayInitScript()` in the root layout `<head>` already sets the
 * `data-font-scale`/`data-font-family` attributes AND the inline
 * `font-size` on `<html>` before first paint (no FOUC); this hook's
 * `useEffect` only re-syncs React state to match (for button
 * highlight/`aria-pressed`), it doesn't re-decide the DOM attribute/style.
 */
export function useDisplayPrefs() {
  const [scale, setScaleState] = useState<FontScale>("md");
  const [family, setFamilyState] = useState<FontFamilyChoice>("default");

  useEffect(() => {
    try {
      const storedScale = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
      if (storedScale === "sm" || storedScale === "md" || storedScale === "lg" || storedScale === "xl") {
        setScaleState(storedScale);
      }
      const storedFamily = window.localStorage.getItem(FONT_FAMILY_STORAGE_KEY);
      if (storedFamily === "default" || storedFamily === "accessible") {
        setFamilyState(storedFamily);
      }
    } catch {
      // localStorage unavailable — keep defaults.
    }
  }, []);

  function setScale(next: FontScale) {
    setScaleState(next);
    applyFontScale(next);
    try {
      window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, next);
    } catch {
      // Ignore — still applied for the current session.
    }
  }

  function setFamily(next: FontFamilyChoice) {
    setFamilyState(next);
    document.documentElement.setAttribute("data-font-family", next);
    try {
      window.localStorage.setItem(FONT_FAMILY_STORAGE_KEY, next);
    } catch {
      // Ignore — still applied for the current session.
    }
  }

  return { scale, setScale, family, setFamily };
}
