// Plain (non-"use client") module — deliberately split out of theme-toggle.tsx
// so the root layout (a Server Component) can call `themeInitScript()` at
// render time. Everything in a "use client" file becomes a client reference
// when imported into a Server Component (can only be rendered as JSX, never
// invoked as a function) — see build error this split fixes.
export const THEME_STORAGE_KEY = "qe-learner-theme";

/** Blocking inline script (rendered in <head> by the root layout) that sets
 * `.dark` on <html> BEFORE first paint, so there's no flash-of-wrong-theme.
 * Default (no stored preference yet) is dark, per docs/DESIGN.md §9. */
export function themeInitScript(): string {
  return `(function(){try{var t=localStorage.getItem(${JSON.stringify(
    THEME_STORAGE_KEY
  )});var dark=t?t==="dark":true;document.documentElement.classList.toggle("dark",dark);}catch(e){document.documentElement.classList.add("dark");}})();`;
}
