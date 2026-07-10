import { describe, expect, it } from "vitest";

import type { BugReportActivity } from "../bug-report";
import { gradeBugReport } from "../bug-report";

const activity: BugReportActivity = {
  id: "a1",
  type: "bug-report",
  title: "[fixture] Write a bug report",
  xp: 30,
  prompt: "[fixture] Fill in the required fields.",
  grading: { mode: "rule", passingScore: 70 },
  requiredFields: ["Title", "Steps to reproduce", "Expected", "Actual"],
};

describe("gradeBugReport", () => {
  it("scores 100/passed=true when every field has a non-trivial answer", () => {
    const result = gradeBugReport(activity, {
      values: [
        "Checkout button does nothing",
        "1. Add item to cart 2. Go to checkout 3. Click Pay",
        "Order is placed",
        "Nothing happens, no error shown",
      ],
    });
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
  });

  it("scores 0 when every field is empty (boundary: nothing written)", () => {
    const result = gradeBugReport(activity, { values: ["", "", "", ""] });
    expect(result).toEqual({
      score: 0,
      passed: false,
      feedback: { correctCount: 0, totalCount: 4, gradingNote: "structural-completeness-only" },
    });
  });

  it("gives partial credit for a mix of filled/empty fields", () => {
    const result = gradeBugReport(activity, {
      values: ["Checkout button does nothing", "", "", "Nothing happens, no error shown"],
    });
    expect(result.score).toBe(Math.round((2 / 4) * 100));
  });

  it("treats a malformed answer as all-empty instead of throwing", () => {
    const result = gradeBugReport(activity, { wrongField: [] });
    expect(result.score).toBe(0);
  });
});
