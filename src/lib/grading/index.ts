import type { Activity } from "@/schemas/content";

import { gradeReading } from "./reading";
import { gradeQuizMcq } from "./quiz-mcq";
import { gradeFlashcard } from "./flashcard";
import { gradeQuizMatch } from "./quiz-match";
import { gradeOrderDnd } from "./order-dnd";
import { gradeEpPartition } from "./ep-partition";
import { gradeBvaBoundary } from "./bva-boundary";
import type { GradeResult } from "./types";

export type { GradeResult } from "./types";
export * from "./reading";
export * from "./quiz-mcq";
export * from "./flashcard";
export * from "./quiz-match";
export * from "./order-dnd";
export * from "./ep-partition";
export * from "./bva-boundary";

// ---------------------------------------------------------------------------
// Auto-grader — rule-based dispatch (docs/DESIGN.md §6.4/§13.1).
//
// `gradeActivity` is a PURE dispatcher: it picks the grader matching
// `activity.type` (mirrors the `ActivitySchema` discriminated union in
// src/schemas/content.ts / the `ActivityRenderer` registry in
// src/components/activities). It is called CLIENT-SIDE by the Module Player
// immediately on submit (for instant feedback); the resulting
// score/passed/feedback are then sent as-is to
// `POST /api/progress/activity-run` — the server does NOT re-grade (§14
// decision log, 2026-07-08: contract kept unchanged, security trade-off
// accepted and confirmed with the user).
//
// P1b types (decision-table, state-diagram, pyramid-builder, case-study,
// testcase-writer, bug-report, roleplay-ai) have no grader yet (Phase 3/4
// scope per docs/PLAN.md) — calling gradeActivity for one of them throws
// rather than silently mis-grading. Adding a new activity type = add 1 entry
// to the union (schema) + 1 grader file + 1 case here + 1 component +
// registry entry in ActivityRenderer.
// ---------------------------------------------------------------------------
export function gradeActivity(activity: Activity, answer: unknown): GradeResult {
  switch (activity.type) {
    case "reading":
      return gradeReading(activity, answer);
    case "quiz-mcq":
      return gradeQuizMcq(activity, answer);
    case "flashcard":
      return gradeFlashcard(activity, answer);
    case "quiz-match":
      return gradeQuizMatch(activity, answer);
    case "order-dnd":
      return gradeOrderDnd(activity, answer);
    case "ep-partition":
      return gradeEpPartition(activity, answer);
    case "bva-boundary":
      return gradeBvaBoundary(activity, answer);
    case "decision-table":
    case "state-diagram":
    case "pyramid-builder":
    case "case-study":
    case "testcase-writer":
    case "bug-report":
    case "roleplay-ai":
      throw new Error(
        `gradeActivity: no grader implemented yet for activity type "${activity.type}" (P1b/Phase 3-4 scope, see docs/PLAN.md)`
      );
    default: {
      const exhaustiveCheck: never = activity;
      throw new Error(`gradeActivity: unhandled activity type ${JSON.stringify(exhaustiveCheck)}`);
    }
  }
}
