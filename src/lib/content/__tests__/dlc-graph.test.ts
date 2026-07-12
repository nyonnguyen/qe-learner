import { describe, expect, it } from "vitest";

import { getDlcGraph } from "../index";

// docs/DESIGN.md §46.2/§46.6/§47: `getDlcGraph()` reads from `src/content/dlc/`
// (completely separate from `src/content/planets/`) and MUST never throw —
// DLC 1 "Ngành Đặc Thù" (5 modules: Banking/Healthcare/E-commerce/Games/
// Automotive) is now authored on disk (§47), so the real graph is non-empty.
// The directory-stitching logic itself (planet.json + level.json +
// module-*.json, sorting, throw-on-bad-schema) is already covered by
// `loadContentGraphFromDir`'s own tests (`loader.test.ts`) — `getDlcGraph()`
// is a thin, unconditional delegation to that function (deliberately with NO
// `CONTENT_SOURCE=fixture` seam and NO fallback to any fixture, unlike
// `getContentGraph()` — DLC has no dev fixture), so this test only needs to
// prove the real on-disk DLC root loads without error and contains what's
// been authored so far.
describe("getDlcGraph", () => {
  it("loads the real dlc-1 pack from disk without throwing", () => {
    const result = getDlcGraph();
    const dlc1 = result.find((p) => p.id === "dlc-1");
    expect(dlc1).toBeDefined();
    expect(dlc1?.levels.flatMap((l) => l.modules)).toHaveLength(5);
  });

  it("never returns anything from the 6-Hành-Tinh content graph (no accidental cross-contamination)", () => {
    const result = getDlcGraph();
    expect(result.find((p) => p.id === "hanh-tinh-1")).toBeUndefined();
  });
});
