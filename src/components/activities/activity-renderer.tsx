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
    default:
      // P1b types (decision-table, state-diagram, ...) have no component yet
      // (Phase 3/4 scope, docs/PLAN.md) — render a visible placeholder
      // instead of crashing, so malformed/future content fails loudly but
      // gracefully in the UI.
      return (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          Loại hoạt động &quot;{activity.type}&quot; chưa được hỗ trợ (P1b/Phase sau).
        </div>
      );
  }
}
