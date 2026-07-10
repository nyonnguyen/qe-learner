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

const unimplementedP1bActivity: Activity = {
  id: "d1",
  type: "decision-table",
  title: "[fixture] Decision table",
  xp: 30,
  prompt: "[fixture] prompt",
  grading: { mode: "rule", passingScore: 70 },
  conditions: ["c1"],
  actions: ["a1"],
  rules: [{ id: "rule-1", conditionValues: [true], actionValues: [true] }],
};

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

  it("throws (does not silently mis-grade) for a P1b activity type with no grader yet", () => {
    expect(() => gradeActivity(unimplementedP1bActivity, {})).toThrow(/no grader implemented/);
  });
});
