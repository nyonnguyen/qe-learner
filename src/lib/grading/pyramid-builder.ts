import { z } from "zod";

import type { PyramidBuilderActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type PyramidBuilderActivity = z.infer<typeof PyramidBuilderActivitySchema>;

export const PyramidBuilderAnswerSchema = z.object({
  assignments: z.array(z.object({ itemId: z.string(), tierId: z.string() })),
});
export type PyramidBuilderAnswer = z.infer<typeof PyramidBuilderAnswerSchema>;

/**
 * `pyramid-builder` grader (docs/DESIGN.md §16.1): % of `items[]` assigned to
 * their declared correct `correctTierId`. An item missing from `assignments`
 * (never assigned) is simply never counted as correct. Mirrors `ep-partition`.
 */
export function gradePyramidBuilder(activity: PyramidBuilderActivity, answer: unknown): GradeResult {
  const parsed = PyramidBuilderAnswerSchema.safeParse(answer);
  const assignments = parsed.success ? parsed.data.assignments : [];
  const totalCount = activity.items.length;

  const tierIdByItemId = new Map(assignments.map((a) => [a.itemId, a.tierId]));
  let correctCount = 0;
  for (const item of activity.items) {
    if (tierIdByItemId.get(item.id) === item.correctTierId) correctCount++;
  }

  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = score >= activity.grading.passingScore;

  return { score, passed, feedback: { correctCount, totalCount } };
}
