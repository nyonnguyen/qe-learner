import { z } from "zod";

import type { RoleplayAiActivitySchema } from "@/schemas/content";
import type { GradeResult } from "./types";

export type RoleplayAiActivity = z.infer<typeof RoleplayAiActivitySchema>;

export const RoleplayAiAnswerSchema = z.object({
  ended: z.boolean(),
  messageCount: z.number(),
});
export type RoleplayAiAnswer = z.infer<typeof RoleplayAiAnswerSchema>;

/**
 * `roleplay-ai` grader (docs/DESIGN.md §22.1) — a soft-skill practice
 * exercise (communicating with a dev persona), not a knowledge quiz with a
 * "correct answer" to grade. Mirrors `reading`: completion IS the pass
 * condition, not content quality. Deliberately pure/synchronous — unlike
 * `rubric-ai` (§21), grading this activity needs NO AI call, only the chat
 * itself does (a separate concern, `POST /api/roleplay/chat`).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function gradeRoleplayAi(activity: RoleplayAiActivity, answer: unknown): GradeResult {
  const parsed = RoleplayAiAnswerSchema.safeParse(answer);
  const passed = parsed.success && parsed.data.ended === true && parsed.data.messageCount >= 1;
  return {
    score: passed ? 100 : 0,
    passed,
    feedback: { ended: parsed.success ? parsed.data.ended : false, messageCount: parsed.success ? parsed.data.messageCount : 0 },
  };
}
