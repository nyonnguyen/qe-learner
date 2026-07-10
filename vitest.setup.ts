import "@testing-library/jest-dom/vitest";

// Test seam (docs/DESIGN.md §17): pin `getContentGraph()`/`getBadgeDefinitions()`
// to the dev/test fixture for the whole unit/component test run, regardless
// of what real content exists on disk in `src/content/planets/` — several
// existing tests hardcode fixture ids (`fxa-1-1`, `fxb-1-1`, ...).
process.env.CONTENT_SOURCE = "fixture";
