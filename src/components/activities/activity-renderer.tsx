"use client";

import type { Activity } from "@/schemas/content";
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

export interface ActivityRendererProps {
  activity: Activity;
  onSubmit: (answer: unknown) => void;
}

/**
 * Registry dispatch by `activity.type` — mirrors `gradeActivity`
 * (src/lib/grading/index.ts) and the `ActivitySchema` discriminated union
 * (src/schemas/content.ts). Adding a new activity type = add 1 entry here +
 * 1 component + 1 grader.
 */
export function ActivityRenderer({ activity, onSubmit }: ActivityRendererProps) {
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
    default:
      // Only `roleplay-ai` has no component yet (Phase 4 — needs the AI
      // abstraction layer for a live conversation, not a one-shot answer).
      // Render a visible placeholder instead of crashing, so malformed/
      // future content fails loudly but gracefully in the UI.
      return (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          Loại hoạt động &quot;{activity.type}&quot; chưa được hỗ trợ (Phase 4).
        </div>
      );
  }
}
