import { z } from "zod";

import type { DecisionTableActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type DecisionTableActivity = z.infer<typeof DecisionTableActivitySchema>;

export const DecisionTableAnswerSchema = z.object({
  ruleActionValues: z.array(z.object({ ruleId: z.string(), actionValues: z.array(z.boolean()) })),
});
export type DecisionTableAnswer = z.infer<typeof DecisionTableAnswerSchema>;

/**
 * `decision-table` grader (docs/DESIGN.md §18.1): conditions are given per
 * rule (read-only); the learner fills in the action values. Graded at the
 * action-CELL level (rule × action index), not per-rule — a rule with 2/3
 * action cells right gets partial credit, not all-or-nothing.
 */
export function gradeDecisionTable(activity: DecisionTableActivity, answer: unknown): GradeResult {
  const parsed = DecisionTableAnswerSchema.safeParse(answer);
  const submitted = parsed.success ? parsed.data.ruleActionValues : [];
  const totalCount = activity.rules.length * activity.actions.length;

  const submittedByRuleId = new Map(submitted.map((r) => [r.ruleId, r.actionValues]));
  let correctCount = 0;
  for (const rule of activity.rules) {
    const values = submittedByRuleId.get(rule.id);
    if (!values) continue;
    for (let i = 0; i < rule.actionValues.length; i++) {
      if (values[i] === rule.actionValues[i]) correctCount++;
    }
  }

  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = score >= activity.grading.passingScore;

  return { score, passed, feedback: { correctCount, totalCount } };
}
