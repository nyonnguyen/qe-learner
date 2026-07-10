import { z } from "zod";

import type { QuizMatchActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type QuizMatchActivity = z.infer<typeof QuizMatchActivitySchema>;

export const QuizMatchAnswerSchema = z.object({
  matches: z.array(z.object({ leftId: z.string(), rightId: z.string() })),
});
export type QuizMatchAnswer = z.infer<typeof QuizMatchAnswerSchema>;

/**
 * `quiz-match` grader (docs/DESIGN.md §13.2): each `pairs[]` entry's `id`
 * doubles as both the "left" item's identity and the identity of its own
 * correct "right" counterpart — a match is correct when `leftId === rightId`
 * for the same originating pair. Score = % of pairs matched correctly out of
 * `pairs.length`. If the same `leftId` appears more than once in `matches`,
 * the LAST occurrence wins (matches a `<select>`-per-left-item UI, where only
 * one selection can be active at a time).
 */
export function gradeQuizMatch(activity: QuizMatchActivity, answer: unknown): GradeResult {
  const parsed = QuizMatchAnswerSchema.safeParse(answer);
  const matches = parsed.success ? parsed.data.matches : [];
  const totalCount = activity.pairs.length;

  const rightIdByLeftId = new Map(matches.map((m) => [m.leftId, m.rightId]));
  let correctCount = 0;
  for (const pair of activity.pairs) {
    if (rightIdByLeftId.get(pair.id) === pair.id) correctCount++;
  }

  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = score >= activity.grading.passingScore;

  return { score, passed, feedback: { correctCount, totalCount } };
}
