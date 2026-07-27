"use client";

import { useState } from "react";
import type { z } from "zod";

import type { ReadingActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/ui/markdown-content";

export type ReadingActivityData = z.infer<typeof ReadingActivitySchema>;

export interface ReadingActivityProps {
  activity: ReadingActivityData;
  onSubmit: (answer: unknown) => void;
}

/**
 * `reading` — micro-lesson (§13.2 DESIGN.md): render the theory body, user
 * ticks "Tôi đã đọc xong" then continues. Grading always scores 100/passed
 * (see `src/lib/grading/reading.ts`) — this component only gates the submit
 * button on the checkbox so the flow feels intentional, it doesn't affect
 * the grade itself.
 */
export function ReadingActivity({ activity, onSubmit }: ReadingActivityProps) {
  const [acknowledged, setAcknowledged] = useState(false);

  const bodyText =
    activity.body.source === "inline" ? activity.body.value : `[Nội dung tệp: ${activity.body.path}]`;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <div className="rounded-xl border border-border bg-card p-4">
        <MarkdownContent text={bodyText} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
          className="size-4 rounded border-border focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        Tôi đã đọc xong nội dung này.
      </label>
      <Button
        type="button"
        disabled={!acknowledged}
        onClick={() => onSubmit({ acknowledged: true })}
        className="self-start"
      >
        Tiếp tục
      </Button>
    </div>
  );
}
