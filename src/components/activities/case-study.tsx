"use client";

import { useState } from "react";
import type { z } from "zod";

import type { CaseStudyActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type CaseStudyActivityData = z.infer<typeof CaseStudyActivitySchema>;

export interface CaseStudyActivityProps {
  activity: CaseStudyActivityData;
  onSubmit: (answer: unknown) => void;
}

const CLASSIFICATION_OPTIONS = [
  { value: true, label: "Mâu thuẫn" },
  { value: false, label: "Không mâu thuẫn" },
] as const;

/**
 * `case-study` — read the scenario (like `ReadingActivity`'s body), then
 * classify each issue via a native radiogroup (`<fieldset>`/`<legend>`),
 * fully keyboard-operable (no drag/mouse-only path). Mirrors
 * `BvaBoundaryActivity` (docs/DESIGN.md §16.2).
 */
export function CaseStudyActivity({ activity, onSubmit }: CaseStudyActivityProps) {
  const [classifications, setClassifications] = useState<Record<string, boolean>>({});

  const scenarioText =
    activity.scenario.source === "inline" ? activity.scenario.value : `[Nội dung tệp: ${activity.scenario.path}]`;

  function classify(issueId: string, markedConflict: boolean) {
    setClassifications((prev) => ({ ...prev, [issueId]: markedConflict }));
  }

  function submit() {
    onSubmit({
      classifications: activity.issues
        .filter((i) => classifications[i.id] !== undefined)
        .map((i) => ({ issueId: i.id, markedConflict: classifications[i.id] })),
    });
  }

  const allClassified = activity.issues.every((i) => classifications[i.id] !== undefined);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <div className="whitespace-pre-wrap rounded-xl border border-border bg-card p-4 text-sm leading-relaxed">
        {scenarioText}
      </div>
      <div className="flex flex-col gap-3">
        {activity.issues.map((issue) => (
          <fieldset
            key={issue.id}
            className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <legend className="font-medium">{issue.text}</legend>
            <div className="flex gap-4">
              {CLASSIFICATION_OPTIONS.map((opt) => (
                <label key={String(opt.value)} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="radio"
                    name={`case-study-${activity.id}-${issue.id}`}
                    checked={classifications[issue.id] === opt.value}
                    onChange={() => classify(issue.id, opt.value)}
                    className="size-4 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <Button type="button" disabled={!allClassified} onClick={submit} className="self-start">
        Nộp bài
      </Button>
    </div>
  );
}
