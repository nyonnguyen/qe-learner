import { describe, expect, it } from "vitest";

import type { FlashcardActivity } from "../flashcard";
import { gradeFlashcard } from "../flashcard";

const activity: FlashcardActivity = {
  id: "a1",
  type: "flashcard",
  title: "[fixture] Flashcard",
  xp: 20,
  prompt: "[fixture] Flip every card.",
  grading: { mode: "rule", passingScore: 70 },
  cards: [
    { id: "c1", front: "F1", back: "B1" },
    { id: "c2", front: "F2", back: "B2" },
    { id: "c3", front: "F3", back: "B3" },
  ],
};

describe("gradeFlashcard", () => {
  it("passes with score 100 once every card has been viewed", () => {
    const result = gradeFlashcard(activity, { viewedCardIds: ["c1", "c2", "c3"] });
    expect(result).toEqual({ score: 100, passed: true, feedback: { viewedCount: 3, totalCount: 3 } });
  });

  it("does not pass when only some cards have been viewed (partial)", () => {
    const result = gradeFlashcard(activity, { viewedCardIds: ["c1"] });
    expect(result.passed).toBe(false);
    expect(result.score).toBe(Math.round((1 / 3) * 100));
  });

  it("does not pass with an empty viewed list (boundary: nothing viewed)", () => {
    const result = gradeFlashcard(activity, { viewedCardIds: [] });
    expect(result).toEqual({ score: 0, passed: false, feedback: { viewedCount: 0, totalCount: 3 } });
  });

  it("ignores duplicate ids in viewedCardIds (still counts each card once)", () => {
    const result = gradeFlashcard(activity, { viewedCardIds: ["c1", "c1", "c2", "c2", "c3"] });
    expect(result.passed).toBe(true);
    expect(result.score).toBe(100);
  });

  it("ignores unknown ids that don't match any card", () => {
    const result = gradeFlashcard(activity, { viewedCardIds: ["c1", "c2", "c3", "does-not-exist"] });
    expect(result.passed).toBe(true);
    expect(result.score).toBe(100);
  });

  it("treats a malformed answer as nothing viewed instead of throwing", () => {
    const result = gradeFlashcard(activity, { wrongField: [] });
    expect(result.passed).toBe(false);
    expect(result.score).toBe(0);
  });

  it("boundary: a single-card flashcard passes once that one card is viewed", () => {
    const single: FlashcardActivity = { ...activity, cards: [{ id: "only", front: "F", back: "B" }] };
    expect(gradeFlashcard(single, { viewedCardIds: ["only"] }).passed).toBe(true);
    expect(gradeFlashcard(single, { viewedCardIds: [] }).passed).toBe(false);
  });
});
