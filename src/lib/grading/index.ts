import type { Activity } from "@/schemas/content";

import { gradeReading } from "./reading";
import { gradeQuizMcq } from "./quiz-mcq";
import { gradeFlashcard } from "./flashcard";
import { gradeQuizMatch } from "./quiz-match";
import { gradeOrderDnd } from "./order-dnd";
import { gradeEpPartition } from "./ep-partition";
import { gradeBvaBoundary } from "./bva-boundary";
import { gradePyramidBuilder } from "./pyramid-builder";
import { gradeCaseStudy } from "./case-study";
import { gradeDecisionTable } from "./decision-table";
import { gradeStateDiagram } from "./state-diagram";
import { gradeTestcaseWriter } from "./testcase-writer";
import { gradeBugReport } from "./bug-report";
import type { GradeResult } from "./types";

export type { GradeResult } from "./types";
export * from "./reading";
export * from "./quiz-mcq";
export * from "./flashcard";
export * from "./quiz-match";
export * from "./order-dnd";
export * from "./ep-partition";
export * from "./bva-boundary";
export * from "./pyramid-builder";
export * from "./case-study";
export * from "./decision-table";
export * from "./state-diagram";
export * from "./testcase-writer";
export * from "./bug-report";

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
// `decision-table`/`state-diagram` (docs/DESIGN.md §18.1/§18.2) and
// `testcase-writer`/`bug-report` (§18.3, TEMPORARY rule-based fallback —
// structural-completeness only, real rubric-AI grading is Phase 4 scope) all
// have graders now. Only `roleplay-ai` remains unimplemented (Phase 4 — needs
// the AI abstraction layer, this is a live AI conversation, not a one-shot
// answer). `pyramid-builder`/`case-study` were promoted early (docs/DESIGN.md
// §16, 2026-07-10 — needed for Level 1.1 content). Adding a new activity type
// = add 1 entry to the union (schema) + 1 grader file + 1 case here + 1
// component + registry entry in ActivityRenderer.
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
    case "pyramid-builder":
      return gradePyramidBuilder(activity, answer);
    case "case-study":
      return gradeCaseStudy(activity, answer);
    case "decision-table":
      return gradeDecisionTable(activity, answer);
    case "state-diagram":
      return gradeStateDiagram(activity, answer);
    case "testcase-writer":
      return gradeTestcaseWriter(activity, answer);
    case "bug-report":
      return gradeBugReport(activity, answer);
    case "roleplay-ai":
      throw new Error(
        `gradeActivity: no grader implemented yet for activity type "${activity.type}" (Phase 4 scope — needs AI abstraction layer, see docs/PLAN.md)`
      );
    default: {
      const exhaustiveCheck: never = activity;
      throw new Error(`gradeActivity: unhandled activity type ${JSON.stringify(exhaustiveCheck)}`);
    }
  }
}
