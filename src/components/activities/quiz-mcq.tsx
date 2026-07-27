"use client";

import { useState } from "react";
import type { z } from "zod";

import type { QuizMcqActivitySchema } from "@/schemas/content";
import { useShuffledOnMount } from "@/hooks/use-shuffled-on-mount";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type QuizMcqActivityData = z.infer<typeof QuizMcqActivitySchema>;

export interface QuizMcqActivityProps {
  activity: QuizMcqActivityData;
  onSubmit: (answer: unknown) => void;
}

/** `quiz-mcq` — single/multi-select quiz. Options are plain `<button>`s with
 * `role="radio"`/`role="checkbox"` (fully keyboard-operable via Tab + Enter/
 * Space — native button semantics, no drag/mouse-only path). */
export function QuizMcqActivity({ activity, onSubmit }: QuizMcqActivityProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // True per-attempt randomization, SSR/hydration-safe (docs/DESIGN.md
  // §52.2) — the module player already remounts this component per attempt
  // (a `key` on retry/advance), so each mount gets a fresh shuffled order.
  const options = useShuffledOnMount(activity.options);

  function toggle(optionId: string) {
    setSelected((prev) => {
      if (!activity.multiple) {
        return new Set([optionId]);
      }
      const next = new Set(prev);
      if (next.has(optionId)) {
        next.delete(optionId);
      } else {
        next.add(optionId);
      }
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">{activity.prompt}</p>
      <div
        role={activity.multiple ? "group" : "radiogroup"}
        aria-label={activity.prompt}
        className="flex flex-col gap-2"
      >
        {options.map((option) => {
          const isSelected = selected.has(option.id);
          return (
            <button
              key={option.id}
              type="button"
              role={activity.multiple ? "checkbox" : "radio"}
              aria-checked={isSelected}
              onClick={() => toggle(option.id)}
              className={cn(
                "flex items-center gap-2 rounded-xl border p-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                isSelected ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted/40"
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-full border",
                  isSelected ? "border-primary bg-primary" : "border-border"
                )}
              />
              {option.text}
            </button>
          );
        })}
      </div>
      <Button
        type="button"
        disabled={selected.size === 0}
        onClick={() => onSubmit({ selectedOptionIds: [...selected] })}
        className="self-start"
      >
        Nộp bài
      </Button>
    </div>
  );
}
