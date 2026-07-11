import { describe, expect, it } from "vitest";

import type { Activity } from "@/schemas/content";
import { gradeActivity } from "../index";

const readingActivity: Activity = {
  id: "r1",
  type: "reading",
  title: "[fixture] Reading",
  xp: 20,
  prompt: "[fixture] prompt",
  grading: { mode: "rule", passingScore: 70 },
  body: { source: "inline", value: "[fixture] body" },
};

const quizActivity: Activity = {
  id: "q1",
  type: "quiz-mcq",
  title: "[fixture] Quiz",
  xp: 30,
  prompt: "[fixture] prompt",
  grading: { mode: "rule", passingScore: 70 },
  multiple: false,
  options: [
    { id: "c", text: "Correct", correct: true },
    { id: "w", text: "Wrong", correct: false },
  ],
};

// Every real activity type has a grader now (docs/DESIGN.md §22) — the only
// way to exercise the defensive "unhandled type" branch is a synthetic value
// outside the union (simulating malformed/future content this build doesn't
// know about yet), not a real currently-unimplemented type.
const unknownFutureActivity = {
  id: "future1",
  type: "some-future-activity-type",
  title: "[fixture] Future",
  xp: 30,
  prompt: "[fixture] prompt",
  grading: { mode: "rule", passingScore: 70 },
} as unknown as Activity;

describe("gradeActivity (dispatcher)", () => {
  it("dispatches to the reading grader", () => {
    expect(gradeActivity(readingActivity, { acknowledged: true })).toEqual({
      score: 100,
      passed: true,
      feedback: { acknowledged: true },
    });
  });

  it("dispatches to the quiz-mcq grader", () => {
    const result = gradeActivity(quizActivity, { selectedOptionIds: ["c"] });
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
  });

  it("throws (does not silently mis-grade) for a type outside the known union — malformed/future content", () => {
    expect(() => gradeActivity(unknownFutureActivity, {})).toThrow(/unhandled activity type/);
  });

  it("throws for 'code-sandbox' — it must be graded via POST /api/sandbox/run-code-test, never this local dispatcher (docs/DESIGN.md §27.4)", () => {
    const codeSandboxActivity: Activity = {
      id: "cs1",
      type: "code-sandbox",
      title: "[fixture] Code sandbox",
      xp: 40,
      prompt: "[fixture] prompt",
      grading: { mode: "sandbox-exec", passingScore: 70 },
      language: "javascript",
      starterCode: "assert(true);",
      subjectDescription: "[fixture] mô tả",
      subjectCorrectImpl: "function subjectUnderTest() {}",
      subjectBuggyImpl: "function subjectUnderTest() {}",
    };
    expect(() => gradeActivity(codeSandboxActivity, { code: "assert(true);" })).toThrow(/run-code-test/);
  });
});
