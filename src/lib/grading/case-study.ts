import { z } from "zod";

import type { CaseStudyActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type CaseStudyActivity = z.infer<typeof CaseStudyActivitySchema>;

export const CaseStudyAnswerSchema = z.object({
  classifications: z.array(z.object({ issueId: z.string(), markedConflict: z.boolean() })),
});
export type CaseStudyAnswer = z.infer<typeof CaseStudyAnswerSchema>;

/**
 * `case-study` grader (docs/DESIGN.md §16.2): % of `issues[]` classified with
 * the correct `isConflict` flag. This is a classification exercise (mark each
 * statement conflict/not-conflict), NOT a "pick which to report" exercise —
 * an issue missing from `classifications` (never classified) is simply never
 * counted as correct. Mirrors `bva-boundary`.
 */
export function gradeCaseStudy(activity: CaseStudyActivity, answer: unknown): GradeResult {
  const parsed = CaseStudyAnswerSchema.safeParse(answer);
  const classifications = parsed.success ? parsed.data.classifications : [];
  const totalCount = activity.issues.length;

  const markedByIssueId = new Map(classifications.map((c) => [c.issueId, c.markedConflict]));
  let correctCount = 0;
  for (const issue of activity.issues) {
    if (markedByIssueId.get(issue.id) === issue.isConflict) correctCount++;
  }

  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = score >= activity.grading.passingScore;

  return { score, passed, feedback: { correctCount, totalCount } };
}
