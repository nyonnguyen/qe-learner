"use client";

import { useState } from "react";
import type { z } from "zod";

import type { BugReportActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type BugReportActivityData = z.infer<typeof BugReportActivitySchema>;

export interface BugReportActivityProps {
  activity: BugReportActivityData;
  onSubmit: (answer: unknown) => void;
}

/**
 * `bug-report` — one labeled `<textarea>` per `requiredFields[]` entry
 * (docs/DESIGN.md §18.3 — grading is a TEMPORARY structural-completeness
 * check, not real quality grading; see `src/lib/grading/bug-report.ts`).
 */
export function BugReportActivity({ activity, onSubmit }: BugReportActivityProps) {
  const [values, setValues] = useState<string[]>(() => activity.requiredFields.map(() => ""));

  function setValue(index: number, value: string) {
    setValues((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }

  function submit() {
    onSubmit({ values });
  }

  const allFilled = values.every((v) => v.trim().length > 0);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <div className="flex flex-col gap-3">
        {activity.requiredFields.map((fieldLabel, index) => (
          <label key={fieldLabel} className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{fieldLabel}</span>
            <textarea
              value={values[index]}
              onChange={(e) => setValue(index, e.target.value)}
              rows={3}
              className="rounded-lg border border-hairline bg-board-raised p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
            />
          </label>
        ))}
      </div>
      <Button type="button" disabled={!allFilled} onClick={submit} className="self-start">
        Nộp bài
      </Button>
    </div>
  );
}
