import { describe, expect, it } from "vitest";

import type { ReadingActivity } from "../reading";
import { gradeReading } from "../reading";

const activity: ReadingActivity = {
  id: "a1",
  type: "reading",
  title: "[fixture] Reading",
  xp: 20,
  prompt: "Đọc và tiếp tục",
  grading: { mode: "rule", passingScore: 70 },
  body: { source: "inline", value: "[fixture] body" },
};

describe("gradeReading", () => {
  it("always scores 100 and passes when acknowledged", () => {
    expect(gradeReading(activity, { acknowledged: true })).toEqual({
      score: 100,
      passed: true,
      feedback: { acknowledged: true },
    });
  });

  it("still scores 100/passed=true even with a malformed/empty answer (no wrong answer for reading)", () => {
    expect(gradeReading(activity, {})).toEqual({
      score: 100,
      passed: true,
      feedback: { acknowledged: true },
    });
  });

  it("still scores 100/passed=true with a completely unrelated answer shape (defensive)", () => {
    expect(gradeReading(activity, { acknowledged: false, garbage: 42 })).toEqual({
      score: 100,
      passed: true,
      feedback: { acknowledged: true },
    });
  });

  it("still scores 100/passed=true with undefined answer", () => {
    expect(gradeReading(activity, undefined)).toEqual({
      score: 100,
      passed: true,
      feedback: { acknowledged: true },
    });
  });
});
