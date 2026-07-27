"use client";

import { History } from "lucide-react";

import type { ClientSafeActivity, MdxRef } from "@/schemas/content";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MarkdownContent } from "@/components/ui/markdown-content";

export interface ActivityReviewDrawerProps {
  /** Full `module.activities` — only the ones BEFORE `index` are shown. */
  activities: ClientSafeActivity[];
  /** Current position in `activities` (docs/DESIGN.md §52.4) — activities at
   * this index or later haven't been passed through yet in this session, so
   * they're excluded from the "already covered" list. */
  index: number;
  /** The module's theory (docs/DESIGN.md §53) — unlike `activities`, always
   * listed regardless of `index`: it's foundational context for the whole
   * module (read once before activity 0), not "stuff already passed
   * through". `theory` is a required schema field, always present. */
  theory: MdxRef;
  /** `module.title`, used to label the theory entry. */
  moduleTitle: string;
}

/** Same inline-`MdxRef` resolution pattern as `ReadingActivity`/`activityPreviewText`. */
function theoryPreviewText(theory: MdxRef): string {
  return theory.source === "inline" ? theory.value : `[Nội dung tệp: ${theory.path}]`;
}

/** Same field the activity itself already displays as the prompt/instruction
 * — for `case-study` also pull in the scenario text (mirrors the exact
 * pattern `CaseStudyActivity` already uses for `MdxRef` inline resolution,
 * `src/components/activities/case-study.tsx`). Read-only reference text, not
 * meant to reproduce the full activity UI. */
function activityPreviewText(activity: ClientSafeActivity): string {
  if (activity.type === "case-study") {
    const scenarioText =
      activity.scenario.source === "inline" ? activity.scenario.value : `[Nội dung tệp: ${activity.scenario.path}]`;
    return `${activity.prompt}\n\n${scenarioText}`;
  }
  return activity.prompt;
}

/**
 * "Xem lại" drawer (docs/DESIGN.md §52.4/§53) — lets the learner re-read the
 * module's theory plus the title + prompt/scenario of every activity they've
 * ALREADY submitted in the current module-player session, without leaving
 * the player or re-rendering the full interactive `ActivityRenderer` for
 * each one (this is read-only reference material, nothing here is
 * submittable). Theory is always listed first, regardless of `index` — it's
 * shown once before activity 0 (`TheoryScreen`), so it must stay reachable
 * even from activity 0 itself (fixes: 1-activity modules like `1.2.4`, whose
 * only activity references the theory, previously never even showed this
 * trigger).
 */
export function ActivityReviewDrawer({ activities, index, theory, moduleTitle }: ActivityReviewDrawerProps) {
  const priorActivities = activities.slice(0, index);

  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="outline" size="sm" />}>
        <History className="size-4" aria-hidden />
        Xem lại
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Đã đi qua trong module này</DialogTitle>
        </DialogHeader>
        <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto">
          <div className="rounded-xl border border-border bg-card p-3">
            <p className="font-medium">Lý thuyết: {moduleTitle}</p>
            <MarkdownContent text={theoryPreviewText(theory)} className="mt-1 text-muted-foreground" />
          </div>
          {priorActivities.map((activity, i) => (
            <div key={activity.id} className="rounded-xl border border-border bg-card p-3">
              <p className="font-medium">
                {i + 1}. {activity.title}
              </p>
              <MarkdownContent text={activityPreviewText(activity)} className="mt-1 text-muted-foreground" />
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
