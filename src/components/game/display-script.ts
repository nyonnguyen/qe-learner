// Plain (non-"use client") module, mirroring `theme-script.ts`'s split so the
// root layout (a Server Component) can call `displayInitScript()` at render
// time (docs/DESIGN.md §50.4).
export const FONT_SCALE_STORAGE_KEY = "qe-font-scale";
export const FONT_FAMILY_STORAGE_KEY = "qe-font-family";

export type FontScale = "sm" | "md" | "lg" | "xl";
export type FontFamilyChoice = "default" | "accessible";

/** `sm`/`lg`/`xl` map to a root `font-size` percentage; `md` has no entry —
 * clearing the inline style (empty string) is how "back to default" is
 * expressed (see `applyFontScale` below). Real Safari (unlike Chromium and
 * even Playwright's own WebKit test build — see lesson [2026-07-15]) doesn't
 * reliably recompute `rem`-based descendants from an attribute-selector CSS
 * rule alone; setting `documentElement.style.fontSize` directly forces a
 * real style recalculation in every engine. */
const SCALE_PERCENT: Record<Exclude<FontScale, "md">, string> = {
  sm: "87.5%",
  lg: "112.5%",
  xl: "125%",
};

/** Applies a font scale both as the `data-font-scale` attribute (state for
 * button `aria-pressed`/tests, and a CSS fallback if inline styles are ever
 * stripped) AND as an inline `font-size` on `<html>` (the actual enforcement
 * — see `SCALE_PERCENT` doc above). Shared by `displayInitScript()` (inlined
 * as a string below) and `useDisplayPrefs()` so the two never drift apart. */
export function applyFontScale(scale: FontScale): void {
  document.documentElement.setAttribute("data-font-scale", scale);
  document.documentElement.style.fontSize = scale === "md" ? "" : SCALE_PERCENT[scale];
}

/** Blocking inline script (rendered in <head> by the root layout) that sets
 * `data-font-scale`/`data-font-family` on <html> BEFORE first paint, so
 * there's no flash-of-default-size/font on reload once a user has picked
 * something other than the defaults ("md"/"default"). */
export function displayInitScript(): string {
  return `(function(){try{var s=localStorage.getItem(${JSON.stringify(
    FONT_SCALE_STORAGE_KEY
  )});if(s!=="sm"&&s!=="lg"&&s!=="xl"){s="md";}document.documentElement.setAttribute("data-font-scale",s);var pct={sm:"87.5%",lg:"112.5%",xl:"125%"};if(pct[s]){document.documentElement.style.fontSize=pct[s];}var f=localStorage.getItem(${JSON.stringify(
    FONT_FAMILY_STORAGE_KEY
  )});if(f!=="accessible"){f="default";}document.documentElement.setAttribute("data-font-family",f);}catch(e){document.documentElement.setAttribute("data-font-scale","md");document.documentElement.setAttribute("data-font-family","default");}})();`;
}
