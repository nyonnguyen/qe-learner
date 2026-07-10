import { z } from "zod";

import type { FlashcardActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type FlashcardActivity = z.infer<typeof FlashcardActivitySchema>;

export const FlashcardAnswerSchema = z.object({
  viewedCardIds: z.array(z.string()),
});
export type FlashcardAnswer = z.infer<typeof FlashcardAnswerSchema>;

/**
 * `flashcard` grader (docs/DESIGN.md §13.2): `passed` is true once every
 * `cards[].id` has been viewed at least once — there is no "wrong" card, just
 * "not yet seen". `score` mirrors `passed` (100/0) rather than being compared
 * against `activity.grading.passingScore` (flashcard is one of the two
 * documented exceptions to the general passingScore rule, alongside
 * `reading`). Duplicate/unknown ids in `viewedCardIds` are ignored (only ids
 * that actually match a card count).
 */
export function gradeFlashcard(activity: FlashcardActivity, answer: unknown): GradeResult {
  const parsed = FlashcardAnswerSchema.safeParse(answer);
  const viewed = new Set(parsed.success ? parsed.data.viewedCardIds : []);

  const totalCount = activity.cards.length;
  const viewedCount = activity.cards.filter((c) => viewed.has(c.id)).length;
  const passed = totalCount > 0 && viewedCount === totalCount;
  const score = passed ? 100 : totalCount > 0 ? Math.round((viewedCount / totalCount) * 100) : 0;

  return { score, passed, feedback: { viewedCount, totalCount } };
}
