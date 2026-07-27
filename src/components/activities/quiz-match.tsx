"use client";

import { useState } from "react";
import { ArrowRight, Check, ChevronDown, Sparkles } from "lucide-react";
import type { z } from "zod";

import type { QuizMatchActivitySchema } from "@/schemas/content";
import { useShuffledOnMount } from "@/hooks/use-shuffled-on-mount";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type QuizMatchActivityData = z.infer<typeof QuizMatchActivitySchema>;

export interface QuizMatchActivityProps {
  activity: QuizMatchActivityData;
  onSubmit: (answer: unknown) => void;
}

/**
 * `quiz-match` — §13.3 REQUIRES a non-drag-only interaction path: each left
 * item gets a `<select>` of every right-side definition (the PRIMARY, fully
 * keyboard-operable interaction). No mouse drag-and-drop is offered here —
 * `<select>` alone already satisfies the accessibility requirement; the
 * connector arrow/checkmark below are purely visual feedback layered on top.
 */
export function QuizMatchActivity({ activity, onSubmit }: QuizMatchActivityProps) {
  // True per-attempt randomization, SSR/hydration-safe (docs/DESIGN.md
  // §52.2) — supersedes the previous fixed `hashString` reorder now that
  // real per-attempt randomness is what's wanted.
  const rightOptions = useShuffledOnMount(activity.pairs);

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

  const matchedCount = activity.pairs.filter((pair) => Boolean(selections[pair.id])).length;
  const allMatched = matchedCount === activity.pairs.length;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <p className="text-xs text-muted-foreground">
        Chọn định nghĩa phù hợp cho mỗi mục bằng danh sách chọn bên dưới (không cần kéo-thả).
      </p>
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500"
            style={{ width: `${(matchedCount / activity.pairs.length) * 100}%` }}
          />
        </div>
        <span className="shrink-0 text-xs font-medium text-muted-foreground" aria-live="polite">
          Đã ghép {matchedCount}/{activity.pairs.length}
        </span>
      </div>
      <div className="flex flex-col gap-3">
        {activity.pairs.map((pair, index) => {
          const isMatched = Boolean(selections[pair.id]);
          return (
            <div
              key={pair.id}
              className={cn(
                "flex flex-col gap-2 rounded-2xl border-2 p-3 transition-colors sm:flex-row sm:items-center sm:gap-3",
                isMatched ? "border-primary/40 bg-primary/5" : "border-border bg-card"
              )}
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 font-medium">{pair.left}</span>
              <ArrowRight
                className={cn(
                  "size-4 shrink-0 rotate-90 transition-colors sm:rotate-0",
                  isMatched ? "text-primary" : "text-muted-foreground/40"
                )}
                aria-hidden
              />
              <label className="flex flex-1 flex-col gap-1 text-sm">
                <span className="sr-only">Ghép định nghĩa cho &quot;{pair.left}&quot;</span>
                <div className="relative">
                  <select
                    value={selections[pair.id] ?? ""}
                    onChange={(e) => selectRight(pair.id, e.target.value)}
                    aria-label={`Ghép định nghĩa cho ${pair.left}`}
                    className={cn(
                      "w-full appearance-none rounded-xl border-2 bg-background p-2 pr-8 transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      isMatched ? "border-primary/40" : "border-border"
                    )}
                  >
                    <option value="">-- Chọn định nghĩa --</option>
                    {rightOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.right}
                      </option>
                    ))}
                  </select>
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
                    {isMatched ? (
                      <Check className="size-4 text-primary" aria-hidden />
                    ) : (
                      <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
                    )}
                  </span>
                </div>
              </label>
            </div>
          );
        })}
      </div>
      {allMatched && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
          <Sparkles className="size-4" aria-hidden />
          Đã ghép hết! Bấm nộp bài để tiếp tục.
        </p>
      )}
      <Button type="button" disabled={!allMatched} onClick={submit} className="self-start">
        Nộp bài
      </Button>
    </div>
  );
}
