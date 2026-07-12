import { describe, expect, it } from "vitest";

import { getDlcGraph } from "../index";

// docs/DESIGN.md §46.2/§46.6: `getDlcGraph()` reads from `src/content/dlc/`
// (completely separate from `src/content/planets/`) and MUST return `[]`
// (never throw) while that directory hasn't been authored yet — this is the
// state the repo is in right now (this infra ships before DLC 1 content is
// authored, per the scope for this task). The directory-stitching logic
// itself (planet.json + level.json + module-*.json, sorting, throw-on-bad-
// schema) is already covered by `loadContentGraphFromDir`'s own tests
// (`loader.test.ts`) — `getDlcGraph()` is a thin, unconditional delegation to
// that function (deliberately with NO `CONTENT_SOURCE=fixture` seam and NO
// fallback to any fixture, unlike `getContentGraph()` — DLC has no dev
// fixture), so this test only needs to prove the "nothing authored yet"
// contract holds for the real on-disk DLC root.
describe("getDlcGraph", () => {
  it("returns [] (not an error) while src/content/dlc/ has no DLC pack authored yet", () => {
    const result = getDlcGraph();
    expect(result).toEqual([]);
  });

  it("never returns anything from the 6-Hành-Tinh content graph (no accidental cross-contamination)", () => {
    const result = getDlcGraph();
    expect(result.find((p) => p.id === "hanh-tinh-1")).toBeUndefined();
  });
});
