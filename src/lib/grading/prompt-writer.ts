import { z } from "zod";

import type { PromptWriterActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type PromptWriterActivity = z.infer<typeof PromptWriterActivitySchema>;

export const PromptWriterAnswerSchema = z.object({
  values: z.array(z.string()),
});
export type PromptWriterAnswer = z.infer<typeof PromptWriterAnswerSchema>;

const MIN_NON_TRIVIAL_LENGTH = 10;

/**
 * `prompt-writer` grader (docs/DESIGN.md §24) — structural-completeness
 * fallback for when no AI provider is configured, mirrors
 * `gradeTestcaseWriter`/`gradeBugReport` exactly (same "every field >= 10
 * chars" rule). Real quality grading happens via `gradeWithRubricAi`
 * (`POST /api/grade/rubric-ai`) when `grading.mode === "rubric-ai"` and an AI
 * provider is configured — this function is only the fallback.
 */
export function gradePromptWriter(activity: PromptWriterActivity, answer: unknown): GradeResult {
  const parsed = PromptWriterAnswerSchema.safeParse(answer);
  const values = parsed.success ? parsed.data.values : [];
  const totalCount = activity.template.length;

  let correctCount = 0;
  for (let i = 0; i < totalCount; i++) {
    if ((values[i] ?? "").trim().length >= MIN_NON_TRIVIAL_LENGTH) correctCount++;
  }

  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = score >= activity.grading.passingScore;

  return { score, passed, feedback: { correctCount, totalCount, gradingNote: "structural-completeness-only" } };
}
