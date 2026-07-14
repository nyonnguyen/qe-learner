import "@testing-library/jest-dom/vitest";

// Test seam (docs/DESIGN.md §17): pin `getContentGraph()`/`getBadgeDefinitions()`
// to the dev/test fixture for the whole unit/component test run, regardless
// of what real content exists on disk in `src/content/planets/` — several
// existing tests hardcode fixture ids (`fxa-1-1`, `fxb-1-1`, ...).
process.env.CONTENT_SOURCE = "fixture";

// --- jsdom `localStorage`/`sessionStorage` workaround (2026-07-13, see
// docs/lessons/LESSONS-LEARNED.md) ---
// Node.js (22+) defines its own experimental global `localStorage`
// (gated behind a `--localstorage-file` CLI flag we don't pass — without it,
// the property exists but is non-functional). Vitest's jsdom environment
// only overrides a `window` property with jsdom's real implementation when
// that key is NOT already present on `globalThis` — since Node's own
// `localStorage`/`sessionStorage` globals already exist, jsdom's working
// `Storage` instances never get wired up, and any code calling
// `window.localStorage.setItem(...)` silently reads `undefined` instead of a
// `Storage` object. Point the globals at jsdom's real implementation
// (exposed as `globalThis.jsdom.window.*` by vitest's jsdom environment)
// explicitly, once it's available.
const jsdomGlobal = (
  globalThis as unknown as {
    jsdom?: { window: { localStorage: Storage; sessionStorage: Storage } };
  }
).jsdom;
if (jsdomGlobal) {
  Object.defineProperty(globalThis, "localStorage", {
    get: () => jsdomGlobal.window.localStorage,
    configurable: true,
  });
  Object.defineProperty(globalThis, "sessionStorage", {
    get: () => jsdomGlobal.window.sessionStorage,
    configurable: true,
  });
}
