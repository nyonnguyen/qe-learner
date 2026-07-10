"use client";

import { useMemo, useState } from "react";
import type { z } from "zod";

import type { QuizMatchActivitySchema } from "@/schemas/content";
import { Button } from "@/components/ui/button";

export type QuizMatchActivityData = z.infer<typeof QuizMatchActivitySchema>;

export interface QuizMatchActivityProps {
  activity: QuizMatchActivityData;
  onSubmit: (answer: unknown) => void;
}

// Simple deterministic string hash (NOT `Math.random` — same reasoning as
// Starfield's fixed-seed stars, docs/lessons: avoid non-deterministic
// render output for hydration/test stability) used only to reorder the
// right-hand options so they don't line up index-for-index with the left
// column.
function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return hash;
}

/**
 * `quiz-match` — §13.3 REQUIRES a non-drag-only interaction path: each left
 * item gets a `<select>` of every right-side definition (the PRIMARY, fully
 * keyboard-operable interaction). No mouse drag-and-drop is offered here —
 * `<select>` alone already satisfies the accessibility requirement.
 */
export function QuizMatchActivity({ activity, onSubmit }: QuizMatchActivityProps) {
  const rightOptions = useMemo(
    () => [...activity.pairs].sort((a, b) => hashString(a.id) - hashString(b.id)),
    [activity.pairs]
  );

  const [selections, setSelections] = useState<Record<string, string>>({});

  function selectRight(leftId: string, rightId: string) {
    setSelections((prev) => ({ ...prev, [leftId]: rightId }));
  }

  function submit() {
    const matches = activity.pairs
      .filter((pair) => selections[pair.id])
      .map((pair) => ({ leftId: pair.id, rightId: selections[pair.id] }));
    onSubmit({ matches });
  }

  const allMatched = activity.pairs.every((pair) => Boolean(selections[pair.id]));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <p className="text-xs text-muted-foreground">
        Chọn định nghĩa phù hợp cho mỗi mục bằng danh sách chọn bên dưới (không cần kéo-thả).
      </p>
      <div className="flex flex-col gap-3">
        {activity.pairs.map((pair) => (
          <div
            key={pair.id}
            className="flex flex-col gap-1 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:gap-3"
          >
            <span className="min-w-0 flex-1 font-medium">{pair.left}</span>
            <label className="flex flex-1 flex-col gap-1 text-sm">
              <span className="sr-only">Ghép định nghĩa cho &quot;{pair.left}&quot;</span>
              <select
                value={selections[pair.id] ?? ""}
                onChange={(e) => selectRight(pair.id, e.target.value)}
                aria-label={`Ghép định nghĩa cho ${pair.left}`}
                className="rounded-lg border border-border bg-background p-2 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">-- Chọn định nghĩa --</option>
                {rightOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.right}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ))}
      </div>
      <Button type="button" disabled={!allMatched} onClick={submit} className="self-start">
        Nộp bài
      </Button>
    </div>
  );
}
