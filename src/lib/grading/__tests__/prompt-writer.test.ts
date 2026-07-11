import { describe, expect, it } from "vitest";

import type { PromptWriterActivity } from "../prompt-writer";
import { gradePromptWriter } from "../prompt-writer";

const activity: PromptWriterActivity = {
  id: "a1",
  type: "prompt-writer",
  title: "[fixture] Write a prompt",
  xp: 30,
  prompt: "[fixture] Fill in the 5-part prompt template.",
  grading: { mode: "rule", passingScore: 70 },
  template: ["Role", "Context", "Task", "Format", "Constraints"],
};

describe("gradePromptWriter", () => {
  it("scores 100/passed=true when every field has a non-trivial answer", () => {
    const result = gradePromptWriter(activity, {
      values: [
        "You are a senior QA analyst",
        "Login spec: email+password, locks after 5 failed attempts",
        "Produce test cases covering boundaries and negatives",
        "Markdown table with ID/Type/Steps/Expected columns",
        "Do not assert behavior not stated in the spec",
      ],
    });
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
  });

  it("scores 0 when every field is empty (boundary: nothing written)", () => {
    const result = gradePromptWriter(activity, { values: ["", "", "", "", ""] });
    expect(result).toEqual({
      score: 0,
      passed: false,
      feedback: { correctCount: 0, totalCount: 5, gradingNote: "structural-completeness-only" },
    });
  });

  it("gives partial credit for a mix of filled/empty fields", () => {
    const result = gradePromptWriter(activity, {
      values: ["You are a senior QA analyst", "", "", "", ""],
    });
    expect(result.score).toBe(Math.round((1 / 5) * 100));
  });

  it("does not count a too-short (trivial) answer as filled", () => {
    const result = gradePromptWriter(activity, { values: ["ok", "no", "meh", "x", "y"] });
    expect(result.score).toBe(0);
  });

  it("treats a malformed answer as all-empty instead of throwing", () => {
    const result = gradePromptWriter(activity, { wrongField: [] });
    expect(result.score).toBe(0);
  });
});
