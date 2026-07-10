import { z } from "zod";

import type { StateDiagramActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type StateDiagramActivity = z.infer<typeof StateDiagramActivitySchema>;

export const StateDiagramAnswerSchema = z.object({
  transitions: z.array(z.object({ from: z.string(), to: z.string() })),
});
export type StateDiagramAnswer = z.infer<typeof StateDiagramAnswerSchema>;

function transitionKey(from: string, to: string): string {
  return `${from}->${to}`;
}

/**
 * `state-diagram` grader (docs/DESIGN.md §18.2): unlike other P1a/P1b graders,
 * this is a "build the correct set from scratch" exercise, not "classify
 * given candidates" — there's no fixed candidate pool to bound guessing. To
 * stop the "add every possible pair" strategy, extra (wrong) submissions
 * subtract from the score instead of just being ignored.
 */
export function gradeStateDiagram(activity: StateDiagramActivity, answer: unknown): GradeResult {
  const parsed = StateDiagramAnswerSchema.safeParse(answer);
  const submitted = parsed.success ? parsed.data.transitions : [];
  const totalCount = activity.correctTransitions.length;

  const correctKeys = new Set(activity.correctTransitions.map((t) => transitionKey(t.from, t.to)));
  const submittedKeys = new Set(submitted.map((t) => transitionKey(t.from, t.to)));

  let matched = 0;
  let extra = 0;
  for (const key of submittedKeys) {
    if (correctKeys.has(key)) matched++;
    else extra++;
  }

  const score = totalCount > 0 ? Math.max(0, Math.round(((matched - extra) / totalCount) * 100)) : 0;
  const passed = score >= activity.grading.passingScore;

  return { score, passed, feedback: { matched, extra, totalCount } };
}
