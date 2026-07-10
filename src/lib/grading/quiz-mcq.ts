import { z } from "zod";

import type { QuizMcqActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type QuizMcqActivity = z.infer<typeof QuizMcqActivitySchema>;

export const QuizMcqAnswerSchema = z.object({
  selectedOptionIds: z.array(z.string()),
});
export type QuizMcqAnswer = z.infer<typeof QuizMcqAnswerSchema>;

/**
 * `quiz-mcq` grader (docs/DESIGN.md §13.2): exact-set match against
 * `options[].correct === true` — full credit (100) only when the selected
 * set is EXACTLY the correct set (no missing, no extra); any mismatch scores
 * 0. Malformed/missing `answer` is treated as an empty selection (score 0),
 * never throws.
 */
export function gradeQuizMcq(activity: QuizMcqActivity, answer: unknown): GradeResult {
  const parsed = QuizMcqAnswerSchema.safeParse(answer);
  const selectedOptionIds = parsed.success ? parsed.data.selectedOptionIds : [];

  const correctOptionIds = activity.options.filter((o) => o.correct).map((o) => o.id);
  const selectedSet = new Set(selectedOptionIds);
  const correctSet = new Set(correctOptionIds);
  const isExactMatch =
    selectedSet.size === correctSet.size && [...selectedSet].every((id) => correctSet.has(id));

  const score = isExactMatch ? 100 : 0;
  const passed = score >= activity.grading.passingScore;

  return {
    score,
    passed,
    feedback: {
      correctOptionIds,
      selectedOptionIds,
      explanations: activity.options
        .filter((o) => o.explanation !== undefined)
        .map((o) => ({ optionId: o.id, explanation: o.explanation })),
    },
  };
}
