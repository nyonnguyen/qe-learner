import { z } from "zod";

import type { BugReportActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type BugReportActivity = z.infer<typeof BugReportActivitySchema>;

export const BugReportAnswerSchema = z.object({
  values: z.array(z.string()),
});
export type BugReportAnswer = z.infer<typeof BugReportAnswerSchema>;

const MIN_NON_TRIVIAL_LENGTH = 10;

/**
 * `bug-report` grader (docs/DESIGN.md §18.3) — TEMPORARY rule-based fallback,
 * same structural-completeness-only rule as `testcase-writer` (see its
 * comment): every `requiredFields[]` entry needs a non-trivial answer. Must
 * be replaced by a real rubric-AI grader in Phase 4.
 */
export function gradeBugReport(activity: BugReportActivity, answer: unknown): GradeResult {
  const parsed = BugReportAnswerSchema.safeParse(answer);
  const values = parsed.success ? parsed.data.values : [];
  const totalCount = activity.requiredFields.length;

  let correctCount = 0;
  for (let i = 0; i < totalCount; i++) {
    if ((values[i] ?? "").trim().length >= MIN_NON_TRIVIAL_LENGTH) correctCount++;
  }

  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = score >= activity.grading.passingScore;

  return { score, passed, feedback: { correctCount, totalCount, gradingNote: "structural-completeness-only" } };
}
