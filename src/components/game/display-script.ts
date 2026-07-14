// Plain (non-"use client") module, mirroring `theme-script.ts`'s split so the
// root layout (a Server Component) can call `displayInitScript()` at render
// time (docs/DESIGN.md §50.4).
export const FONT_SCALE_STORAGE_KEY = "qe-font-scale";
export const FONT_FAMILY_STORAGE_KEY = "qe-font-family";

export type FontScale = "sm" | "md" | "lg" | "xl";
export type FontFamilyChoice = "default" | "accessible";

/** Blocking inline script (rendered in <head> by the root layout) that sets
 * `data-font-scale`/`data-font-family` on <html> BEFORE first paint, so
 * there's no flash-of-default-size/font on reload once a user has picked
 * something other than the defaults ("md"/"default"). */
export function displayInitScript(): string {
  return `(function(){try{var s=localStorage.getItem(${JSON.stringify(
    FONT_SCALE_STORAGE_KEY
  )});if(s!=="sm"&&s!=="lg"&&s!=="xl"){s="md";}document.documentElement.setAttribute("data-font-scale",s);var f=localStorage.getItem(${JSON.stringify(
    FONT_FAMILY_STORAGE_KEY
  )});if(f!=="accessible"){f="default";}document.documentElement.setAttribute("data-font-family",f);}catch(e){document.documentElement.setAttribute("data-font-scale","md");document.documentElement.setAttribute("data-font-family","default");}})();`;
}
