"use client";

import { useState } from "react";
import type { z } from "zod";

import type { PromptWriterActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type PromptWriterActivityData = z.infer<typeof PromptWriterActivitySchema>;

export interface PromptWriterActivityProps {
  activity: PromptWriterActivityData;
  onSubmit: (answer: unknown) => void;
}

/**
 * `prompt-writer` — one labeled `<textarea>` per `template[]` field (docs/
 * DESIGN.md §24). Mirrors `TestcaseWriterActivity` structurally; kept as a
 * separate component (not a shared generic) matching this codebase's
 * existing convention of one file per activity type (`testcase-writer.tsx`/
 * `bug-report.tsx` are likewise near-identical, not consolidated).
 */
export function PromptWriterActivity({ activity, onSubmit }: PromptWriterActivityProps) {
  const [values, setValues] = useState<string[]>(() => activity.template.map(() => ""));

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
        {activity.template.map((fieldLabel, index) => (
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
