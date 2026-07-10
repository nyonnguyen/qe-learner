import { z } from "zod";

import type { OrderDndActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type OrderDndActivity = z.infer<typeof OrderDndActivitySchema>;

export const OrderDndAnswerSchema = z.object({
  orderedIds: z.array(z.string()),
});
export type OrderDndAnswer = z.infer<typeof OrderDndAnswerSchema>;

/**
 * `order-dnd` grader (docs/DESIGN.md §13.2): % of positions where
 * `orderedIds[i] === items[i].id` (the declared order in content IS the
 * correct order — documented in `OrderDndActivitySchema`'s comment). A
 * shorter/longer `orderedIds` than `items` just yields `undefined` at the
 * missing/extra positions, which never matches — no special-casing needed.
 */
export function gradeOrderDnd(activity: OrderDndActivity, answer: unknown): GradeResult {
  const parsed = OrderDndAnswerSchema.safeParse(answer);
  const orderedIds = parsed.success ? parsed.data.orderedIds : [];
  const totalCount = activity.items.length;

  let correctCount = 0;
  for (let i = 0; i < totalCount; i++) {
    if (orderedIds[i] === activity.items[i].id) correctCount++;
  }

  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = score >= activity.grading.passingScore;

  return { score, passed, feedback: { correctCount, totalCount } };
}
