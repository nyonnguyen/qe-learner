import { describe, expect, it } from "vitest";

import type { TestcaseWriterActivity } from "../testcase-writer";
import { gradeTestcaseWriter } from "../testcase-writer";

const activity: TestcaseWriterActivity = {
  id: "a1",
  type: "testcase-writer",
  title: "[fixture] Write a test case",
  xp: 30,
  prompt: "[fixture] Fill in the template.",
  grading: { mode: "rule", passingScore: 70 },
  template: ["Title", "Steps", "Expected result"],
};

describe("gradeTestcaseWriter", () => {
  it("scores 100/passed=true when every field has a non-trivial answer", () => {
    const result = gradeTestcaseWriter(activity, {
      values: [
        "Login with valid credentials",
        "1. Go to login page 2. Enter valid email/password 3. Click submit",
        "User is redirected to the dashboard",
      ],
    });
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
  });

  it("scores 0 when every field is empty (boundary: nothing written)", () => {
    const result = gradeTestcaseWriter(activity, { values: ["", "", ""] });
    expect(result).toEqual({
      score: 0,
      passed: false,
      feedback: { correctCount: 0, totalCount: 3, gradingNote: "structural-completeness-only" },
    });
  });

  it("gives partial credit for a mix of filled/empty fields", () => {
    const result = gradeTestcaseWriter(activity, { values: ["Login with valid credentials", "", ""] });
    expect(result.score).toBe(Math.round((1 / 3) * 100));
  });

  it("does not count a too-short (trivial) answer as filled", () => {
    const result = gradeTestcaseWriter(activity, { values: ["ok", "no", "meh"] });
    expect(result.score).toBe(0);
  });

  it("treats a malformed answer as all-empty instead of throwing", () => {
    const result = gradeTestcaseWriter(activity, { wrongField: [] });
    expect(result.score).toBe(0);
  });
});
