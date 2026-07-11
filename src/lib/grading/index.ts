import type { ClientSafeActivity } from "@/schemas/content";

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
import { gradeRoleplayAi } from "./roleplay-ai";
import { gradePromptWriter } from "./prompt-writer";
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
export * from "./roleplay-ai";
export * from "./prompt-writer";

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
// Every activity type now has a grader — the union is fully covered.
// `roleplay-ai` (docs/DESIGN.md §22.1) is deliberately PURE/synchronous like
// every other type here: grading it is a completion check (conversation
// ended + >=1 message), not a content-quality judgment, so it needs no AI
// call — only the CHAT itself (`POST /api/roleplay/chat`) needs one. Adding a
// new activity type = add 1 entry to the union (schema) + 1 grader file + 1
// case here + 1 component + registry entry in ActivityRenderer.
//
// `code-sandbox` (docs/DESIGN.md §27.4/§27.7) is the one exception to "every
// activity type has a (real) grader here": it is graded EXCLUSIVELY via
// `POST /api/sandbox/run-code-test` (server-only — needs the server-only
// `subjectCorrectImpl`/`subjectBuggyImpl`, which never even reach this
// function's `activity` argument since callers are typed against
// `ClientSafeActivity`). `ModulePlayerClient.gradeCurrentActivity()` branches
// away to that route BEFORE ever calling `gradeActivity` for
// `grading.mode === "sandbox-exec"` (mirrors the `rubric-ai` branch) — this
// case only exists so the switch stays exhaustive over `ClientSafeActivity`;
// reaching it at runtime is a caller bug, not a valid grading path.
// ---------------------------------------------------------------------------
export function gradeActivity(activity: ClientSafeActivity, answer: unknown): GradeResult {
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
      return gradeRoleplayAi(activity, answer);
    case "prompt-writer":
      return gradePromptWriter(activity, answer);
    case "code-sandbox":
      throw new Error(
        "gradeActivity: 'code-sandbox' must be graded via POST /api/sandbox/run-code-test (server-only, needs Docker + server-only subject implementations) — it must never reach the client-trusted synchronous grader."
      );
    default: {
      const exhaustiveCheck: never = activity;
      throw new Error(`gradeActivity: unhandled activity type ${JSON.stringify(exhaustiveCheck)}`);
    }
  }
}
