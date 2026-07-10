import { describe, expect, it } from "vitest";

import type { QuizMatchActivity } from "../quiz-match";
import { gradeQuizMatch } from "../quiz-match";

const activity: QuizMatchActivity = {
  id: "a1",
  type: "quiz-match",
  title: "[fixture] Match",
  xp: 30,
  prompt: "[fixture] Match each principle to its definition.",
  grading: { mode: "rule", passingScore: 70 },
  pairs: [
    { id: "p1", left: "Left 1", right: "Right 1" },
    { id: "p2", left: "Left 2", right: "Right 2" },
    { id: "p3", left: "Left 3", right: "Right 3" },
  ],
};

describe("gradeQuizMatch", () => {
  it("scores 100/passed=true when every pair is matched correctly", () => {
    const result = gradeQuizMatch(activity, {
      matches: [
        { leftId: "p1", rightId: "p1" },
        { leftId: "p2", rightId: "p2" },
        { leftId: "p3", rightId: "p3" },
      ],
    });
    expect(result).toEqual({ score: 100, passed: true, feedback: { correctCount: 3, totalCount: 3 } });
  });

  it("scores 0 when every pair is matched wrong (boundary: fully wrong)", () => {
    const result = gradeQuizMatch(activity, {
      matches: [
        { leftId: "p1", rightId: "p2" },
        { leftId: "p2", rightId: "p3" },
        { leftId: "p3", rightId: "p1" },
      ],
    });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("gives partial credit for a mix of correct/wrong matches", () => {
    const result = gradeQuizMatch(activity, {
      matches: [
        { leftId: "p1", rightId: "p1" },
        { leftId: "p2", rightId: "p3" },
        { leftId: "p3", rightId: "p3" },
      ],
    });
    expect(result.score).toBe(Math.round((2 / 3) * 100));
    expect(result.passed).toBe(false); // 67 < 70
  });

  it("scores 0 with an empty matches array (boundary: nothing matched)", () => {
    const result = gradeQuizMatch(activity, { matches: [] });
    expect(result).toEqual({ score: 0, passed: false, feedback: { correctCount: 0, totalCount: 3 } });
  });

  it("last occurrence wins when the same leftId is matched more than once", () => {
    const result = gradeQuizMatch(activity, {
      matches: [
        { leftId: "p1", rightId: "p2" }, // wrong, superseded below
        { leftId: "p1", rightId: "p1" }, // correct, wins
        { leftId: "p2", rightId: "p2" },
        { leftId: "p3", rightId: "p3" },
      ],
    });
    expect(result.score).toBe(100);
  });

  it("treats a malformed answer as no matches instead of throwing", () => {
    const result = gradeQuizMatch(activity, { notMatches: [] });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });
});
