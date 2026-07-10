import { describe, expect, it } from "vitest";

import type { PyramidBuilderActivity } from "../pyramid-builder";
import { gradePyramidBuilder } from "../pyramid-builder";

const activity: PyramidBuilderActivity = {
  id: "a1",
  type: "pyramid-builder",
  title: "[fixture] Pyramid",
  xp: 30,
  prompt: "[fixture] Assign each test type to its pyramid tier.",
  grading: { mode: "rule", passingScore: 70 },
  tiers: [
    { id: "unit", label: "Unit" },
    { id: "integration", label: "Integration" },
    { id: "e2e", label: "E2E" },
  ],
  items: [
    { id: "i1", label: "Unit test", correctTierId: "unit" },
    { id: "i2", label: "API contract test", correctTierId: "integration" },
    { id: "i3", label: "UI smoke test", correctTierId: "e2e" },
  ],
};

describe("gradePyramidBuilder", () => {
  it("scores 100/passed=true when every item is assigned to its correct tier", () => {
    const result = gradePyramidBuilder(activity, {
      assignments: [
        { itemId: "i1", tierId: "unit" },
        { itemId: "i2", tierId: "integration" },
        { itemId: "i3", tierId: "e2e" },
      ],
    });
    expect(result).toEqual({ score: 100, passed: true, feedback: { correctCount: 3, totalCount: 3 } });
  });

  it("scores 0 when every item is assigned to the wrong tier (boundary: fully wrong)", () => {
    const result = gradePyramidBuilder(activity, {
      assignments: [
        { itemId: "i1", tierId: "e2e" },
        { itemId: "i2", tierId: "unit" },
        { itemId: "i3", tierId: "integration" },
      ],
    });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("gives partial credit for a mix of correct/wrong assignments", () => {
    const result = gradePyramidBuilder(activity, {
      assignments: [
        { itemId: "i1", tierId: "unit" },
        { itemId: "i2", tierId: "unit" },
        { itemId: "i3", tierId: "e2e" },
      ],
    });
    expect(result.score).toBe(Math.round((2 / 3) * 100));
  });

  it("scores 0 with an empty assignments array (boundary: nothing assigned)", () => {
    const result = gradePyramidBuilder(activity, { assignments: [] });
    expect(result).toEqual({ score: 0, passed: false, feedback: { correctCount: 0, totalCount: 3 } });
  });

  it("treats a malformed answer as no assignments instead of throwing", () => {
    const result = gradePyramidBuilder(activity, { wrongField: [] });
    expect(result.score).toBe(0);
  });
});
