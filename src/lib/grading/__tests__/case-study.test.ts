import { describe, expect, it } from "vitest";

import type { CaseStudyActivity } from "../case-study";
import { gradeCaseStudy } from "../case-study";

const activity: CaseStudyActivity = {
  id: "a1",
  type: "case-study",
  title: "[fixture] Case study",
  xp: 30,
  prompt: "[fixture] Classify each statement as conflicting or not.",
  grading: { mode: "rule", passingScore: 70 },
  scenario: { source: "inline", value: "[fixture] scenario text" },
  issues: [
    { id: "s1", text: "[fixture] statement 1", isConflict: true },
    { id: "s2", text: "[fixture] statement 2", isConflict: false },
    { id: "s3", text: "[fixture] statement 3", isConflict: true },
  ],
};

describe("gradeCaseStudy", () => {
  it("scores 100/passed=true when every issue is classified correctly", () => {
    const result = gradeCaseStudy(activity, {
      classifications: [
        { issueId: "s1", markedConflict: true },
        { issueId: "s2", markedConflict: false },
        { issueId: "s3", markedConflict: true },
      ],
    });
    expect(result).toEqual({ score: 100, passed: true, feedback: { correctCount: 3, totalCount: 3 } });
  });

  it("scores 0 when every issue is classified wrong (boundary: fully wrong)", () => {
    const result = gradeCaseStudy(activity, {
      classifications: [
        { issueId: "s1", markedConflict: false },
        { issueId: "s2", markedConflict: true },
        { issueId: "s3", markedConflict: false },
      ],
    });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("gives partial credit for a mix of correct/wrong classifications", () => {
    const result = gradeCaseStudy(activity, {
      classifications: [
        { issueId: "s1", markedConflict: true },
        { issueId: "s2", markedConflict: true },
        { issueId: "s3", markedConflict: false },
      ],
    });
    expect(result.score).toBe(Math.round((1 / 3) * 100));
  });

  it("scores 0 with an empty classifications array (boundary: nothing classified)", () => {
    const result = gradeCaseStudy(activity, { classifications: [] });
    expect(result).toEqual({ score: 0, passed: false, feedback: { correctCount: 0, totalCount: 3 } });
  });

  it("treats a malformed answer as no classifications instead of throwing", () => {
    const result = gradeCaseStudy(activity, { wrongField: [] });
    expect(result.score).toBe(0);
  });
});
