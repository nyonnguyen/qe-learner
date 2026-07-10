import { z } from "zod";

import type { EpPartitionActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type EpPartitionActivity = z.infer<typeof EpPartitionActivitySchema>;

export const EpPartitionAnswerSchema = z.object({
  assignments: z.array(z.object({ valueId: z.string(), partitionId: z.string() })),
});
export type EpPartitionAnswer = z.infer<typeof EpPartitionAnswerSchema>;

/**
 * `ep-partition` grader (docs/DESIGN.md §13.2): % of `values[]` assigned to
 * their declared correct `partitionId`. A value missing from `assignments`
 * (never assigned) is simply never counted as correct.
 */
export function gradeEpPartition(activity: EpPartitionActivity, answer: unknown): GradeResult {
  const parsed = EpPartitionAnswerSchema.safeParse(answer);
  const assignments = parsed.success ? parsed.data.assignments : [];
  const totalCount = activity.values.length;

  const partitionIdByValueId = new Map(assignments.map((a) => [a.valueId, a.partitionId]));
  let correctCount = 0;
  for (const value of activity.values) {
    if (partitionIdByValueId.get(value.id) === value.partitionId) correctCount++;
  }

  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = score >= activity.grading.passingScore;

  return { score, passed, feedback: { correctCount, totalCount } };
}
