"use client";

import { useState } from "react";
import type { z } from "zod";

import type { TestcaseWriterActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type TestcaseWriterActivityData = z.infer<typeof TestcaseWriterActivitySchema>;

export interface TestcaseWriterActivityProps {
  activity: TestcaseWriterActivityData;
  onSubmit: (answer: unknown) => void;
}

/**
 * `testcase-writer` — one labeled `<textarea>` per `template[]` field
 * (docs/DESIGN.md §18.3 — grading is a TEMPORARY structural-completeness
 * check, not real quality grading; see `src/lib/grading/testcase-writer.ts`).
 */
export function TestcaseWriterActivity({ activity, onSubmit }: TestcaseWriterActivityProps) {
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
