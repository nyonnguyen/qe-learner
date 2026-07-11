"use client";

import type { ClientSafeActivity } from "@/schemas/content";
import { ReadingActivity } from "./reading";
import { QuizMcqActivity } from "./quiz-mcq";
import { FlashcardActivity } from "./flashcard";
import { QuizMatchActivity } from "./quiz-match";
import { OrderDndActivity } from "./order-dnd";
import { EpPartitionActivity } from "./ep-partition";
import { BvaBoundaryActivity } from "./bva-boundary";
import { PyramidBuilderActivity } from "./pyramid-builder";
import { CaseStudyActivity } from "./case-study";
import { DecisionTableActivity } from "./decision-table";
import { StateDiagramActivity } from "./state-diagram";
import { TestcaseWriterActivity } from "./testcase-writer";
import { BugReportActivity } from "./bug-report";
import { RoleplayAiActivity } from "./roleplay-ai";
import { PromptWriterActivity } from "./prompt-writer";
import { CodeSandboxActivity } from "./code-sandbox";

export interface ActivityRendererProps {
  activity: ClientSafeActivity;
  /** Only consumed by `roleplay-ai` (needs it to call `/api/roleplay/chat`,
   * docs/DESIGN.md §22.2) — every other activity type ignores it. */
  moduleId: string;
  onSubmit: (answer: unknown) => void;
}

/**
 * Registry dispatch by `activity.type` — mirrors `gradeActivity`
 * (src/lib/grading/index.ts) and the `ActivitySchema` discriminated union
 * (src/schemas/content.ts). Adding a new activity type = add 1 entry here +
 * 1 component + 1 grader.
 */
export function ActivityRenderer({ activity, moduleId, onSubmit }: ActivityRendererProps) {
  switch (activity.type) {
    case "reading":
      return <ReadingActivity activity={activity} onSubmit={onSubmit} />;
    case "quiz-mcq":
      return <QuizMcqActivity activity={activity} onSubmit={onSubmit} />;
    case "flashcard":
      return <FlashcardActivity activity={activity} onSubmit={onSubmit} />;
    case "quiz-match":
      return <QuizMatchActivity activity={activity} onSubmit={onSubmit} />;
    case "order-dnd":
      return <OrderDndActivity activity={activity} onSubmit={onSubmit} />;
    case "ep-partition":
      return <EpPartitionActivity activity={activity} onSubmit={onSubmit} />;
    case "bva-boundary":
      return <BvaBoundaryActivity activity={activity} onSubmit={onSubmit} />;
    case "pyramid-builder":
      return <PyramidBuilderActivity activity={activity} onSubmit={onSubmit} />;
    case "case-study":
      return <CaseStudyActivity activity={activity} onSubmit={onSubmit} />;
    case "decision-table":
      return <DecisionTableActivity activity={activity} onSubmit={onSubmit} />;
    case "state-diagram":
      return <StateDiagramActivity activity={activity} onSubmit={onSubmit} />;
    case "testcase-writer":
      return <TestcaseWriterActivity activity={activity} onSubmit={onSubmit} />;
    case "bug-report":
      return <BugReportActivity activity={activity} onSubmit={onSubmit} />;
    case "roleplay-ai":
      return <RoleplayAiActivity activity={activity} moduleId={moduleId} onSubmit={onSubmit} />;
    case "prompt-writer":
      return <PromptWriterActivity activity={activity} onSubmit={onSubmit} />;
    case "code-sandbox":
      return <CodeSandboxActivity activity={activity} moduleId={moduleId} onSubmit={onSubmit} />;
    default: {
      // Every real activity type is handled above — this only renders for a
      // type outside the known union (malformed/future content), instead of
      // crashing. `activity` is typed `never` here (exhaustive switch), so
      // read `.type` through an `unknown` cast purely for the display string.
      const unknownType = (activity as unknown as { type: string }).type;
      return (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          Loại hoạt động &quot;{unknownType}&quot; chưa được hỗ trợ (Phase 4).
        </div>
      );
    }
  }
}
