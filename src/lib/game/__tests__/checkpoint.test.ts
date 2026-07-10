import { describe, expect, it } from "vitest";

import type { CheckpointQuiz } from "@/schemas/content";
import { gradeCheckpointQuiz } from "../checkpoint";

const quiz: CheckpointQuiz = {
  id: "cp-1",
  title: "[fixture] Checkpoint",
  passingScore: 70,
  questions: [
    {
      id: "q1",
      text: "Question 1",
      options: [
        { id: "q1-correct", text: "Right", correct: true },
        { id: "q1-wrong", text: "Wrong", correct: false },
      ],
    },
    {
      id: "q2",
      text: "Question 2",
      options: [
        { id: "q2-correct", text: "Right", correct: true },
        { id: "q2-wrong", text: "Wrong", correct: false },
      ],
    },
    {
      id: "q3",
      text: "Question 3",
      options: [
        { id: "q3-correct", text: "Right", correct: true },
        { id: "q3-wrong", text: "Wrong", correct: false },
      ],
    },
  ],
};

describe("gradeCheckpointQuiz", () => {
  it("scores 100/passed=true when every question is answered correctly", () => {
    const result = gradeCheckpointQuiz(quiz, { q1: "q1-correct", q2: "q2-correct", q3: "q3-correct" });
    expect(result).toEqual({ score: 100, passed: true, correctCount: 3, totalCount: 3 });
  });

  it("scores 0 when every question is answered wrong (boundary: fully wrong)", () => {
    const result = gradeCheckpointQuiz(quiz, { q1: "q1-wrong", q2: "q2-wrong", q3: "q3-wrong" });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("passes at exactly the passingScore boundary (2/3 = 67% < 70, fails)", () => {
    const result = gradeCheckpointQuiz(quiz, { q1: "q1-correct", q2: "q2-correct", q3: "q3-wrong" });
    expect(result.score).toBe(67);
    expect(result.passed).toBe(false);
  });

  it("treats a missing/unanswered question as wrong, not as a crash", () => {
    const result = gradeCheckpointQuiz(quiz, { q1: "q1-correct" });
    expect(result).toEqual({ score: 33, passed: false, correctCount: 1, totalCount: 3 });
  });

  it("treats an unknown optionId as wrong instead of throwing", () => {
    const result = gradeCheckpointQuiz(quiz, { q1: "not-a-real-option", q2: "q2-correct", q3: "q3-correct" });
    expect(result.correctCount).toBe(2);
  });
});
