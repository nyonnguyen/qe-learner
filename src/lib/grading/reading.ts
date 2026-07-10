import type { z } from "zod";

import type { ReadingActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type ReadingActivity = z.infer<typeof ReadingActivitySchema>;

/**
 * `reading` grader (docs/DESIGN.md §13.2): a micro-lesson has no "wrong
 * answer" — the UI only calls `onSubmit` once the user acknowledges having
 * read it (checkbox/button "Đã đọc xong"), so submitting AT ALL always
 * counts as a completed pass. `answer` is accepted but intentionally not
 * validated/branched on, matching the spec's unconditional "Luôn score=100,
 * passed=true".
 */
// Params kept named (not positional-only) for signature symmetry with every
// other grader in this folder, even though `reading` never actually
// branches on either argument.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function gradeReading(activity: ReadingActivity, answer: unknown): GradeResult {
  return { score: 100, passed: true, feedback: { acknowledged: true } };
}
