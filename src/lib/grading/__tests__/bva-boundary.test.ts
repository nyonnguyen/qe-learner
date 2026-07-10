import { describe, expect, it } from "vitest";

import type { BvaBoundaryActivity } from "../bva-boundary";
import { gradeBvaBoundary } from "../bva-boundary";

const activity: BvaBoundaryActivity = {
  id: "a1",
  type: "bva-boundary",
  title: "[fixture] BVA",
  xp: 30,
  prompt: "[fixture] Classify each boundary value.",
  grading: { mode: "rule", passingScore: 70 },
  fieldLabel: "[fixture] Age",
  min: 18,
  max: 60,
  boundaryPoints: [
    { id: "min-1", label: "min-1", value: 17, valid: false },
    { id: "min", label: "min", value: 18, valid: true },
    { id: "max", label: "max", value: 60, valid: true },
    { id: "max+1", label: "max+1", value: 61, valid: false },
  ],
};

describe("gradeBvaBoundary", () => {
  it("scores 100/passed=true when every point is classified correctly", () => {
    const result = gradeBvaBoundary(activity, {
      classifications: [
        { pointId: "min-1", markedValid: false },
        { pointId: "min", markedValid: true },
        { pointId: "max", markedValid: true },
        { pointId: "max+1", markedValid: false },
      ],
    });
    expect(result).toEqual({ score: 100, passed: true, feedback: { correctCount: 4, totalCount: 4 } });
  });

  it("scores 0 when every point is classified wrong (boundary: fully wrong)", () => {
    const result = gradeBvaBoundary(activity, {
      classifications: [
        { pointId: "min-1", markedValid: true },
        { pointId: "min", markedValid: false },
        { pointId: "max", markedValid: false },
        { pointId: "max+1", markedValid: true },
      ],
    });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("gives partial credit for a mix of correct/wrong classifications", () => {
    const result = gradeBvaBoundary(activity, {
      classifications: [
        { pointId: "min-1", markedValid: false },
        { pointId: "min", markedValid: true },
        { pointId: "max", markedValid: false },
        { pointId: "max+1", markedValid: true },
      ],
    });
    expect(result.score).toBe(Math.round((2 / 4) * 100));
    expect(result.passed).toBe(false);
  });

  it("scores 0 with an empty classifications array (boundary: nothing classified)", () => {
    const result = gradeBvaBoundary(activity, { classifications: [] });
    expect(result).toEqual({ score: 0, passed: false, feedback: { correctCount: 0, totalCount: 4 } });
  });

  it("treats a malformed answer as no classifications instead of throwing", () => {
    const result = gradeBvaBoundary(activity, { wrongField: [] });
    expect(result.score).toBe(0);
  });
});
