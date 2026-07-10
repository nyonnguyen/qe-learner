import { describe, expect, it } from "vitest";

import type { QuizMcqActivity } from "../quiz-mcq";
import { gradeQuizMcq } from "../quiz-mcq";

const singleChoice: QuizMcqActivity = {
  id: "a1",
  type: "quiz-mcq",
  title: "[fixture] Quiz",
  xp: 30,
  prompt: "[fixture] Pick the correct answer.",
  grading: { mode: "rule", passingScore: 70 },
  multiple: false,
  options: [
    { id: "correct", text: "Correct", correct: true },
    { id: "wrong", text: "Wrong", correct: false },
  ],
};

const multiChoice: QuizMcqActivity = {
  id: "a2",
  type: "quiz-mcq",
  title: "[fixture] Quiz multi",
  xp: 30,
  prompt: "[fixture] Pick all correct answers.",
  grading: { mode: "rule", passingScore: 70 },
  multiple: true,
  options: [
    { id: "c1", text: "Correct 1", correct: true },
    { id: "c2", text: "Correct 2", correct: true },
    { id: "w1", text: "Wrong 1", correct: false },
  ],
};

describe("gradeQuizMcq", () => {
  it("scores 100/passed=true when the exact correct set is selected (single choice)", () => {
    const result = gradeQuizMcq(singleChoice, { selectedOptionIds: ["correct"] });
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
  });

  it("scores 0/passed=false when the wrong option is selected", () => {
    const result = gradeQuizMcq(singleChoice, { selectedOptionIds: ["wrong"] });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("scores 0 with an empty selection (boundary: nothing selected)", () => {
    const result = gradeQuizMcq(singleChoice, { selectedOptionIds: [] });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("scores 100 only for the exact correct SET on a multi-select question", () => {
    const result = gradeQuizMcq(multiChoice, { selectedOptionIds: ["c1", "c2"] });
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
  });

  it("scores 0 when only PART of the correct set is selected (partial credit is NOT given)", () => {
    const result = gradeQuizMcq(multiChoice, { selectedOptionIds: ["c1"] });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("scores 0 when the correct set PLUS an extra wrong option is selected", () => {
    const result = gradeQuizMcq(multiChoice, { selectedOptionIds: ["c1", "c2", "w1"] });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("treats a malformed answer (wrong shape) as an empty selection instead of throwing", () => {
    const result = gradeQuizMcq(singleChoice, { notTheRightField: true });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("includes correctOptionIds + explanations in feedback for review", () => {
    const withExplanation: QuizMcqActivity = {
      ...singleChoice,
      options: [
        { id: "correct", text: "Correct", correct: true, explanation: "vì đúng" },
        { id: "wrong", text: "Wrong", correct: false },
      ],
    };
    const result = gradeQuizMcq(withExplanation, { selectedOptionIds: ["correct"] });
    expect(result.feedback).toEqual({
      correctOptionIds: ["correct"],
      selectedOptionIds: ["correct"],
      explanations: [{ optionId: "correct", explanation: "vì đúng" }],
    });
  });

  it("respects a non-default passingScore", () => {
    const lenient: QuizMcqActivity = { ...singleChoice, grading: { mode: "rule", passingScore: 0 } };
    const result = gradeQuizMcq(lenient, { selectedOptionIds: ["wrong"] });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(true); // 0 >= 0
  });
});
