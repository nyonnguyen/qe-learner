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

const unimplementedActivity: Activity = {
  id: "rp1",
  type: "roleplay-ai",
  title: "[fixture] Roleplay",
  xp: 30,
  prompt: "[fixture] prompt",
  grading: { mode: "rule", passingScore: 70 },
  persona: "[fixture] persona",
  scenario: "[fixture] scenario",
  goals: ["[fixture] goal"],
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

  it("throws (does not silently mis-grade) for an activity type with no grader yet (roleplay-ai, Phase 4)", () => {
    expect(() => gradeActivity(unimplementedActivity, {})).toThrow(/no grader implemented/);
  });
});
