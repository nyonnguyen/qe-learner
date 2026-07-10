import { z } from "zod";

import type { BvaBoundaryActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type BvaBoundaryActivity = z.infer<typeof BvaBoundaryActivitySchema>;

export const BvaBoundaryAnswerSchema = z.object({
  classifications: z.array(z.object({ pointId: z.string(), markedValid: z.boolean() })),
});
export type BvaBoundaryAnswer = z.infer<typeof BvaBoundaryAnswerSchema>;

/**
 * `bva-boundary` grader (docs/DESIGN.md §13.2): % of `boundaryPoints[]`
 * classified with the correct `valid` flag. This is a classification
 * exercise (mark each boundary value valid/invalid), NOT a "pick which
 * points to test" exercise — a point missing from `classifications` (never
 * classified) is simply never counted as correct.
 */
export function gradeBvaBoundary(activity: BvaBoundaryActivity, answer: unknown): GradeResult {
  const parsed = BvaBoundaryAnswerSchema.safeParse(answer);
  const classifications = parsed.success ? parsed.data.classifications : [];
  const totalCount = activity.boundaryPoints.length;

  const markedByPointId = new Map(classifications.map((c) => [c.pointId, c.markedValid]));
  let correctCount = 0;
  for (const point of activity.boundaryPoints) {
    if (markedByPointId.get(point.id) === point.valid) correctCount++;
  }

  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = score >= activity.grading.passingScore;

  return { score, passed, feedback: { correctCount, totalCount } };
}
