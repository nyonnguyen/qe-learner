import { z } from "zod";

import type { TestcaseWriterActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type TestcaseWriterActivity = z.infer<typeof TestcaseWriterActivitySchema>;

export const TestcaseWriterAnswerSchema = z.object({
  values: z.array(z.string()),
});
export type TestcaseWriterAnswer = z.infer<typeof TestcaseWriterAnswerSchema>;

const MIN_NON_TRIVIAL_LENGTH = 10;

/**
 * `testcase-writer` grader (docs/DESIGN.md §18.3) — TEMPORARY rule-based
 * fallback, NOT real content-quality grading. Checks structural completeness
 * only (every `template[]` field has a non-trivial answer, >= 10 chars after
 * trim) — a learner can pass by writing plausible-length nonsense. Must be
 * replaced by a real rubric-AI grader in Phase 4 (docs/PLAN.md) before this
 * activity type is considered done; this keeps the UI/save flow functional
 * in the meantime rather than leaving it entirely non-gradable.
 */
export function gradeTestcaseWriter(activity: TestcaseWriterActivity, answer: unknown): GradeResult {
  const parsed = TestcaseWriterAnswerSchema.safeParse(answer);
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
